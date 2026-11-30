import mongoose, { Document, Schema } from 'mongoose';

export type PermissionAction = 'READ' | 'CREATE' | 'EDIT' | 'DELETE';
export type PermissionResource = 'MATCH' | 'BOARDGAME' | 'USER' | 'CATEGORY';

export interface IUser extends Document {
  role: 'ADMIN' | 'USER';
  name: string;
  email?: string;
  password?: string;
  avatar_url?: string;
  permissions: {
    [key in PermissionResource]?: PermissionAction[];
  };
  stats: {
    total_games_played: number;
    total_board_games_played: number;
    total_wins: number;
    total_last_places: number;
    win_rate: number;
    last_place_rate: number;
    most_won_game?: { board_game_id: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; count?: number; win_rate?: number; total_matches?: number; wins?: number };
    most_played_game?: { board_game_id: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; count: number };
    most_lost_game?: { board_game_id: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; count?: number; last_place_rate?: number; win_rate?: number; total_matches?: number; last_places?: number; wins?: number };
    last_played_at?: Date;
    last_played_game?: { board_game_id: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; play_date?: Date };
    least_recently_played_game?: { board_game_id: mongoose.Types.ObjectId; match_id?: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; last_played_at?: Date };
    top_record_games?: Array<{ board_game_id: mongoose.Types.ObjectId; match_id?: mongoose.Types.ObjectId; name: string; thumbnail_url?: string; best_score: number }>;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    role: { type: String, enum: ['ADMIN', 'USER'], default: 'USER' },
    name: { type: String, required: true },
    email: { type: String, unique: true, sparse: true },
    password: { type: String },
    avatar_url: { type: String },
    permissions: {
      type: Schema.Types.Mixed,
      default: {
        MATCH: ['READ'],
        BOARDGAME: ['READ'],
        USER: ['READ'],
        CATEGORY: ['READ'],
      },
    },
    stats: {
      total_games_played: { type: Number, default: 0 },
      total_board_games_played: { type: Number, default: 0 },
      total_wins: { type: Number, default: 0 },
      total_last_places: { type: Number, default: 0 },
      win_rate: { type: Number, default: 0 },
      last_place_rate: { type: Number, default: 0 },
      most_won_game: {
        board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
        name: { type: String },
        thumbnail_url: { type: String },
        count: { type: Number, default: 0 },
        win_rate: { type: Number },
        total_matches: { type: Number },
        wins: { type: Number }
      },
      most_played_game: {
        board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
        name: { type: String },
        thumbnail_url: { type: String },
        count: { type: Number, default: 0 }
      },
      most_lost_game: {
        board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
        name: { type: String },
        thumbnail_url: { type: String },
        count: { type: Number, default: 0 },
        last_place_rate: { type: Number },
        win_rate: { type: Number },
        total_matches: { type: Number },
        last_places: { type: Number },
        wins: { type: Number }
      },
      last_played_at: { type: Date },
      last_played_game: {
        board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
        name: { type: String },
        thumbnail_url: { type: String },
        play_date: { type: Date }
      },
      least_recently_played_game: {
        board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
        match_id: { type: Schema.Types.ObjectId, ref: 'Match' },
        name: { type: String },
        thumbnail_url: { type: String },
        last_played_at: { type: Date }
      },
      top_record_games: [
        {
          board_game_id: { type: Schema.Types.ObjectId, ref: 'BoardGame' },
          match_id: { type: Schema.Types.ObjectId, ref: 'Match' },
          name: { type: String },
          thumbnail_url: { type: String },
          best_score: { type: Number, default: 0 }
        }
      ],
    },
  },
  { timestamps: true }
);

userSchema.index({ name: 1 });
userSchema.index({ role: 1 });
userSchema.index({ "stats.win_rate": -1 });

export default mongoose.model<IUser>('User', userSchema);
