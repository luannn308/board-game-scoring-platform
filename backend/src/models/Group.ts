import mongoose, { Document, Schema } from 'mongoose';

export type GroupStatus = 'ACTIVE' | 'SUSPENDED';

export interface IGroup extends Document {
  name: string;
  slug: string;
  description?: string;
  avatar_url?: string;
  created_by: mongoose.Types.ObjectId;
  invite_code: string;
  is_default: boolean;
  is_public: boolean;
  status: GroupStatus;
  member_count: number;
  match_count: number;
  createdAt: Date;
  updatedAt: Date;
}

const groupSchema = new Schema<IGroup>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    avatar_url: { type: String, trim: true },
    created_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    invite_code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    is_default: { type: Boolean, default: false },
    is_public: { type: Boolean, default: false },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    member_count: { type: Number, default: 1 },
    match_count: { type: Number, default: 0 },
  },
  { timestamps: true }
);

groupSchema.index({ created_by: 1 });
groupSchema.index({ is_default: 1 });
groupSchema.index({ status: 1 });

export default mongoose.model<IGroup>('Group', groupSchema);
