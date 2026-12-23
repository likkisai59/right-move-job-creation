import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ticket, ArrowLeft, RefreshCw, X } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchAllTickets, updateTicketStatus } from '../../api/ticketsApi';
import { getSystemRole, getCurrentUser } from '../../api/authApi';

const STATUS_META = {
  OPEN: { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: 'Open' },
  IN_PROGRESS: { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'In Progress' },
  COMPLETED: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed' },
  RESOLVED: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Completed' },
};

const AdminTicketsPage = () => {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Status update modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [newStatus, setNewStatus] = useState('IN_PROGRESS');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const systemRole = getSystemRole();
  const user = getCurrentUser() || {};
  const empId = user.employee_id || user.username || '';
  const canManage = ['super_admin', 'admin_admin', 'admin_user', 'hr'].includes(systemRole);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAllTickets(systemRole, empId);
      setTickets(Array.isArray(res) ? res : (res?.data || []));
    } catch (err) {
      console.error('Failed to load tickets:', err);
    } finally {
      setLoading(false);
    }
  }, [systemRole, empId]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const openStatusModal = (ticket) => {
    setActiveTicket(ticket);
    setNewStatus(ticket.status === 'OPEN' ? 'IN_PROGRESS' : 'COMPLETED');
    setComment('');
    setIsModalOpen(true);
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSaving(true);
    try {
      await updateTicketStatus(activeTicket.id, newStatus, comment, empId);
      setIsModalOpen(false);
      await loadTickets();
    } catch (err) {
      console.error('Failed to update ticket status:', err);
      alert(err?.response?.data?.detail || 'Failed to update ticket status.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = statusFilter === 'ALL' ? tickets : tickets.filter((t) => t.status === statusFilter);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 border border-amber-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-amber-600 shrink-0">
              <Ticket size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Tickets Raised</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Update ticket status to In Progress or Completed with comments
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/admin-central')}>
              Back
            </Button>
            <Button variant="secondary" icon={RefreshCw} onClick={loadTickets}>
              Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
          >
            <option value="ALL">All Status</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="RESOLVED">Completed (legacy)</option>
          </select>
          <span className="text-xs text-slate-500 font-medium">
            Showing {filtered.length} ticket{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                <th className="py-3 px-4">Sr. No.</th>
                <th className="py-3 px-4">Raised On</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Raised By</th>
                <th className="py-3 px-4">Assigned To</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Comments</th>
                {canManage && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="py-8 text-center text-gray-500">Loading tickets...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 8 : 7} className="py-8 text-center text-gray-500">No tickets found.</td>
                </tr>
              ) : (
                filtered.map((t, idx) => {
                  const meta = STATUS_META[t.status] || STATUS_META.OPEN;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">{t.raised_on}</td>
                      <td className="py-3 px-4 text-slate-800 max-w-xs">{t.description}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{t.raised_by}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{t.assigned_to}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.bg}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs whitespace-pre-line">{t.comments || '—'}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openStatusModal(t)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                          >
                            Update Status
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Status Update Modal */}
      {isModalOpen && activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">Update Ticket Status</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleStatusUpdate} className="p-5 space-y-4">
              <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-700">
                <p className="font-semibold">{activeTicket.description}</p>
                <p className="text-xs text-slate-500 mt-1">Raised by {activeTicket.raised_by} on {activeTicket.raised_on}</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Comments</label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Add a comment while updating the status..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Updating...' : 'Update Status'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default AdminTicketsPage;
