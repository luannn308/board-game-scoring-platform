import apiClient from './api.client';
import { Faction } from './board-game.service';

export interface MatchPlayer {
  user_id: string;
  name: string;
  avatar_url?: string;
  total_score?: number;
  is_winner?: boolean;
  rank?: number;
  scores?: Record<string, number>;
  faction_id?: string;
}

export interface MatchImageAttachment {
  fileId: string;
  url: string;
  fileName: string;
  uploadedAt?: string;
}

export interface Match {
  match_id: string;
  board_game_id: string;
  created_by?: string;
  board_game_name?: string;
  thumbnail_url?: string;
  scoring_type?: 'COLUMN_BASED' | 'WINNER_ONLY' | 'TOTAL_SCORE_ONLY';
  play_date: string;
  player_count: number;
  description: string;
  image_attachments?: MatchImageAttachment[];
  players: MatchPlayer[];
  factions?: Faction[];
}

export interface PaginatedResult<T> {
  results: T[];
  totalResults: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const matchService = {
  getMatches: async (params?: { 
    board_game_id?: string; 
    user_id?: string;
    search?: string; 
    start_date?: string;
    end_date?: string;
    limit?: number 
  }) => {
    const response = await apiClient.get('/matches', { params });
    return response.data;
  },

  getAdminMatches: async (params?: { 
    page?: number;
    limit?: number;
    board_game_id?: string; 
    user_id?: string;
    search?: string; 
    start_date?: string;
    end_date?: string;
  }) => {
    const response = await apiClient.get('/admin/matches', { params });
    return response.data;
  },

  getMatchById: async (id: string) => {
    const response = await apiClient.get(`/matches/${id}`);
    return response.data;
  },

  createMatch: async (data: { board_game_id: string; player_ids: string[] }) => {
    const response = await apiClient.post('/matches', data);
    return response.data;
  },
  
  createFullMatch: async (data: { 
    board_game_id: string; 
    play_date?: string;
    description?: string;
    image_attachments?: MatchImageAttachment[];
    players: { user_id: string; scores?: Record<string, number> }[];
    winner_ids?: string[];
    send_email?: boolean;
  }) => {
    const response = await apiClient.post('/matches/full', data);
    return response.data;
  },

  updateScores: async (matchId: string, data: { 
    description?: string; 
    image_attachments?: MatchImageAttachment[];
    player_scores?: { user_id: string; scores: Record<string, number> }[];
    winner_ids?: string[];
    send_email?: boolean;
  }) => {
    const response = await apiClient.put(`/matches/${matchId}/scores`, data);
    return response.data;
  },

  deleteMatch: async (id: string) => {
    const response = await apiClient.delete(`/matches/${id}`);
    return response.data;
  },

  getEmailPreview: async (matchId: string, recipientId?: string): Promise<string> => {
    const response = await apiClient.get(`/matches/${matchId}/preview-email`, {
      params: { recipientId },
      headers: { Accept: 'text/html' }
    });
    return response.data;
  },

  sendTestEmail: async (matchId: string, data: { recipientId: string; testEmail: string }): Promise<any> => {
    const response = await apiClient.post(`/matches/${matchId}/send-test-email`, data);
    return response.data;
  }
};

