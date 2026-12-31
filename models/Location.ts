import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface HeroImage {
  url: string;
  /** Cloudinary public ID. Never sent to the public site. */
  publicId: string;
}

/** A town set up in the admin panel: its hero photos, and the town itself if it is not in config/locations.ts. */
export interface LocationRecord {
  _id: Types.ObjectId;
  town: string;
  district: string;
  slug: string;
  heroImages: HeroImage[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const locationSchema = new Schema<LocationRecord>(
  {
    town: { type: String, required: true },
    district: { type: String, required: true },
    // Made from the town name, so this also stops the same town from being added twice.
    slug: { type: String, required: true, unique: true },
    heroImages: [{ _id: false, url: { type: String, required: true }, publicId: { type: String, required: true } }],
    isActive: { type: Boolean, default: false, required: true },
  },
  { timestamps: true },
);

export const Location: Model<LocationRecord> =
  (mongoose.models.Location as Model<LocationRecord>) ?? mongoose.model<LocationRecord>('Location', locationSchema);
