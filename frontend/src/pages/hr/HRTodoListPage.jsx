import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Eye,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Clock,
  PlayCircle,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchHRTodos, createHRTodo, updateHRTodo, deleteHRTodo } from '../../api/hrTodoApi';
import { getSystemRole } from '../../api/authApi';

const STATUS_META = {
  Completed: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
  'In Progress': { bg: 'bg-blue-50 text-blue-700 border-blue-200', icon: PlayCircle },
  Pending: { bg: 'bg-slate-100 text-slate-700 border-slate-200', icon: Clock },
  Overdue: { bg: 'bg-red-50 text-red-700 border-red-200', icon: AlertCircle },
};

const HRTodoListPage = () => {
  const navigate = useNavigate();
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [monthFilter, setMonthFilter] = useState(defaultMonth); // YYYY-MM or 'ALL'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const systemRole = getSystemRole();
  const canManage = ['super_admin', 'hr', 'admin_admin'].includes(systemRole);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // add | edit | view
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    due_date: '',
    task: '',
    owner: '',
    status: 'Pending',
    comments: '',
  });

  const loadTasks = async () => {
    setLoading(true);
    try {
      const params = {};
      if (monthFilter && monthFilter !== 'ALL') {
        const [y, m] = monthFilter.split('-');
        params.year = Number(y);
        params.month = Number(m);
      }
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (ownerFilter !== 'ALL') params.owner = ownerFilter;

      const res = await fetchHRTodos(params);
      setTasks(res.data || []);
    } catch (err) {
      console.error('Failed to load HR To-Do tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthFilter, statusFilter, ownerFilter]);

  const uniqueOwners = Array.from(new Set(tasks.map((t) => t.owner).filter(Boolean)));

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    setForm({
      due_date: `${monthFilter !== 'ALL' ? monthFilter : defaultMonth}-01`,
      task: '',
      owner: '',
      status: 'Pending',
      comments: '',
    });
    setIsModalOpen(true);
  };

  const openTaskModal = (t, mode) => {
    setModalMode(mode);
    setEditingId(t.id);
    setForm({
      due_date: t.due_date,
      task: t.task,
      owner: t.owner,
      status: t.status,
      comments: t.comments || '',
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'edit' && editingId) {
        await updateHRTodo(editingId, form);
      } else {
        await createHRTodo(form);
      }
      setIsModalOpen(false);
      await loadTasks();
    } catch (err) {
      console.error('Failed to save task:', err);
      alert('Failed to save task. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await deleteHRTodo(id);
      await loadTasks();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border border-blue-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
              <ClipboardList size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">To-Do List</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Track and manage your HR tasks, deadlines and activities
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/hr-central')}>
              Back
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={openAddModal}>
                Add Task
              </Button>
            )}
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={monthFilter === 'ALL' ? '' : monthFilter}
                onChange={(e) => setMonthFilter(e.target.value || 'ALL')}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
              />
              <button
                type="button"
                onClick={() => setMonthFilter('ALL')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  monthFilter === 'ALL'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                All Months
              </button>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="ALL">All Status</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>

            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="ALL">All Owners</option>
              {uniqueOwners.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
          </div>

          <span className="text-xs text-slate-500 font-medium">
            Showing {tasks.length} task{tasks.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                <th className="py-3 px-4">Sr. No.</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Task / Description</th>
                <th className="py-3 px-4">Owner</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Comments</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">
                    Loading tasks...
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-gray-500">
                    No tasks found for the selected filter.
                  </td>
                </tr>
              ) : (
                tasks.map((t, idx) => {
                  const meta = STATUS_META[t.status] || STATUS_META.Pending;
                  const StatusIcon = meta.icon;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">{t.due_date}</td>
                      <td className="py-3 px-4 text-slate-800">{t.task}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{t.owner}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.bg}`}>
                          <StatusIcon size={12} />
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{t.comments || '—'}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openTaskModal(t, 'view')}
                            className="p-1 text-slate-500 hover:text-blue-600"
                            title="View"
                          >
                            <Eye size={16} />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openTaskModal(t, 'edit')}
                                className="p-1 text-slate-500 hover:text-blue-600"
                                title="Edit"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(t.id)}
                                className="p-1 text-slate-500 hover:text-red-600"
                                title="Delete"
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit / View Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">
                {modalMode === 'add' ? 'Add Task' : modalMode === 'edit' ? 'Edit Task' : 'Task Details'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Due Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    disabled={modalMode === 'view'}
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    disabled={modalMode === 'view'}
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Task / Description <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={modalMode === 'view'}
                  value={form.task}
                  onChange={(e) => setForm({ ...form, task: e.target.value })}
                  placeholder="e.g. Employee Onboarding Checklist"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Owner <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  disabled={modalMode === 'view'}
                  value={form.owner}
                  onChange={(e) => setForm({ ...form, owner: e.target.value })}
                  placeholder="e.g. HR Team / Aditi Sharma"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Comments</label>
                <textarea
                  rows={2}
                  disabled={modalMode === 'view'}
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                  {modalMode === 'view' ? 'Close' : 'Cancel'}
                </Button>
                {modalMode !== 'view' && (
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : modalMode === 'edit' ? 'Update' : 'Save'}
                  </Button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default HRTodoListPage;
