import apiClient from './api.client';

export interface ScoreColumn {
  id: string;
  name: string;
  icon_url?: string;
}

export interface Faction {
  id: string;
  name: string;
  icon_url?: string;
  color?: string;
}

export interface BoardGame {
  _id: string;
  name: string;
  slug?: string;
  is_public?: boolean;
  approval_status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejection_reason?: string;
  created_by_group_id?: string;
  created_by_group?: {
    _id: string;
    name: string;
    slug: string;
    avatar_url?: string;
  } | null;
  description?: string;
  min_players: number;
  max_players: number;
  scoring_type: 'COLUMN_BASED' | 'WINNER_ONLY' | 'TOTAL_SCORE_ONLY';
  score_columns: ScoreColumn[];
  factions?: Faction[];
  min_play_time: number;
  max_play_time: number;
  category_ids?: any[]; // Có thể là ID hoặc object Category đã populate
  thumbnail_url?: string;
  stats?: {
    total_played: number;
    last_played_at?: string;
  };
}

export interface BoardGameDerivedStats {
  unique_players_count: number;
  total_matches_count: number;
  highest_score: number;
  average_score: number;
  latest_match?: {
    match_id: string;
    play_date: string;
    player_count: number;
    description?: string;
  } | null;
}

export interface BoardGameOverview extends BoardGame {
  derived_stats?: BoardGameDerivedStats;
}

export interface BoardGameLeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  avatar_url?: string;
  played_count: number;
  win_count: number;
  last_place_count: number;
  win_rate: number;
  average_score: number;
  best_score: number;
  average_rank: number;
  last_played_at?: string;
}

export interface BoardGameMatchSummary {
  match_id: string;
  play_date: string;
  player_count: number;
  description?: string;
  winners: {
    user_id: string;
    name: string;
    avatar_url?: string;
    total_score?: number;
    rank?: number;
  }[];
  top_score: number;
  players: {
    user_id: string;
    name: string;
    avatar_url?: string;
    total_score?: number;
    rank?: number;
    is_winner?: boolean;
  }[];
}

export interface PaginatedResult<T> {
  results: T[];
  totalResults: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const boardGameService = {
  getBoardGames: async (params?: { 
    search?: string; 
    playerCount?: number | ""; 
    categoryIds?: string; 
    playTime?: number | "";
    sortBy?: string;
  }) => {
    const response = await apiClient.get('/board-games', { params });
    return response.data;
  },

  getAdminBoardGames: async (params?: { 
    page?: number; 
    limit?: number;
    search?: string; 
    playerCount?: number | ""; 
    categoryIds?: string; 
    playTime?: number | "";
    sortBy?: string;
    approvalStatus?: string;
  }) => {
    const response = await apiClient.get('/admin/board-games', { params });
    return response.data;
  },

  approveBoardGame: async (id: string, updateData?: Partial<BoardGame>) => {
    const response = await apiClient.patch(`/admin/board-games/${id}/approve`, updateData);
    return response.data;
  },

  rejectBoardGame: async (id: string, reason: string) => {
    const response = await apiClient.patch(`/admin/board-games/${id}/reject`, { reason });
    return response.data;
  },

  getBoardGameById: async (id: string) => {
    const response = await apiClient.get(`/board-games/${id}`);
    return response.data;
  },

  getBoardGameOverview: async (id: string) => {
    const response = await apiClient.get(`/board-games/${id}/overview`);
    return response.data;
  },

  getBoardGameLeaderboard: async (
    id: string,
    params?: {
      page?: number;
      limit?: number;
      sort?: 'win_count' | 'win_rate' | 'played_count' | 'average_score' | 'average_rank';
      order?: 'asc' | 'desc';
      min_matches?: number;
      start_date?: string;
      end_date?: string;
    },
  ) => {
    const response = await apiClient.get(`/board-games/${id}/leaderboard`, { params });
    return response.data;
  },

  getBoardGameMatches: async (
    id: string,
    params?: {
      page?: number;
      limit?: number;
      start_date?: string;
      end_date?: string;
    },
  ) => {
    const response = await apiClient.get(`/board-games/${id}/matches`, { params });
    return response.data;
  },

  createBoardGame: async (gameData: Partial<BoardGame>) => {
    const response = await apiClient.post('/board-games', gameData);
    return response.data;
  },

  updateBoardGame: async (id: string, gameData: Partial<BoardGame>) => {
    const response = await apiClient.patch(`/board-games/${id}`, gameData);
    return response.data;
  },

  deleteBoardGame: async (id: string) => {
    const response = await apiClient.delete(`/board-games/${id}`);
    return response.data;
  }
};
