import mongoose, { Document, Schema } from 'mongoose';

export interface IMatchPlayer extends Document {
  match_id: mongoose.Types.ObjectId;
  user_id: mongoose.Types.ObjectId;
  group_id?: mongoose.Types.ObjectId;
  group_member_id?: mongoose.Types.ObjectId;
  scores: Map<string, number>;
  total_score: number;
  rank?: number;
  is_winner: boolean;
  seat_order?: number;
  faction_id?: string;
  createdAt: Date;
  updatedAt: Date;
}

const matchPlayerSchema = new Schema<IMatchPlayer>(
  {
    match_id: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    group_id: { type: Schema.Types.ObjectId, ref: 'Group' },
    group_member_id: { type: Schema.Types.ObjectId, ref: 'GroupMember' },
    scores: { type: Map, of: Number, default: {} },
    total_score: { type: Number, default: 0 },
    rank: { type: Number },
    is_winner: { type: Boolean, default: false },
    seat_order: { type: Number, default: 0 },
    faction_id: { type: String, trim: true },
  },
  { timestamps: true }
);

// Ensure a user can only join a match once
matchPlayerSchema.index({ match_id: 1, user_id: 1 }, { unique: true });

// Index để tối ưu hóa tính toán thống kê cho User
matchPlayerSchema.index({ match_id: 1, rank: 1 });
matchPlayerSchema.index({ user_id: 1, is_winner: 1 });
matchPlayerSchema.index({ user_id: 1, rank: 1 });
matchPlayerSchema.index({ match_id: 1, seat_order: 1 });
matchPlayerSchema.index({ faction_id: 1 });
matchPlayerSchema.index({ group_id: 1 });
matchPlayerSchema.index({ group_member_id: 1 });

export default mongoose.model<IMatchPlayer>('MatchPlayer', matchPlayerSchema);
