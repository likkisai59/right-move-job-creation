import api from './axios';

export const fetchHRMetrics = async (params = {}) => {
  const response = await api.get('/hr-metrics', { params });
  return response.data;
};
