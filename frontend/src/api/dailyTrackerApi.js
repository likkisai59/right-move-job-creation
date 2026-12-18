import api from './axios';

export const fetchDailyTrackerEntries = async (params = {}) => {
  const response = await api.get('/daily-tracker', { params });
  return response.data;
};

export const fetchTrackerEmployees = async () => {
  const response = await api.get('/daily-tracker/employees');
  return response.data;
};

export const createTrackerEntry = async (payload) => {
  const response = await api.post('/daily-tracker', payload);
  return response.data;
};

export const updateTrackerEntry = async (id, payload) => {
  const response = await api.put(`/daily-tracker/${id}`, payload);
  return response.data;
};

export const deleteTrackerEntry = async (id) => {
  const response = await api.delete(`/daily-tracker/${id}`);
  return response.data;
};
