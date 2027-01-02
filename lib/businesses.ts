import 'server-only';
import { Types } from 'mongoose';
import { findCategory } from '@/config/categories';
import { DISTRICT_OF, districtNamed, townNamed } from '@/config/locations';
import { Business, BUSINESS_STATUSES, type BusinessDetails, type BusinessRecord, type BusinessStatus } from '@/models/Business';
import { BusinessOwner, type BusinessOwnerRecord } from '@/models/BusinessOwner';
import { hashPassword } from './credentials';
import { connectToDatabase } from './mongodb';
import type { OwnerProfileUpdate, Registration } from './validation';
import type { StoredLogo } from './logo';

export const ADMIN_PAGE_SIZE = 50;

export type PublicBusiness = { id: string; district: string | null } & Pick<BusinessDetails, 'name' | 'category' | 'phone' | 'address' | 'town'>
  & Required<Pick<BusinessDetails, 'location' | 'yearEstablished' | 'hours' | 'payments' | 'description' | 'website' | 'logoUrl'>>
  & Pick<BusinessDetails, 'profileImage' | 'socialLinks' | 'photos' | 'services' | 'promotions' | 'healthProviderType' | 'doctorSpecialty' | 'doctorQualifications' | 'channelingFee' | 'doctorTreats' | 'doctorHospital'>;
export type OwnerContact = { name: string; email: string };
/** Everything a review needs. The password hash is never read for this. */
export type AdminBusiness = PublicBusiness & {
  businessType: string | null;
  brNumber: string | null;
  slmcNumber: string | null;
  owner: OwnerContact | null;
  status: BusinessStatus;
  createdAt: string;
  updatedAt: string;
};
export type StatusCounts = Record<BusinessStatus | 'total', number>;

/** Where a business is, in the listed spelling. The first registration form did not ask for the district. */
export function placeOf(saved: Pick<BusinessDetails, 'town' | 'district'>): { town: string; district: string | null } {
  const town = townNamed(saved.town) ?? saved.town;
  return { town, district: districtNamed(saved.district) ?? DISTRICT_OF[town] ?? null };
}

/** Copies named fields only, so anything added to formData later stays private by default. */
export const toPublic = ({ _id, formData: f }: BusinessRecord): PublicBusiness => ({
  id: String(_id),
  name: f.name,
  category: findCategory(f.category)?.name ?? f.category,
  phone: f.phone,
  address: f.address,
  ...placeOf(f),
  location: f.location ?? null,
  yearEstablished: f.yearEstablished ?? null,
  hours: f.hours ?? null,
  payments: f.payments ?? [],
  description: f.description ?? '',
  website: f.website ?? null,
  logoUrl: f.logoUrl ?? null,
  profileImage: f.profileImage ?? null,
  socialLinks: f.socialLinks ?? null,
  photos: f.photos ?? [],
  services: f.services ?? [],
  promotions: f.promotions ?? [],
  healthProviderType: f.healthProviderType ?? null,
  doctorSpecialty: f.doctorSpecialty ?? null,
  doctorQualifications: f.doctorQualifications ?? null,
  channelingFee: f.channelingFee ?? null,
  doctorTreats: f.doctorTreats ?? null,
  doctorHospital: f.doctorHospital ?? null,
});
const toAdmin = (record: BusinessRecord, owner: OwnerContact | null): AdminBusiness => ({
  ...toPublic(record),
  businessType: record.formData.businessType ?? null,
  brNumber: record.formData.brNumber ?? null,
  slmcNumber: record.formData.slmcNumber ?? null,
  owner,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});

/** Owner names and emails by business id. Businesses from the first registration form have none. */
async function ownersOf(ids: Types.ObjectId[]): Promise<Map<string, OwnerContact>> {
  const owners = await BusinessOwner.find({ businessId: { $in: ids } }, { businessId: 1, name: 1, email: 1 })
    .lean<BusinessOwnerRecord[]>();
  return new Map(owners.map(({ businessId, name, email }) => [String(businessId), { name, email }]));
}
const withOwner = async (record: BusinessRecord | null) =>
  record && toAdmin(record, (await ownersOf([record._id])).get(String(record._id)) ?? null);

export type RegistrationProblem = 'email_taken' | 'duplicate';

/**
 * Whether an account uses this email. An account without a business is left over from a registration that
 * was cut off, or its business was deleted, so it is removed. One being saved right now is under a minute old.
 */
async function emailTaken(email: string): Promise<boolean> {
  const owner = await BusinessOwner.findOne({ email }, { businessId: 1, createdAt: 1 }).lean<BusinessOwnerRecord>();
  if (!owner) return false;
  if (Date.now() - owner.createdAt.getTime() < 60_000 || await Business.exists({ _id: owner.businessId })) return true;
  await BusinessOwner.deleteOne({ _id: owner._id });
  return false;
}

/** Says whether this email or business already has an account, before any slow work is done. */
export async function findRegistrationProblem({ email, name, phone, town }: Registration): Promise<RegistrationProblem | null> {
  await connectToDatabase();
  if (await emailTaken(email)) return 'email_taken';
  // A listing from the first form has no account, so its owner may register it again and get one.
  const same = await Business.find(
    { 'formData.name': name, 'formData.phone': phone, 'formData.town': town, status: { $in: ['pending', 'approved'] } }, { _id: 1 },
  ).lean<{ _id: Types.ObjectId }[]>();
  const taken = same.length > 0 && await BusinessOwner.exists({ businessId: { $in: same.map(row => row._id) } });
  return taken ? 'duplicate' : null;
}

/**
 * Saves the owner account and the business, always as pending. The account goes first because its
 * unique email decides between two requests sent at once; it is removed again if the business cannot be saved.
 */
export async function registerBusiness(registration: Registration, logo: StoredLogo | null): Promise<{ id: string } | { problem: RegistrationProblem }> {
  const { ownerName, email, password, ...details } = registration;
  const passwordHash = await hashPassword(password);
  await connectToDatabase();
  await BusinessOwner.init(); // the unique email index must exist before the first account does

  const businessId = new Types.ObjectId();
  try {
    await BusinessOwner.create({ businessId, name: ownerName, email, passwordHash });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return { problem: 'email_taken' };
    throw error;
  }
  try {
    await Business.create({ _id: businessId, formData: { ...details, logoUrl: logo?.url ?? null, logoPublicId: logo?.publicId ?? null }, status: 'pending' });
  } catch (error) {
    await BusinessOwner.deleteOne({ businessId }).catch(() => {});
    throw error;
  }
  return { id: String(businessId) };
}

/** The signed-in owner's own business. The id comes from their account, never from the request. */
export async function getForOwner(owner: BusinessOwnerRecord): Promise<{ status: BusinessStatus; business: PublicBusiness } | null> {
  await connectToDatabase();
  const record = await Business.findById(owner.businessId).lean<BusinessRecord>();
  return record && { status: record.status, business: toPublic(record) };
}

/** Updates editable profile media, social links, photos, services, and promotion banners for an approved owner. */
export async function updateForOwner(owner: BusinessOwnerRecord, update: OwnerProfileUpdate): Promise<PublicBusiness | null> {
  await connectToDatabase();
  const set: Record<string, unknown> = {};
  if (update.profileImage !== undefined) set['formData.profileImage'] = update.profileImage;
  if (update.socialLinks !== undefined) set['formData.socialLinks'] = update.socialLinks;
  if (update.photos !== undefined) set['formData.photos'] = update.photos;
  if (update.services !== undefined) set['formData.services'] = update.services;
  if (update.promotions !== undefined) set['formData.promotions'] = update.promotions;
  const record = await Business.findOneAndUpdate(
    { _id: owner.businessId, status: 'approved' },
    { $set: set },
    { returnDocument: 'after' },
  ).lean<BusinessRecord>();
  return record && toPublic(record);
}

/**
 * Sets or removes the logo of the signed-in owner's approved business. Also gives back the public ID of the logo it
 * replaced, so the caller can remove that file once nothing shows it any more.
 */
export async function setLogoForOwner(owner: BusinessOwnerRecord, logo: StoredLogo | null): Promise<{ business: PublicBusiness; replaced: string | null } | null> {
  await connectToDatabase();
  const before = await Business.findOneAndUpdate(
    { _id: owner.businessId, status: 'approved' },
    { $set: { 'formData.logoUrl': logo?.url ?? null, 'formData.logoPublicId': logo?.publicId ?? null } },
    { returnDocument: 'before' },
  ).lean<BusinessRecord>();
  return before && { business: { ...toPublic(before), logoUrl: logo?.url ?? null }, replaced: before.formData.logoPublicId ?? null };
}

export async function listForAdmin(status: BusinessStatus | undefined, page: number) {
  await connectToDatabase();
  const filter = status ? { status } : {};
  const [records, total] = await Promise.all([
    Business.find(filter).sort({ createdAt: -1 }).skip((page - 1) * ADMIN_PAGE_SIZE).limit(ADMIN_PAGE_SIZE)
      .lean<BusinessRecord[]>(),
    Business.countDocuments(filter),
  ]);
  const owners = await ownersOf(records.map(record => record._id));
  return {
    businesses: records.map(record => toAdmin(record, owners.get(String(record._id)) ?? null)),
    total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  };
}

export async function getForAdmin(id: string): Promise<AdminBusiness | null> {
  await connectToDatabase();
  return withOwner(await Business.findById(id).lean<BusinessRecord>());
}

export async function setStatus(id: string, status: 'approved' | 'rejected'): Promise<AdminBusiness | null> {
  await connectToDatabase();
  return withOwner(await Business.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: 'after', runValidators: true })
    .lean<BusinessRecord>());
}

/** Moves a business to another category. Nothing else in the record changes. */
export async function setCategory(id: string, category: string): Promise<AdminBusiness | null> {
  await connectToDatabase();
  return withOwner(await Business.findByIdAndUpdate(id, { $set: { 'formData.category': category } }, { returnDocument: 'after' })
    .lean<BusinessRecord>());
}

export async function countByStatus(): Promise<StatusCounts> {
  await connectToDatabase();
  const rows = await Business.aggregate<{ _id: BusinessStatus; count: number }>([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const counts: StatusCounts = { total: 0, pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) {
    counts[row._id] = row.count;
    counts.total += row.count;
  }
  return counts;
}

export const parseStatus = (value: unknown) => BUSINESS_STATUSES.find(status => status === value);
export const parsePage = (value: unknown) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 && page <= 10_000 ? page : 1;
};
