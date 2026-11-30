import mongoose, { Document, Schema } from 'mongoose';
import { PermissionAction, PermissionResource } from './User';

export type GroupMemberRole = 'OWNER' | 'ADMIN' | 'MEMBER';
export type GroupMemberStatus = 'PENDING' | 'ACTIVE' | 'REMOVED';
export type GroupMemberPermissions = {
  [key in PermissionResource]?: PermissionAction[];
};

export const DEFAULT_MEMBER_PERMISSIONS: GroupMemberPermissions = {
  MATCH: ['READ'],
  BOARDGAME: ['READ'],
  USER: ['READ'],
  CATEGORY: ['READ'],
};

export const OWNER_PERMISSIONS: GroupMemberPermissions = {
  MATCH: ['READ', 'CREATE', 'EDIT', 'DELETE'],
  BOARDGAME: ['READ', 'CREATE', 'EDIT', 'DELETE'],
  USER: ['READ', 'CREATE', 'EDIT', 'DELETE'],
  CATEGORY: ['READ', 'CREATE', 'EDIT', 'DELETE'],
};

export interface IGroupMemberStats {
  played_count: number;
  win_count: number;
  win_rate: number;
  last_place_count: number;
  last_place_rate: number;
  average_rank: number;
  average_score: number;
  best_score: number;
  total_score: number;
  board_games_count: number;
  last_played_at?: Date | null;
}

export interface IGroupMember extends Document {
  group_id: mongoose.Types.ObjectId;
  user_id?: mongoose.Types.ObjectId | null;
  display_name: string;
  avatar_url?: string;
  role: GroupMemberRole;
  status: GroupMemberStatus;
  permissions: GroupMemberPermissions;
  is_virtual: boolean;
  joined_at: Date;
  stats: IGroupMemberStats;
  createdAt: Date;
  updatedAt: Date;
}

const groupMemberStatsSchema = new Schema<IGroupMemberStats>(
  {
    played_count: { type: Number, default: 0 },
    win_count: { type: Number, default: 0 },
    win_rate: { type: Number, default: 0 },
    last_place_count: { type: Number, default: 0 },
    last_place_rate: { type: Number, default: 0 },
    average_rank: { type: Number, default: 0 },
    average_score: { type: Number, default: 0 },
    best_score: { type: Number, default: 0 },
    total_score: { type: Number, default: 0 },
    board_games_count: { type: Number, default: 0 },
    last_played_at: { type: Date, default: null },
  },
  { _id: false }
);

const groupMemberSchema = new Schema<IGroupMember>(
  {
    group_id: { type: Schema.Types.ObjectId, ref: 'Group', required: true },
    user_id: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    display_name: { type: String, required: true, trim: true },
    avatar_url: { type: String, trim: true },
    role: { type: String, enum: ['OWNER', 'ADMIN', 'MEMBER'], default: 'MEMBER', required: true },
    status: { type: String, enum: ['PENDING', 'ACTIVE', 'REMOVED'], default: 'ACTIVE', required: true },
    permissions: {
      type: Schema.Types.Mixed,
      default: () => ({
        MATCH: ['READ'],
        BOARDGAME: ['READ'],
        USER: ['READ'],
        CATEGORY: ['READ'],
      }),
    },
    is_virtual: { type: Boolean, default: false },
    joined_at: { type: Date, default: Date.now },
    stats: {
      type: groupMemberStatsSchema,
      default: () => ({
        played_count: 0,
        win_count: 0,
        win_rate: 0,
        last_place_count: 0,
        last_place_rate: 0,
        average_rank: 0,
        average_score: 0,
        best_score: 0,
        total_score: 0,
        board_games_count: 0,
        last_played_at: null,
      }),
    },
  },
  { timestamps: true }
);

groupMemberSchema.index(
  { group_id: 1, user_id: 1 },
  {
    unique: true,
    partialFilterExpression: { user_id: { $type: 'objectId' } },
  }
);
groupMemberSchema.index({ group_id: 1, role: 1 });
groupMemberSchema.index({ group_id: 1, status: 1 });
groupMemberSchema.index({ user_id: 1 });
groupMemberSchema.index({ group_id: 1, 'stats.win_count': -1 });
groupMemberSchema.index({ group_id: 1, 'stats.win_rate': -1 });
groupMemberSchema.index({ group_id: 1, 'stats.played_count': -1 });

export default mongoose.model<IGroupMember>('GroupMember', groupMemberSchema);
