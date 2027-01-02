import mongoose, { Schema, type Model, type Types } from 'mongoose';
import type { Hours } from '@/lib/hours';

export const BUSINESS_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export interface SocialLinks {
  facebook?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  youtube?: string | null;
  bookingUrl?: string | null;
}

export interface PromotionBanner {
  id: string;
  title: string;
  badge?: string | null;
  note?: string | null;
  bannerUrl?: string | null;
}

/** Records from the first registration form have only the required fields here. */
export interface BusinessDetails {
  name: string;
  category: string;
  phone: string;
  address: string;
  town: string;
  location?: { lat: number; lng: number } | null;
  district?: string;
  businessType?: string;
  brNumber?: string | null;
  yearEstablished?: number | null;
  hours?: Hours | null;
  payments?: string[];
  description?: string;
  website?: string | null;
  logoUrl?: string | null;
  /** Cloudinary public ID, kept private for lifecycle cleanup. Older records have none. */
  logoPublicId?: string | null;
  profileImage?: string | null;
  socialLinks?: SocialLinks | null;
  photos?: string[];
  /** Short names of what the business offers, such as "Haircuts". Written by the owner in the dashboard. */
  services?: string[];
  promotions?: PromotionBanner[];
  healthProviderType?: string | null;
  slmcNumber?: string | null;
  doctorSpecialty?: string | null;
  doctorQualifications?: string | null;
  channelingFee?: number | null;
  doctorTreats?: string | null;
  doctorHospital?: string | null;
}

export interface BusinessRecord {
  _id: Types.ObjectId;
  /** Validated by lib/validation.ts before it is saved. */
  formData: BusinessDetails;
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
businessSchema.index({ status: 1, 'formData.category': 1, createdAt: -1 });

export const Business: Model<BusinessRecord> =
  (mongoose.models.Business as Model<BusinessRecord>) ?? mongoose.model<BusinessRecord>('Business', businessSchema);
