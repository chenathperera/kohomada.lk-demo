import mongoose, { Schema, type Model } from 'mongoose';

/** Request counters. They live in the database because serverless instances do not share memory. */
export interface RateLimitRecord {
  _id: string;
  count: number;
  expiresAt: Date;
}

const rateLimitSchema = new Schema<RateLimitRecord>({
  _id: { type: String, required: true },
  count: { type: Number, default: 0 },
  // MongoDB deletes each counter by itself once it has expired.
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export const RateLimit: Model<RateLimitRecord> =
  (mongoose.models.RateLimit as Model<RateLimitRecord>) ?? mongoose.model<RateLimitRecord>('RateLimit', rateLimitSchema);
