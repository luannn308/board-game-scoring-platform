import apiClient from "./api.client";

export interface UserStats {
    total_games_played: number;
    total_wins: number;
    total_last_places: number;
    win_rate: number;
    last_place_rate: number;
    most_played_game?: {
        board_game_id: string;
        name: string;
        count: number;
    };
    most_won_game?: {
        board_game_id: string;
        name: string;
        count?: number;
        win_rate?: number;
        total_matches?: number;
        wins?: number;
    };
    most_lost_game?: {
        board_game_id: string;
        name: string;
        count?: number;
        last_place_rate?: number;
        win_rate?: number;
        total_matches?: number;
        last_places?: number;
        wins?: number;
    };
    last_played_at?: string;
}

export type PermissionAction = 'READ' | 'CREATE' | 'EDIT' | 'DELETE';
export type PermissionResource = 'MATCH' | 'BOARDGAME' | 'USER' | 'CATEGORY';

export interface User {
    _id: string;
    name: string;
    email: string;
    avatar_url?: string;
    role: "ADMIN" | "USER";
    permissions?: {
        [key in PermissionResource]?: PermissionAction[];
    };
    stats?: UserStats;
}

export interface PaginatedResult<T> {
    results: T[];
    totalResults: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface UserGameStats {
    board_game_id: string;
    board_game_name: string;
    thumbnail_url?: string;
    scoring_type?: 'COLUMN_BASED' | 'WINNER_ONLY' | 'TOTAL_SCORE_ONLY';
    played_count: number;
    win_count: number;
    last_place_count: number;
    win_rate: number;
    average_score: number;
    best_score: number;
    average_rank: number;
    last_played_at?: string;
}

export interface UserMatchSummary {
    match_id: string;
    board_game_id: string;
    board_game_name: string;
    thumbnail_url?: string;
    scoring_type?: 'COLUMN_BASED' | 'WINNER_ONLY' | 'TOTAL_SCORE_ONLY';
    play_date: string;
    player_count: number;
    description?: string;
    user_result: {
        total_score: number;
        rank?: number;
        is_winner: boolean;
    };
    players: {
        user_id: string;
        name: string;
        avatar_url?: string;
        total_score?: number;
        rank?: number;
        is_winner?: boolean;
    }[];
}

export const userService = {
    getUsers: async () => {
        const response = await apiClient.get("/users");
        return response.data;
    },

    getAdminUsers: async (params?: { page?: number; limit?: number; search?: string }) => {
        const response = await apiClient.get("/admin/users", { params });
        return response.data;
    },

    getAllUsers: async () => {
        const response = await apiClient.get("/users/all");
        return response.data;
    },

    getUserById: async (id: string) => {
        const response = await apiClient.get(`/users/${id}`);
        return response.data;
    },

    getUserProfile: async (id: string) => {
        const response = await apiClient.get(`/users/${id}/profile`);
        return response.data;
    },

    getUserGameStats: async (id: string, params?: { page?: number; limit?: number }) => {
        const response = await apiClient.get(`/users/${id}/game-stats`, { params });
        return response.data;
    },

    getUserMatches: async (
        id: string,
        params?: {
            page?: number;
            limit?: number;
            board_game_id?: string;
            start_date?: string;
            end_date?: string;
            result?: "win" | "loss" | "last_place" | "all";
        },
    ) => {
        const response = await apiClient.get(`/users/${id}/matches`, { params });
        return response.data;
    },

    syncUser: async (userData: { name: string; email: string; avatar_url?: string }) => {
        const response = await apiClient.post("/users/sync", userData);
        return response.data;
    },

    createUser: async (userData: Partial<User>) => {
        const response = await apiClient.post("/users", userData);
        return response.data;
    },

    updateUser: async (id: string, userData: Partial<User>) => {
        const response = await apiClient.patch(`/users/${id}`, userData);
        return response.data;
    },

    deleteUser: async (id: string) => {
        const response = await apiClient.delete(`/users/${id}`);
        return response.data;
    },
};
