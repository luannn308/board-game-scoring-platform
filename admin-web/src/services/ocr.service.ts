import apiClient from './api.client';

export const ocrService = {
  parseScorecard: async (imageUrl: string) => {
    const response = await apiClient.post('/ocr/parse-scorecard', { image_url: imageUrl });
    return response.data;
  }
};
