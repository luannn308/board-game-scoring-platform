import apiClient from './api.client';

export interface AuditLog {
  _id: string;
  actor_user_id?: string;
  actor_name: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'RECALCULATE_STATS' | 'FLUSH_CACHE';
  resource: 'MATCH' | 'BOARDGAME' | 'USER' | 'CATEGORY' | 'TOURNAMENT' | 'SYSTEM';
  resource_id?: string;
  summary: string;
  before?: Record<string, any> | null;
  after?: Record<string, any> | null;
  metadata?: Record<string, any> | null;
  ip_address?: string;
  user_agent?: string;
  createdAt: string;
}

export interface AuditLogFilters {
  page?: number;
  limit?: number;
  actor?: string;
  action?: string;
  resource?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export const auditLogService = {
  getAuditLogs: async (params?: AuditLogFilters) => {
    const response = await apiClient.get('/audit-logs', { params });
    return response.data;
  },
};
