import apiClient from './api.client';

export interface GroupLeader {
  _id: string;
  name: string;
  email?: string;
  avatar_url?: string;
}

export interface GroupAdminItem {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  avatar_url?: string;
  created_by?: GroupLeader;
  invite_code: string;
  is_default: boolean;
  is_public: boolean;
  status: 'ACTIVE' | 'SUSPENDED';
  member_count: number;
  match_count: number;
  createdAt: string;
  updatedAt: string;
}

export interface GroupPaginationResponse {
  results: GroupAdminItem[];
  totalResults: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const groupService = {
  getAdminGroups: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }) => {
    const response = await apiClient.get<{ success: boolean; data: GroupPaginationResponse }>('/admin/groups', {
      params,
    });
    return response.data;
  },

  updateGroupStatus: async (id: string, status: 'ACTIVE' | 'SUSPENDED') => {
    const response = await apiClient.patch<{ success: boolean; message: string; data: GroupAdminItem }>(
      `/admin/groups/${id}/status`,
      { status }
    );
    return response.data;
  },
};
