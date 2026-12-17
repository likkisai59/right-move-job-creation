import api from './axios';

export const fetchHRTodos = async (params = {}) => {
  const response = await api.get('/hr-todos', { params });
  return response.data;
};

export const createHRTodo = async (payload) => {
  const response = await api.post('/hr-todos', payload);
  return response.data;
};

export const updateHRTodo = async (id, payload) => {
  const response = await api.put(`/hr-todos/${id}`, payload);
  return response.data;
};

export const deleteHRTodo = async (id) => {
  const response = await api.delete(`/hr-todos/${id}`);
  return response.data;
};
