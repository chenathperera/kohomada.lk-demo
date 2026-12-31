import 'server-only';
import type { PipelineStage, Types } from 'mongoose';
import { JOB_CATEGORIES, JOB_TYPES, JOBS_PER_BUSINESS } from '@/config/jobs';
import { Business } from '@/models/Business';
import { Job, type JobRecord } from '@/models/Job';
import { parsePage, placeOf } from './businesses';
import { contains, inPlace, NEWEST, parsePlace } from './listings';
import { connectToDatabase } from './mongodb';
import { queryWords } from './search';
import type { JobInput } from './validation';

const JOBS_PAGE_SIZE = 12;

export type OwnerJob = Pick<JobRecord, 'title' | 'category' | 'type' | 'salary' | 'description'> & { id: string; createdAt: string };
export type PublicJob = OwnerJob & {
  business: { id: string; name: string; phone: string; town: string; district: string | null; logoUrl: string | null };
};

const toOwner = ({ _id, title, category, type, salary, description, createdAt }: JobRecord): OwnerJob =>
  ({ id: String(_id), title, category, type, salary: salary ?? null, description, createdAt: createdAt.toISOString() });

export interface JobQuery {
  category: string;
  type: string;
  district: string;
  town: string;
  words: string[];
  page: number;
}

export function parseJobQuery(params: URLSearchParams): JobQuery | { invalid: string } {
  const read = (name: string) => (params.get(name) ?? '').trim();
  const category = read('category'), type = read('type'), place = parsePlace(params);
  if (category && !JOB_CATEGORIES.some(name => name === category)) return { invalid: 'category' };
  if (type && !JOB_TYPES.some(name => name === type)) return { invalid: 'type' };
  if ('invalid' in place) return place;
  return { category, type, ...place, words: queryWords(read('q').slice(0, 100)), page: parsePage(params.get('page')) };
}

type Row = JobRecord & { business: { _id: Types.ObjectId; name: string; phone: string; town: string; district?: string; logoUrl?: string | null } };
const SEARCHED = ['title', 'description', 'category', 'type', 'business.name', 'business.town', 'business.district'];

/** Vacancies of approved businesses, newest first. `available` counts them before any filter. */
export async function listJobs(query: JobQuery) {
  await connectToDatabase();
  const published: PipelineStage[] = [
    { $lookup: {
      from: Business.collection.name, localField: 'businessId', foreignField: '_id', as: 'business',
      pipeline: [
        { $match: { status: 'approved' } },
        { $project: { name: '$formData.name', phone: '$formData.phone', town: '$formData.town', district: '$formData.district', logoUrl: '$formData.logoUrl' } },
      ],
    } },
    { $unwind: '$business' },
  ];
  const filters: PipelineStage.Match['$match'][] = [
    inPlace(query.district, query.town, 'business.'),
    ...query.words.map(word => ({ $or: SEARCHED.map(field => ({ [field]: contains(word) })) })),
  ];
  const [result] = await Job.aggregate<{ rows: Row[]; total: { count: number }[] }>([
    { $match: { ...(query.category ? { category: query.category } : {}), ...(query.type ? { type: query.type } : {}) } },
    { $sort: NEWEST },
    ...published,
    { $match: { $and: filters } },
    { $facet: { rows: [{ $skip: (query.page - 1) * JOBS_PAGE_SIZE }, { $limit: JOBS_PAGE_SIZE }], total: [{ $count: 'count' }] } },
  ]);
  const total = result.total[0]?.count ?? 0;
  const available = total || (await Job.aggregate<{ count: number }>([...published, { $count: 'count' }]))[0]?.count || 0;
  return {
    jobs: result.rows.map(({ business: b, ...job }): PublicJob => ({
      ...toOwner(job),
      business: { id: String(b._id), name: b.name, phone: b.phone, ...placeOf(b), logoUrl: b.logoUrl ?? null },
    })),
    total, page: query.page, pages: Math.max(1, Math.ceil(total / JOBS_PAGE_SIZE)), available,
  };
}

/** Only an approved business may post. Checked on every request, so a later rejection takes effect at once. */
export async function mayPost(businessId: Types.ObjectId): Promise<boolean> {
  await connectToDatabase();
  return Boolean(await Business.exists({ _id: businessId, status: 'approved' }));
}

export async function listOwnJobs(businessId: Types.ObjectId): Promise<OwnerJob[]> {
  await connectToDatabase();
  return (await Job.find({ businessId }).sort(NEWEST).lean<JobRecord[]>()).map(toOwner);
}

/** Null when the business already has as many vacancies as it may. */
export async function createJob(businessId: Types.ObjectId, input: JobInput): Promise<OwnerJob | null> {
  await connectToDatabase();
  if (await Job.countDocuments({ businessId }) >= JOBS_PER_BUSINESS) return null;
  return toOwner((await Job.create({ ...input, businessId })).toObject());
}

export async function deleteJob(businessId: Types.ObjectId, id: string): Promise<boolean> {
  await connectToDatabase();
  return (await Job.deleteOne({ _id: id, businessId })).deletedCount === 1;
}
