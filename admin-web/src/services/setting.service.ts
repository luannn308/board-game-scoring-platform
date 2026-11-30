import apiClient from './api.client';

export interface MedalIconsData {
  first: string;
  second: string;
  third: string;
  quote?: string;
}

export const settingService = {
  getMedalIcons: async (): Promise<{ success: boolean; data: MedalIconsData }> => {
    const response = await apiClient.get('/settings/medal-icons');
    return response.data;
  },

  updateMedalIcons: async (data: MedalIconsData): Promise<{ success: boolean; message: string; data: MedalIconsData }> => {
    const response = await apiClient.post('/settings/medal-icons', data);
    return response.data;
  }
};
