import apiClient from "./api.client";

export type LeaderboardSort = "wins" | "win_rate" | "played" | "average_rank" | "last_place_rate" | "recent_form";

export interface LeaderboardEntry {
    rank: number;
    user_id: string;
    name: string;
    avatar_url?: string;
    played_count: number;
    win_count: number;
    win_rate: number;
    last_place_count: number;
    last_place_rate: number;
    average_score: number;
    best_score: number;
    average_rank: number;
    last_played_at?: string;
}

export interface LeaderboardParams {
    page?: number;
    limit?: number;
    board_game_id?: string;
    start_date?: string;
    end_date?: string;
    min_matches?: number;
    sort?: LeaderboardSort;
}

export const leaderboardService = {
    getLeaderboard: async (params?: LeaderboardParams) => {
        const response = await apiClient.get("/leaderboard", { params });
        return response.data;
    },
};
