import 'server-only';
import { Types, type PipelineStage, type QueryFilter } from 'mongoose';
import { CATEGORIES, categoryOf, DOCTORS_SLUG, findCategory, keysOf, type Category } from '@/config/categories';
import { DISTRICT_NAMES, DISTRICT_OF, districtNamed, townNamed } from '@/config/locations';
import { nameKey, namePattern } from '@/config/names';
import { DOCTOR_SPECIALTIES } from '@/config/registration';
import { Business, type BusinessRecord, type PromotionBanner } from '@/models/Business';
import { parsePage, toPublic, type PublicBusiness } from './businesses';
import { DAYS } from './hours';
import { connectToDatabase } from './mongodb';
import { categoriesForWord, queryWords } from './search';

type Filter = QueryFilter<BusinessRecord>;

export const LISTING_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 24, MAX_IDS = 50, MAX_PROMOTIONS = 12;
/**
 * Owners' photos are stored in the record as data URLs and are large. A list only needs to know that a photo is there,
 * to give it a web address, so the contents are cut off in the database.
 */
const withoutContents = (image: string) => ({ $cond: [{ $eq: [{ $substrCP: [image, 0, 5] }, 'data:'] }, 'data:', image] });
const CARD_FIELDS: PipelineStage[] = [
  { $set: {
    'formData.profileImage': withoutContents('$formData.profileImage'),
    'formData.photos': { $map: { input: '$formData.photos', in: withoutContents('$$this') } },
  } },
  { $unset: 'formData.promotions.bannerUrl' },
];
export const NEWEST = { createdAt: -1, _id: -1 } as const;

export interface ListingQuery {
  category?: Category;
  district: string;
  town: string;
  words: string[];
  openNow: boolean;
  offers: boolean;
  specialty: string;
  ids?: string[];
  sort: 'new' | 'name';
  page: number;
  limit: number;
}

/** The district and town a request asks for, in their listed spelling. A town that an admin added keeps the one it came with. */
export function parsePlace(params: URLSearchParams): { district: string; town: string } | { invalid: string } {
  const [district, town] = ['district', 'town'].map(name => (params.get(name) ?? '').trim());
  if (district && !districtNamed(district)) return { invalid: 'district' };
  if (town && (town.length > 40 || !nameKey(town))) return { invalid: 'town' };
  return { district: districtNamed(district) ?? '', town: townNamed(town) ?? town };
}

/** Reads the query string of a public listing request. Gives back the name of the first value that is not valid. */
export function parseListingQuery(params: URLSearchParams): ListingQuery | { invalid: string } {
  const asked = params.get('category'), category = findCategory(asked);
  if (asked && !category) return { invalid: 'category' };
  const place = parsePlace(params);
  if ('invalid' in place) return place;
  const specialty = params.get('specialty') ?? '';
  if (specialty && !DOCTOR_SPECIALTIES.some(name => name === specialty)) return { invalid: 'specialty' };
  const ids = params.get('ids')?.split(',');
  if (ids && (ids.length > MAX_IDS || ids.some(id => !/^[a-f\d]{24}$/i.test(id)))) return { invalid: 'ids' };
  const limit = Number(params.get('limit'));
  return {
    category, ...place, specialty, ids,
    words: queryWords((params.get('q') ?? '').slice(0, 100)),
    openNow: params.get('open') === '1',
    offers: params.get('offers') === '1',
    sort: params.get('sort') === 'name' ? 'name' : 'new',
    page: parsePage(params.get('page')),
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, MAX_PAGE_SIZE) : LISTING_PAGE_SIZE,
  };
}

/** "Services" also takes every value that no other category knows, so an approved business is always listed somewhere. */
const inCategory = (category: Category): Filter => ({
  'formData.category': category.slug === 'services'
    ? { $nin: CATEGORIES.filter(other => other !== category).flatMap(keysOf).map(namePattern) }
    : { $in: keysOf(category).map(namePattern) },
});

/** Businesses from the first registration form have no district, so theirs is found through the town. */
export const inPlace = (district: string, town: string, prefix = 'formData.') => {
  if (town) return { [`${prefix}town`]: namePattern(town) };
  if (!district) return {};
  const towns = Object.keys(DISTRICT_OF).filter(name => DISTRICT_OF[name] === district);
  return { $or: [{ [`${prefix}district`]: namePattern(district) }, { [`${prefix}town`]: { $in: towns.map(namePattern) } }] };
};

/** Matches the word anywhere in the field, without regard to case. Nothing in it can act as a pattern. */
export const contains = (word: string) => ({ $regex: word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });

const SEARCHED = ['name', 'description', 'town', 'district', 'address', 'category', 'services', 'doctorSpecialty', 'doctorQualifications', 'doctorTreats', 'doctorHospital']
  .map(field => `formData.${field}`);
/** Every word must be found in at least one public field, or stand for the category, or name the district. */
const matching = (word: string): Filter => ({
  $or: [
    ...SEARCHED.map(field => ({ [field]: contains(word) })),
    ...categoriesForWord(word).map(inCategory),
    ...DISTRICT_NAMES.filter(name => queryWords(name).includes(word)).map(name => inPlace(name, '')),
  ] as Filter[],
});

/** Hours are saved as "HH:MM", so they compare correctly as text. The same rules as openState in lib/hours.ts. */
function openAt(now = new Date()): Filter {
  const local = new Date(now.getTime() + 330 * 60_000); // Sri Lanka is UTC+5:30 all year
  const day = (local.getUTCDay() + 6) % 7, time = local.toISOString().slice(11, 16);
  const today = { 'formData.hours.days': DAYS[day] }, yesterday = { 'formData.hours.days': DAYS[(day + 6) % 7] };
  const opened = { 'formData.hours.opens': { $lte: time } }, notClosed = { 'formData.hours.closes': { $gt: time } };
  const closes = (when: '$gt' | '$lt') => ({ $expr: { [when]: ['$formData.hours.closes', '$formData.hours.opens'] } });
  return {
    $or: [
      { ...today, 'formData.hours.open24': true },
      { ...today, ...opened, ...notClosed, ...closes('$gt') },
      { ...today, ...opened, ...closes('$lt') },
      { ...yesterday, ...notClosed, ...closes('$lt') },
    ],
  } as Filter;
}

const PUBLISHED: Filter = { status: 'approved' };

/**
 * Owners' uploads are saved in the record as data URLs. The public site gets a web address for each one instead,
 * so a list stays small and the browser loads and keeps only the pictures it shows.
 */
const imageUrl = (id: Types.ObjectId, updatedAt: Date, saved: string | null | undefined, which: Record<string, string>) =>
  saved?.startsWith('data:')
    ? `/api/businesses/${id}/image?${new URLSearchParams({ ...which, v: updatedAt.getTime().toString(36) })}`
    : saved ?? null;

/** What a visitor may see of an approved business. */
function toListing(record: BusinessRecord): PublicBusiness {
  const { _id, updatedAt } = record, business = toPublic(record);
  return {
    ...business,
    profileImage: imageUrl(_id, updatedAt, business.profileImage, {}),
    photos: business.photos?.map((photo, index) => imageUrl(_id, updatedAt, photo, { photo: String(index) })!),
    promotions: business.promotions?.map(promotion => ({ ...promotion, bannerUrl: imageUrl(_id, updatedAt, promotion.bannerUrl, { promotion: promotion.id }) })),
  };
}

/** One uploaded picture of an approved business: its profile image, or the photo or promotion banner asked for. */
export async function getImage(id: string, photo: string | null, promotion: string | null): Promise<{ type: string; data: Buffer } | null> {
  await connectToDatabase();
  const field = photo !== null ? 'photos' : promotion !== null ? 'promotions' : 'profileImage';
  const formData = (await Business.findOne({ _id: id, ...PUBLISHED }, { [`formData.${field}`]: 1 }).lean<BusinessRecord>())?.formData;
  const saved = photo !== null ? formData?.photos?.[Number(photo)]
    : promotion !== null ? formData?.promotions?.find(item => item.id === promotion)?.bannerUrl
      : formData?.profileImage;
  const [, type, data] = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(saved ?? '') ?? [];
  return data ? { type, data: Buffer.from(data, 'base64') } : null;
}

export interface ListingPage {
  businesses: PublicBusiness[];
  total: number;
  page: number;
  pages: number;
  /** How many approved businesses the category has before any other filter. Tells an empty category from a narrow filter. */
  available: number;
  /** Doctors by specialty, for the current place and search. Only sent for the Doctors & Health category. */
  specialties?: { name: string; count: number }[];
}

export async function listBusinesses(query: ListingQuery): Promise<ListingPage> {
  await connectToDatabase();
  const scope: Filter = { ...PUBLISHED, ...(query.category ? inCategory(query.category) : {}) };
  const base: Filter = {
    $and: [
      scope,
      inPlace(query.district, query.town) as Filter,
      ...query.words.map(matching),
      ...(query.ids ? [{ _id: { $in: query.ids.map(id => new Types.ObjectId(id)) } } as Filter] : []),
      ...(query.openNow ? [openAt()] : []),
      ...(query.offers ? [{ 'formData.promotions.0': { $exists: true } } as Filter] : []),
    ],
  };
  const filter: Filter = query.specialty ? { $and: [base, { 'formData.doctorSpecialty': query.specialty }] } : base;
  const doctors = query.category?.slug === DOCTORS_SLUG;
  const byName = query.sort === 'name';
  const rows = Business.aggregate<BusinessRecord>([
    { $match: filter },
    { $sort: byName ? { 'formData.name': 1, _id: 1 } : NEWEST },
    { $skip: (query.page - 1) * query.limit }, { $limit: query.limit },
    ...CARD_FIELDS,
  ]);
  const [records, total, specialties] = await Promise.all([
    byName ? rows.collation({ locale: 'en', strength: 1 }) : rows,
    Business.countDocuments(filter),
    doctors ? Business.aggregate<{ _id: string; count: number }>([
      { $match: { $and: [base, { 'formData.doctorSpecialty': { $type: 'string' } }] } },
      { $group: { _id: '$formData.doctorSpecialty', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]) : null,
  ]);
  return {
    businesses: records.map(toListing),
    total, page: query.page, pages: Math.max(1, Math.ceil(total / query.limit)),
    available: total || await Business.countDocuments(scope),
    ...(specialties ? { specialties: specialties.map(({ _id, count }) => ({ name: _id, count })) } : {}),
  };
}

/** One approved business with everything its public page shows. */
export async function getListing(id: string): Promise<PublicBusiness | null> {
  await connectToDatabase();
  const record = await Business.findOne({ _id: id, ...PUBLISHED }).lean<BusinessRecord>();
  return record && toListing(record);
}

export type PublicPromotion = PromotionBanner & {
  business: Pick<PublicBusiness, 'id' | 'name' | 'town' | 'category' | 'logoUrl' | 'profileImage'> & { categorySlug: string };
};

/** The promotions that approved owners have running now, newest business first. */
export async function listPromotions(categories: Category[] = []): Promise<PublicPromotion[]> {
  await connectToDatabase();
  const records = await Business.find({
    ...PUBLISHED, 'formData.promotions.0': { $exists: true },
    ...(categories.length ? { $or: categories.map(inCategory) } : {}),
  }, { 'formData.photos': 0 }).sort(NEWEST).limit(MAX_PROMOTIONS).lean<BusinessRecord[]>();
  return records.map(toListing).flatMap(({ id, name, town, category, logoUrl, profileImage, promotions = [] }) =>
    promotions.map(promotion => ({ ...promotion, business: { id, name, town, category, categorySlug: categoryOf(category).slug, logoUrl, profileImage } })),
  ).slice(0, MAX_PROMOTIONS);
}
