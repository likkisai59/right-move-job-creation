import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Trash2,
  User,
  Gift,
  Star,
  Plane,
  ArrowLeft,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import {
  fetchHRCalendar,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
} from '../../api/hrCalendarApi';
import { getSystemRole } from '../../api/authApi';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const EVENT_TYPE_META = {
  doj: { label: 'DOJ', bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: User },
  dob: { label: 'DOB', bg: 'bg-amber-50 text-amber-700 border-amber-200', icon: Gift },
  festival: { label: 'Festival', bg: 'bg-purple-50 text-purple-700 border-purple-200', icon: Star },
  event: { label: 'Event', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Star },
  fixed_leave: { label: 'Fixed Leave', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Plane },
  optional_leave: { label: 'Optional Leave', bg: 'bg-teal-50 text-teal-700 border-teal-200', icon: Plane },
};

const HRCalendarPage = ({ readOnly = false }) => {
  const navigate = useNavigate();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1); // 1..12
  const [viewMode, setViewMode] = useState('Month'); // Month | Week | Day
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const systemRole = getSystemRole();
  const canManage = !readOnly && ['super_admin', 'hr', 'admin_admin'].includes(systemRole);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    event_date: '',
    event_type: 'event',
    description: '',
  });

  const loadCalendar = async () => {
    setLoading(true);
    try {
      const res = await fetchHRCalendar(year, month);
      const data = res.data || [];
      setEvents(
        readOnly
          ? data.filter((ev) => ev.event_type === 'festival' || ev.event_type === 'event')
          : data
      );
    } catch (err) {
      console.error('Failed to load HR Calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const openAddModal = (dateStr = '') => {
    setEditingId(null);
    setForm({
      title: '',
      event_date: dateStr || `${year}-${String(month).padStart(2, '0')}-01`,
      event_type: 'event',
      description: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (ev) => {
    if (ev.is_auto || !canManage) return;
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      event_date: ev.event_date,
      event_type: ev.event_type,
      description: ev.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateCalendarEvent(editingId, form);
      } else {
        await createCalendarEvent(form);
      }
      setIsModalOpen(false);
      await loadCalendar();
    } catch (err) {
      console.error('Failed to save calendar event:', err);
      alert('Failed to save event. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingId || !window.confirm('Delete this calendar entry?')) return;
    setSaving(true);
    try {
      await deleteCalendarEvent(editingId);
      setIsModalOpen(false);
      await loadCalendar();
    } catch (err) {
      console.error('Failed to delete event:', err);
    } finally {
      setSaving(false);
    }
  };

  // Build Month Grid
  const firstDayOfMonth = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push({ day: null, dateStr: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }

  const eventsByDate = events.reduce((acc, ev) => {
    if (!acc[ev.event_date]) acc[ev.event_date] = [];
    acc[ev.event_date].push(ev);
    return acc;
  }, {});

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border border-blue-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
              <CalendarIcon size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {readOnly ? 'Company Calendar' : 'HR Calendar'}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Track important dates, events and activities
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              icon={ArrowLeft}
              onClick={() => navigate(readOnly ? '/home' : '/hr-central')}
            >
              Back
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={() => openAddModal()}>
                Add Event
              </Button>
            )}
          </div>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-xl border border-gray-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 py-1 text-sm font-semibold text-slate-800 flex items-center gap-2">
              <CalendarIcon size={15} className="text-blue-600" />
              {MONTH_NAMES[month - 1]} {year}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            {['Month', 'Week', 'Day'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === mode
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Calendar Grid */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-200 bg-slate-50">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-2.5 text-center text-xs font-bold text-slate-600 uppercase">
                {wd}
              </div>
            ))}
          </div>

          {loading ? (
            <div className="p-12 text-center text-sm text-gray-500">Loading calendar...</div>
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-gray-100">
              {cells.map((cell, idx) => {
                const dayEvents = cell.dateStr ? eventsByDate[cell.dateStr] || [] : [];
                return (
                  <div
                    key={idx}
                    onClick={() => cell.dateStr && canManage && openAddModal(cell.dateStr)}
                    className={`min-h-[115px] p-2 transition-colors ${
                      cell.day ? 'bg-white hover:bg-slate-50/70 cursor-pointer' : 'bg-slate-50/40'
                    }`}
                  >
                    {cell.day && (
                      <>
                        <div className="text-xs font-bold text-slate-700 mb-1.5">{cell.day}</div>
                        <div className="space-y-1">
                          {dayEvents.map((ev) => {
                            const meta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.event;
                            const Icon = meta.icon;
                            return (
                              <div
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(ev);
                                }}
                                title={ev.description || ev.title}
                                className={`px-2 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1.5 truncate ${meta.bg} ${
                                  !ev.is_auto && canManage ? 'hover:opacity-80 cursor-pointer' : ''
                                }`}
                              >
                                <Icon size={11} className="shrink-0" />
                                <span className="truncate">{ev.title}</span>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Event Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Calendar Entry' : 'Add Calendar Entry'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Ganesh Chaturthi / Team Offsite"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.event_date}
                    onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.event_type}
                    onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="festival">Festival</option>
                    <option value="event">Event</option>
                    <option value="fixed_leave">Fixed Leave</option>
                    <option value="optional_leave">Optional Leave</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {editingId ? (
                  <Button type="button" variant="danger" icon={Trash2} onClick={handleDelete} disabled={saving}>
                    Delete
                  </Button>
                ) : (
                  <div />
                )}
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default HRCalendarPage;
