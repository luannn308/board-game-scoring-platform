import mongoose, { Document, Schema } from 'mongoose';

export interface IGroupBoardGameStats {
  total_played: number;
  highest_score: number;
  highest_score_player?: {
    user_id?: mongoose.Types.ObjectId;
    name?: string;
    avatar_url?: string;
    score?: number;
  } | null;
  average_score: number;
  last_played_at?: Date | null;
}

export interface IGroupBoardGame extends Document {
  group_id: mongoose.Types.ObjectId;
  board_game_id?: mongoose.Types.ObjectId;
  custom_name?: string;
  is_custom: boolean;
  added_by: mongoose.Types.ObjectId;
  stats: IGroupBoardGameStats;
  createdAt: Date;
  updatedAt: Date;
}

const groupBoardGameStatsSchema = new Schema<IGroupBoardGameStats>(
  {
    total_played: { type: Number, default: 0 },
    highest_score: { type: Number, default: 0 },
    highest_score_player: {
      user_id: { type: Schema.Types.ObjectId, ref: 'User' },
      name: { type: String },
      avatar_url: { type: String },
      score: { type: Number },
    },
    average_score: { type: Number, default: 0 },
    last_played_at: { type: Date, default: null },
  },
  { _id: false }
);

const groupBoardGameSchema = new Schema<IGroupBoardGame>(
  {
    group_id: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
    custom_name: { type: String, trim: true },
    is_custom: { type: Boolean, default: false },
    added_by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    stats: {
      type: groupBoardGameStatsSchema,
      default: () => ({
        total_played: 0,
        highest_score: 0,
        highest_score_player: null,
        average_score: 0,
        last_played_at: null,
      }),
    },
  },
  { timestamps: true }
);

groupBoardGameSchema.index(
  { group_id: 1, board_game_id: 1 },
  {
    unique: true,
    partialFilterExpression: { board_game_id: { $type: 'objectId' } },
  }
);
groupBoardGameSchema.index({ group_id: 1 });
groupBoardGameSchema.index({ group_id: 1, 'stats.total_played': -1 });

export default mongoose.model<IGroupBoardGame>('GroupBoardGame', groupBoardGameSchema);
