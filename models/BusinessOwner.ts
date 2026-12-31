import mongoose, { Schema, type Model, type Types } from 'mongoose';

/** The sign-in account behind one business. Kept apart from Business so listings can never include it. */
export interface BusinessOwnerRecord {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  failedAttempts: number;
  lockUntil: Date | null;
  createdAt: Date;
}

const ownerSchema = new Schema<BusinessOwnerRecord>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    failedAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const BusinessOwner: Model<BusinessOwnerRecord> =
  (mongoose.models.BusinessOwner as Model<BusinessOwnerRecord>) ?? mongoose.model<BusinessOwnerRecord>('BusinessOwner', ownerSchema);
