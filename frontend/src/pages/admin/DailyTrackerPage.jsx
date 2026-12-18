import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarRange,
  ArrowLeft,
  Plus,
  RefreshCw,
  X,
  Pencil,
  Trash2,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import {
  fetchDailyTrackerEntries,
  fetchTrackerEmployees,
  createTrackerEntry,
  updateTrackerEntry,
  deleteTrackerEntry,
} from '../../api/dailyTrackerApi';
import { getSystemRole } from '../../api/authApi';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const startOfWeek = (d) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day; // Monday as first day
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

const isoWeekNumber = (d) => {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date - yearStart) / 86400000 + 1) / 7);
};

const DailyTrackerPage = () => {
  const navigate = useNavigate();
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const defaultMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

  const [rangeType, setRangeType] = useState('day'); // day = TODAY reference
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth); // YYYY-MM
  const [selectedWeek, setSelectedWeek] = useState(startOfWeek(today).toISOString().slice(0, 10)); // week start date
  const [entries, setEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ entry_date: todayStr, employee_id: '', requirements_assigned: '', expectations: '' });

  const systemRole = getSystemRole();
  const canManage = ['super_admin', 'admin_admin', 'admin_user', 'hr', 'leader', 'user'].includes(systemRole);

  // Weeks overlapping the selected month -> "Week 51 (14 Dec - 20 Dec)"
  const weekOptions = (() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const last = new Date(y, m, 0);
    const options = [];
    let ws = startOfWeek(first);
    while (ws <= last) {
      const we = new Date(ws.getTime() + 6 * 24 * 60 * 60 * 1000);
      const fmt = (d) => `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}`;
      options.push({
        value: ws.toISOString().slice(0, 10),
        label: `Week ${isoWeekNumber(ws)} (${fmt(ws)} - ${fmt(we)})`,
      });
      ws = new Date(ws.getTime() + 7 * 24 * 60 * 60 * 1000);
    }
    return options;
  })();

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const params = { range_type: rangeType };
      if (rangeType === 'week') {
        params.ref_date = selectedWeek;
      } else if (rangeType === 'month') {
        params.ref_date = `${selectedMonth}-01`;
      }
      const res = await fetchDailyTrackerEntries(params);
      setEntries(res.data || []);
    } catch (err) {
      console.error('Failed to load daily tracker:', err);
    } finally {
      setLoading(false);
    }
  }, [rangeType, selectedWeek, selectedMonth]);

  useEffect(() => {
    loadEntries();
    fetchTrackerEmployees()
      .then((res) => setEmployees(res.data || []))
      .catch(() => {});  }, [loadEntries]);

  // Group entries by BU team (not restricted to a single BU)
  const groupedByBU = entries.reduce((acc, entry) => {
    const bu = entry.business_unit || 'Unassigned';
    if (!acc[bu]) acc[bu] = [];
    acc[bu].push(entry);
    return acc;
  }, {});

  const openAddModal = () => {
    setEditingId(null);
    setForm({ entry_date: todayStr, employee_id: '', requirements_assigned: '', expectations: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingId(entry.id);
    setForm({
      entry_date: entry.entry_date,
      employee_id: entry.employee_id,
      requirements_assigned: entry.requirements_assigned,
      expectations: entry.expectations,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await updateTrackerEntry(editingId, form);
      } else {
        await createTrackerEntry(form);
      }
      setIsModalOpen(false);
      await loadEntries();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this tracker entry?')) return;
    try {
      await deleteTrackerEntry(id);
      await loadEntries();
    } catch {
      alert('Failed to delete entry.');
    }
  };

  const employeeOptions = employees.map((e) => ({
    value: e.employee_id,
    label: `${e.name} (${e.employee_id})${e.business_unit ? ` — ${e.business_unit}` : ''}`,
  }));

  const resetToToday = () => {
    setRangeType('day');
    setSelectedMonth(defaultMonth);
    setSelectedWeek(startOfWeek(new Date()).toISOString().slice(0, 10));
  };

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-rose-50 via-pink-50 to-rose-100 border border-rose-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-rose-600 shrink-0">
              <CalendarRange size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Daily Tracker</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Requirements assigned to each employee for the day, along with expectations
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-lg">
              Today: {today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/admin-central')}>Back</Button>
            <Button variant="secondary" icon={RefreshCw} onClick={loadEntries}>Refresh</Button>
            {canManage && <Button icon={Plus} onClick={openAddModal}>Add Entry</Button>}
          </div>
        </div>

        {/* Range Filters — Week / Month pickers + TODAY as latest reference (doc 4.11) */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetToToday}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                rangeType === 'day'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-gray-300 hover:bg-gray-50'
              }`}
            >
              TODAY
            </button>
            <select
              value={rangeType === 'week' ? selectedWeek : ''}
              onChange={(e) => { setRangeType('week'); setSelectedWeek(e.target.value); }}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700 max-w-[220px]"
            >
              <option value="" disabled>Week</option>
              {weekOptions.map((w) => (
                <option key={w.value} value={w.value}>{w.label}</option>
              ))}
            </select>
            <select
              value={rangeType === 'month' ? selectedMonth : ''}
              onChange={(e) => { setRangeType('month'); setSelectedMonth(e.target.value || defaultMonth); }}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="" disabled>Month</option>
              {MONTH_NAMES.map((name, idx) => {
                const val = `${new Date().getFullYear()}-${String(idx + 1).padStart(2, '0')}`;
                return <option key={val} value={val}>{name}</option>;
              })}
            </select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {entries.length} entr{entries.length === 1 ? 'y' : 'ies'} • {rangeType === 'day' ? 'TODAY' : rangeType === 'week' ? (weekOptions.find(w => w.value === selectedWeek)?.label || 'This Week') : `Month ${selectedMonth.split('-')[1]}`}
          </span>
        </div>

        {/* Entries grouped by BU team */}
        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">Loading tracker...</div>
        ) : entries.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">
            No entries for {rangeType === 'day' ? 'today' : rangeType === 'week' ? 'this week' : 'this month'}.
          </div>
        ) : (
          Object.entries(groupedByBU).map(([bu, rows]) => (
            <div key={bu} className="space-y-2">
              <div className="flex items-center gap-2 px-1">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{bu} Team</span>
                <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">{rows.length}</span>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Employee</th>
                      <th className="py-3 px-4">Requirements Assigned</th>
                      <th className="py-3 px-4">Expectations</th>
                      {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {rows.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                          {entry.entry_date === todayStr ? (
                            <span className="inline-flex items-center gap-1.5">
                              {entry.entry_date}
                              <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full">TODAY</span>
                            </span>
                          ) : (
                            entry.entry_date
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-800">
                          {entry.employee_name}
                          <span className="block text-[10px] text-slate-400 font-semibold">{entry.employee_id}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{entry.requirements_assigned || '—'}</td>
                        <td className="py-3 px-4 text-slate-500 max-w-md whitespace-pre-line">{entry.expectations || '—'}</td>
                        {canManage && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button type="button" title="Edit" onClick={() => openEditModal(entry)} className="p-1.5 text-slate-500 hover:text-blue-600"><Pencil size={16} /></button>
                              {['super_admin', 'admin_admin', 'admin_user'].includes(systemRole) && (
                                <button type="button" title="Delete" onClick={() => handleDelete(entry.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">{editingId ? 'Edit Entry' : 'Add Entry'}</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700"><X size={18} /></button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <Input label="Date" type="date" required value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />
              <Select
                label="Employee"
                required
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                placeholder="Select employee"
                options={employeeOptions}
              />
              <Input
                label="Requirements Assigned"
                value={form.requirements_assigned}
                onChange={(e) => setForm({ ...form, requirements_assigned: e.target.value })}
                placeholder="e.g. JOB0001, JOB0002"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expectations</label>
                <textarea
                  rows={3}
                  value={form.expectations}
                  onChange={(e) => setForm({ ...form, expectations: e.target.value })}
                  placeholder="e.g. 5 relevant profiles per requirement by EOD"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default DailyTrackerPage;
