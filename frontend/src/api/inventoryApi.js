import api from './axios';

// ── SIM Cards (4.4) ──────────────────────────────────────────
export const fetchSIMCards = async (params = {}) => {
  const response = await api.get('/inventory/sim-cards', { params });
  return response.data;
};

export const addSIMCard = async (payload) => {
  const response = await api.post('/inventory/sim-cards', payload);
  return response.data;
};

export const updateSIMCard = async (id, payload) => {
  const response = await api.put(`/inventory/sim-cards/${id}`, payload);
  return response.data;
};

export const deleteSIMCard = async (id) => {
  const response = await api.delete(`/inventory/sim-cards/${id}`);
  return response.data;
};

export const assignSIMCard = async (id, employee_id) => {
  const response = await api.post(`/inventory/sim-cards/${id}/assign`, { employee_id });
  return response.data;
};

export const returnSIMCard = async (id) => {
  const response = await api.post(`/inventory/sim-cards/${id}/return`);
  return response.data;
};

export const updateSIMCardStatus = async (id, status, remarks = '') => {
  const response = await api.put(`/inventory/sim-cards/${id}/status`, { status, remarks });
  return response.data;
};

// ── Systems (4.5) ────────────────────────────────────────────
export const fetchSystems = async (params = {}) => {
  const response = await api.get('/inventory/systems', { params });
  return response.data;
};

export const addSystem = async (payload) => {
  const response = await api.post('/inventory/systems', payload);
  return response.data;
};

export const updateSystem = async (id, payload) => {
  const response = await api.put(`/inventory/systems/${id}`, payload);
  return response.data;
};

export const deleteSystem = async (id) => {
  const response = await api.delete(`/inventory/systems/${id}`);
  return response.data;
};

export const assignSystem = async (id, employee_id) => {
  const response = await api.post(`/inventory/systems/${id}/assign`, { employee_id });
  return response.data;
};

export const returnSystem = async (id) => {
  const response = await api.post(`/inventory/systems/${id}/return`);
  return response.data;
};

export const updateSystemStatus = async (id, status, remarks = '') => {
  const response = await api.put(`/inventory/systems/${id}/status`, { status, remarks });
  return response.data;
};

// ── Keyboards (4.6) ──────────────────────────────────────────
export const fetchKeyboards = async (params = {}) => {
  const response = await api.get('/inventory/keyboards', { params });
  return response.data;
};

export const addKeyboard = async (payload) => {
  const response = await api.post('/inventory/keyboards', payload);
  return response.data;
};

export const deleteKeyboard = async (id) => {
  const response = await api.delete(`/inventory/keyboards/${id}`);
  return response.data;
};

export const assignKeyboard = async (id, employee_id) => {
  const response = await api.post(`/inventory/keyboards/${id}/assign`, { employee_id });
  return response.data;
};

export const returnKeyboard = async (id) => {
  const response = await api.post(`/inventory/keyboards/${id}/return`);
  return response.data;
};

export const updateKeyboardStatus = async (id, status, remarks = '') => {
  const response = await api.put(`/inventory/keyboards/${id}/status`, { status, remarks });
  return response.data;
};

// ── Mice (4.7) ───────────────────────────────────────────────
export const fetchMice = async (params = {}) => {
  const response = await api.get('/inventory/mice', { params });
  return response.data;
};

export const addMouse = async (payload) => {
  const response = await api.post('/inventory/mice', payload);
  return response.data;
};

export const deleteMouse = async (id) => {
  const response = await api.delete(`/inventory/mice/${id}`);
  return response.data;
};

export const assignMouse = async (id, employee_id) => {
  const response = await api.post(`/inventory/mice/${id}/assign`, { employee_id });
  return response.data;
};

export const returnMouse = async (id) => {
  const response = await api.post(`/inventory/mice/${id}/return`);
  return response.data;
};

export const updateMouseStatus = async (id, status, remarks = '') => {
  const response = await api.put(`/inventory/mice/${id}/status`, { status, remarks });
  return response.data;
};

// ── Headphones (4.8) ─────────────────────────────────────────
export const fetchHeadphones = async (params = {}) => {
  const response = await api.get('/inventory/headphones', { params });
  return response.data;
};

export const addHeadphone = async (payload) => {
  const response = await api.post('/inventory/headphones', payload);
  return response.data;
};

export const updateHeadphone = async (id, payload) => {
  const response = await api.put(`/inventory/headphones/${id}`, payload);
  return response.data;
};

export const deleteHeadphone = async (id) => {
  const response = await api.delete(`/inventory/headphones/${id}`);
  return response.data;
};

export const updateHeadphoneStatus = async (id, status, remarks = '') => {
  const response = await api.put(`/inventory/headphones/${id}/status`, { status, remarks });
  return response.data;
};
