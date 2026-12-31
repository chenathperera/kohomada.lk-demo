import mongoose, { Schema, type Model, type Types } from 'mongoose';

/** A vacancy that an approved business has posted. It is public only while that business is approved. */
export interface JobRecord {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  title: string;
  category: string;
  type: string;
  salary: string | null;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Validated by lib/validation.ts before it is saved. */
const jobSchema = new Schema<JobRecord>(
  {
    businessId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    type: { type: String, required: true },
    salary: { type: String, default: null },
    description: { type: String, required: true },
  },
  { timestamps: true },
);
jobSchema.index({ businessId: 1, createdAt: -1 });
jobSchema.index({ createdAt: -1 });

export const Job: Model<JobRecord> =
  (mongoose.models.Job as Model<JobRecord>) ?? mongoose.model<JobRecord>('Job', jobSchema);
