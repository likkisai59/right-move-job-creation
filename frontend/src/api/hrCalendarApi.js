import api from './axios';

export const fetchHRCalendar = async (year, month) => {
  const response = await api.get('/hr-calendar', { params: { year, month } });
  return response.data;
};

export const createCalendarEvent = async (payload) => {
  const response = await api.post('/hr-calendar/events', payload);
  return response.data;
};

export const updateCalendarEvent = async (id, payload) => {
  const response = await api.put(`/hr-calendar/events/${id}`, payload);
  return response.data;
};

export const deleteCalendarEvent = async (id) => {
  const response = await api.delete(`/hr-calendar/events/${id}`);
  return response.data;
};
