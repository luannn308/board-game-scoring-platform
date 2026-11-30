import mongoose, { Document, Schema } from "mongoose";

export interface IScoreColumn {
    id: string;
    name: string;
    type: string;
    icon_url?: string;
}

export interface IFaction {
    id: string;
    name: string;
    icon_url?: string;
    color?: string;
}

export enum ScoringType {
    COLUMN_BASED = "COLUMN_BASED",
    WINNER_ONLY = "WINNER_ONLY",
    TOTAL_SCORE_ONLY = "TOTAL_SCORE_ONLY",
}

export type BoardGameApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface IBoardGameLeaderboardItem {
    rank: number;
    user_id: mongoose.Types.ObjectId;
    name: string;
    avatar_url?: string;
    wins: number;
}

export interface IBoardGameLatestMatch {
    match_id: mongoose.Types.ObjectId;
    play_date: Date;
    player_count: number;
    description?: string;
}

export interface IBoardGameRecordHolder {
    user_id?: mongoose.Types.ObjectId;
    match_id?: mongoose.Types.ObjectId;
    name?: string;
    avatar_url?: string;
    score?: number;
}

export interface IBoardGameOverviewStats {
    unique_players_count: number;
    total_matches_count: number;
    highest_score: number;
    highest_score_player?: IBoardGameRecordHolder | null;
    average_score: number;
    latest_match?: IBoardGameLatestMatch | null;
    leaderboard: IBoardGameLeaderboardItem[];
}

export interface IBoardGame extends Document {
    name: string;
    slug?: string;
    is_public: boolean;
    approval_status?: BoardGameApprovalStatus;
    rejection_reason?: string;
    created_by_group_id?: mongoose.Types.ObjectId | null;
    description?: string;
    min_play_time: number;
    max_play_time: number;
    min_players: number;
    max_players: number;
    thumbnail_url?: string;
    category_ids: mongoose.Types.ObjectId[];
    scoring_type: ScoringType;
    score_columns: IScoreColumn[];
    factions: IFaction[];
    stats: {
        total_played: number;
        last_played_at?: Date;
    };
    overview_stats?: IBoardGameOverviewStats;
    createdAt: Date;
    updatedAt: Date;
}

const scoreColumnSchema = new Schema<IScoreColumn>(
    {
        id: { type: String, required: true },
        name: { type: String, required: true },
        type: { type: String, required: true, default: "number" },
        icon_url: { type: String },
    },
    { _id: false },
);

const factionSchema = new Schema<IFaction>(
    {
        id: { type: String, required: true },
        name: { type: String, required: true },
        icon_url: { type: String },
        color: { type: String },
    },
    { _id: false },
);

const leaderboardItemSchema = new Schema<IBoardGameLeaderboardItem>(
    {
        rank: { type: Number, required: true },
        user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
        name: { type: String, required: true },
        avatar_url: { type: String },
        wins: { type: Number, required: true, default: 0 },
    },
    { _id: false },
);

const latestMatchSchema = new Schema<IBoardGameLatestMatch>(
    {
        match_id: { type: Schema.Types.ObjectId, ref: "Match" },
        play_date: { type: Date },
        player_count: { type: Number },
        description: { type: String },
    },
    { _id: false },
);

const recordHolderSchema = new Schema<IBoardGameRecordHolder>(
    {
        user_id: { type: Schema.Types.ObjectId, ref: "User" },
        match_id: { type: Schema.Types.ObjectId, ref: "Match" },
        name: { type: String },
        avatar_url: { type: String },
        score: { type: Number },
    },
    { _id: false },
);

const overviewStatsSchema = new Schema<IBoardGameOverviewStats>(
    {
        unique_players_count: { type: Number, default: 0 },
        total_matches_count: { type: Number, default: 0 },
        highest_score: { type: Number, default: 0 },
        highest_score_player: { type: recordHolderSchema, default: null },
        average_score: { type: Number, default: 0 },
        latest_match: { type: latestMatchSchema, default: null },
        leaderboard: { type: [leaderboardItemSchema], default: [] },
    },
    { _id: false },
);

const boardGameSchema = new Schema<IBoardGame>(
    {
        name: { type: String, required: true },
        slug: { type: String, lowercase: true, trim: true },
        is_public: { type: Boolean, default: true },
        approval_status: {
            type: String,
            enum: ["PENDING", "APPROVED", "REJECTED"],
            default: "APPROVED",
        },
        rejection_reason: { type: String, trim: true },
        created_by_group_id: {
            type: Schema.Types.ObjectId,
            ref: "Group",
            default: null,
        },
        description: { type: String },
        min_play_time: { type: Number, required: true, default: 0 },
        max_play_time: { type: Number, required: true, default: 0 },
        min_players: { type: Number, required: true, default: 2 },
        max_players: { type: Number, required: true },
        thumbnail_url: { type: String },
        category_ids: [{ type: Schema.Types.ObjectId, ref: "Category" }],
        scoring_type: {
            type: String,
            enum: Object.values(ScoringType),
            default: ScoringType.COLUMN_BASED,
            required: true,
        },
        score_columns: { type: [scoreColumnSchema], required: true },
        factions: { type: [factionSchema], default: [] },
        stats: {
            total_played: { type: Number, default: 0 },
            last_played_at: { type: Date },
        },
        overview_stats: {
            type: overviewStatsSchema,
            default: () => ({
                unique_players_count: 0,
                total_matches_count: 0,
                highest_score: 0,
                highest_score_player: null,
                average_score: 0,
                latest_match: null,
                leaderboard: [],
            }),
        },
    },
    { timestamps: true },
);

boardGameSchema.index({ name: 1 });
boardGameSchema.index({ slug: 1 }, { unique: true, sparse: true });
boardGameSchema.index({ is_public: 1, name: 1 });
boardGameSchema.index({ approval_status: 1 });
boardGameSchema.index({ "stats.total_played": -1 });

export default mongoose.model<IBoardGame>("BoardGame", boardGameSchema);

