import mongoose, { Schema, type Model, type Types } from 'mongoose';
import type { RegistrationData } from '@/lib/validation';

export const BUSINESS_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export interface BusinessRecord {
  _id: Types.ObjectId;
  /** Temporary shape: whatever lib/validation.ts accepts from the registration form. */
  formData: RegistrationData;
  status: BusinessStatus;
  createdAt: Date;
  updatedAt: Date;
}

const businessSchema = new Schema<BusinessRecord>(
  {
    formData: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: BUSINESS_STATUSES, default: 'pending', required: true },
  },
  { timestamps: true },
);
businessSchema.index({ status: 1, createdAt: -1 });

export const Business: Model<BusinessRecord> =
  (mongoose.models.Business as Model<BusinessRecord>) ?? mongoose.model<BusinessRecord>('Business', businessSchema);
