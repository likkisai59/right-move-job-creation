import api from './axios';

export const fetchAdminTodos = async (params = {}) => {
  const response = await api.get('/admin-todos', { params });
  return response.data;
};

export const createAdminTodo = async (payload) => {
  const response = await api.post('/admin-todos', payload);
  return response.data;
};

export const updateAdminTodo = async (id, payload) => {
  const response = await api.put(`/admin-todos/${id}`, payload);
  return response.data;
};

export const deleteAdminTodo = async (id) => {
  const response = await api.delete(`/admin-todos/${id}`);
  return response.data;
};
