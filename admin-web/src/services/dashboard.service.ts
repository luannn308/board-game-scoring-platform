import apiClient from './api.client';

export interface DashboardData {
  summary: {
    totalGames: number;
    totalMatches: number;
    totalPlayers: number;
    matchesLast7Days: number;
    matchesLast30Days: number;
    activePlayersLast30Days: number;
    weeklyTrend: {
      current: number;
      previous: number;
      changePercent: number;
    };
  };
  topGameThisMonth: {
    board_game_id: string;
    name: string;
    thumbnail_url: string;
    count: number;
  } | null;
  topWinnerThisMonth: {
    user_id: string;
    name: string;
    avatar_url: string;
    wins: number;
  } | null;
  charts: {
    matchesByMonth: Array<{ month: string; count: number }>;
    topGames: Array<{ name: string; count: number }>;
    topPlayers: Array<{ name: string; wins: number }>;
  };
  recentMatches: any[];
}

export const dashboardService = {
  getDashboardData: async (): Promise<DashboardData | null> => {
    try {
      const response = await apiClient.get('/dashboard');
      return response.data.data;
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      return null;
    }
  },

  getRecentMatches: async (limit = 5) => {
    try {
      const response = await apiClient.get(`/matches?limit=${limit}`);
      return response.data.data || [];
    } catch (error) {
      console.error('Error fetching recent matches:', error);
      return [];
    }
  }
};
