import mongoose, { Schema, Document } from 'mongoose';

export enum JobStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export interface IJob extends Document {
  name: string;
  data: any;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobSchema: Schema = new Schema({
  name: { type: String, required: true },
  data: { type: Schema.Types.Mixed, required: true },
  status: { type: String, enum: Object.values(JobStatus), default: JobStatus.PENDING },
  attempts: { type: Number, default: 0 },
  maxAttempts: { type: Number, default: 3 },
  error: { type: String },
}, { timestamps: true });

JobSchema.index({ status: 1, createdAt: 1 });
// TTL Index tự động dọn rác các job đã COMPLETED sau 7 ngày (604800 giây)
JobSchema.index(
  { updatedAt: 1 },
  { expireAfterSeconds: 604800, partialFilterExpression: { status: JobStatus.COMPLETED } }
);

export default mongoose.model<IJob>('Job', JobSchema);
