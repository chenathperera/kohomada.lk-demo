import 'server-only';
import { Business, BUSINESS_STATUSES, type BusinessRecord, type BusinessStatus } from '@/models/Business';
import { connectToDatabase } from './mongodb';
import type { RegistrationData } from './validation';

const PUBLIC_LIMIT = 500;
export const ADMIN_PAGE_SIZE = 50;

export type AdminBusiness = RegistrationData & {
  id: string;
  status: BusinessStatus;
  createdAt: string;
  updatedAt: string;
};
export type PublicBusiness = RegistrationData & { id: string };
export type StatusCounts = Record<BusinessStatus | 'total', number>;

/** Copies named fields only, so anything added to formData later stays private by default. */
function formFields({ formData: f }: BusinessRecord): RegistrationData {
  return { name: f.name, category: f.category, phone: f.phone, address: f.address, town: f.town, location: f.location ?? null };
}

const toPublic = (record: BusinessRecord): PublicBusiness => ({ id: String(record._id), ...formFields(record) });
const toAdmin = (record: BusinessRecord): AdminBusiness => ({
  ...toPublic(record),
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});

/** Saves a registration as pending. Returns null when the same one is already waiting or live. */
export async function registerBusiness(formData: RegistrationData): Promise<string | null> {
  await connectToDatabase();
  const duplicate = await Business.exists({
    'formData.name': formData.name,
    'formData.phone': formData.phone,
    'formData.town': formData.town,
    status: { $in: ['pending', 'approved'] },
  });
  if (duplicate) return null;
  const record = await Business.create({ formData, status: 'pending' });
  return String(record._id);
}

export async function listApproved(): Promise<PublicBusiness[]> {
  await connectToDatabase();
  const records = await Business.find({ status: 'approved' })
    .sort({ createdAt: -1 }).limit(PUBLIC_LIMIT).lean<BusinessRecord[]>();
  return records.map(toPublic);
}

export async function listForAdmin(status: BusinessStatus | undefined, page: number) {
  await connectToDatabase();
  const filter = status ? { status } : {};
  const [records, total] = await Promise.all([
    Business.find(filter).sort({ createdAt: -1 }).skip((page - 1) * ADMIN_PAGE_SIZE).limit(ADMIN_PAGE_SIZE)
      .lean<BusinessRecord[]>(),
    Business.countDocuments(filter),
  ]);
  return { businesses: records.map(toAdmin), total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export async function getForAdmin(id: string): Promise<AdminBusiness | null> {
  await connectToDatabase();
  const record = await Business.findById(id).lean<BusinessRecord>();
  return record && toAdmin(record);
}

export async function setStatus(id: string, status: 'approved' | 'rejected'): Promise<AdminBusiness | null> {
  await connectToDatabase();
  const record = await Business.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: 'after', runValidators: true })
    .lean<BusinessRecord>();
  return record && toAdmin(record);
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
