import mongoose, { Schema, type Model, type Types } from 'mongoose';

export interface AdminRecord {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  /** Lockout state lives here because serverless instances do not share memory. */
  failedAttempts: number;
  lockUntil: Date | null;
  createdAt: Date;
}

const adminSchema = new Schema<AdminRecord>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    failedAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Admin: Model<AdminRecord> =
  (mongoose.models.Admin as Model<AdminRecord>) ?? mongoose.model<AdminRecord>('Admin', adminSchema);
