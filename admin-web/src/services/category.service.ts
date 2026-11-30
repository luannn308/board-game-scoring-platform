import apiClient from './api.client';

export interface Category {
  _id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export const categoryService = {
  async getAll() {
    const response = await apiClient.get('/categories');
    return response.data.data as Category[];
  },

  async create(data: { name: string; description?: string }) {
    const response = await apiClient.post('/categories', data);
    return response.data.data as Category;
  },

  async update(id: string, data: { name: string; description?: string }) {
    const response = await apiClient.patch(`/categories/${id}`, data);
    return response.data.data as Category;
  },

  async delete(id: string) {
    const response = await apiClient.delete(`/categories/${id}`);
    return response.data;
  }
};
