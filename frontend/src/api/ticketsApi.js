import api from './axios';

export const fetchTickets = async (role, empId, scope = 'mine') => {
  const response = await api.get(`/tickets/?role=${role}&emp_id=${empId}&scope=${scope}`);
  return response.data;
};

// Admin Central "Tickets Raised" — every ticket (admin/hr roles)
export const fetchAllTickets = async (role, empId) => {
  const response = await api.get(`/tickets/?role=${role}&emp_id=${empId}&scope=all`);
  return response.data;
};

export const createTicket = async (ticketData, empId) => {
  const response = await api.post(`/tickets/?emp_id=${empId}`, ticketData);
  return response.data;
};

export const fetchTicketAssignees = async (empId = '') => {
  const response = await api.get(`/tickets/assignees?emp_id=${empId}`);
  return response.data;
};

// Admin status workflow (4.9): OPEN -> IN_PROGRESS -> COMPLETED with comments
export const updateTicketStatus = async (ticketId, status, comment, empId) => {
  const response = await api.put(`/tickets/${ticketId}/status?emp_id=${empId}`, { status, comment });
  return response.data;
};

export const resolveTicket = async (ticketId, empId) => {
  const response = await api.put(`/tickets/${ticketId}/resolve?emp_id=${empId}`);
  return response.data;
};
