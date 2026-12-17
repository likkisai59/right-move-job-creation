import React, { useState, useEffect } from 'react';
import { X, UserX, ClipboardCheck, FileText } from 'lucide-react';
import Button from '../common/Button';
import { inactivateEmployee } from '../../api/employeesApi';

const EXIT_TYPES = [
  'One Day',
  'Completed Notice Period',
  'Absconded',
  'Terminated',
  'Buyout',
];

const ExitEmployeeModal = ({ isOpen, onClose, employees = [], onSuccess }) => {
  const activeEmployees = employees.filter((e) => e.status === 'Active');

  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [activeTab, setActiveTab] = useState('details'); // details | interview | checklists
  const [saving, setSaving] = useState(false);

  const [exitDetails, setExitDetails] = useState({
    date_of_exit: '',
    reason_for_leaving: '',
    exit_type: 'Completed Notice Period',
    reporting_manager_at_exit: '',
    eligible_for_rehire: 'Yes',
  });

  const [exitInterview, setExitInterview] = useState({
    overall_experience: '',
    management_feedback: '',
    work_environment_feedback: '',
    suggestions: '',
  });

  const [hrChecklist, setHrChecklist] = useState({
    inactivate_employee: 'No',
    exit_interview: 'No',
    experience_letter: 'No',
  });

  const [adminChecklist, setAdminChecklist] = useState({ notes: '' });
  const [accountChecklist, setAccountChecklist] = useState({ notes: '' });

  useEffect(() => {
    if (selectedEmpId) {
      const emp = activeEmployees.find((e) => String(e.id) === String(selectedEmpId));
      if (emp) {
        setExitDetails((prev) => ({
          ...prev,
          reporting_manager_at_exit: emp.reportingTo || emp.reporting_to || '',
        }));
      }
    }
  }, [selectedEmpId]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEmpId) {
      alert('Please select an employee to inactivate.');
      return;
    }
    if (!exitDetails.date_of_exit || !exitDetails.reason_for_leaving) {
      alert('Please fill Date of Exit and Reason for Leaving.');
      return;
    }

    setSaving(true);
    try {
      await inactivateEmployee(selectedEmpId, {
        date_of_exit: exitDetails.date_of_exit,
        reason_for_leaving: exitDetails.reason_for_leaving,
        exit_type: exitDetails.exit_type,
        reporting_manager_at_exit: exitDetails.reporting_manager_at_exit,
        eligible_for_rehire: exitDetails.eligible_for_rehire,
        exit_interview_form: JSON.stringify(exitInterview),
        hr_exit_checklist: JSON.stringify(hrChecklist),
        admin_exit_checklist: JSON.stringify(adminChecklist),
        account_exit_checklist: JSON.stringify(accountChecklist),
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to inactivate employee:', err);
      alert('Failed to inactivate employee. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <UserX size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Exit Employees — Inactivate</h2>
              <p className="text-xs text-slate-500">Record exit details, exit interview & checklists</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-500">
            <X size={18} />
          </button>
        </div>

        {/* Employee Selector & Tabs */}
        <div className="px-6 pt-4 border-b border-gray-200 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Active Employee <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Select Employee --</option>
              {activeEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeId} — {emp.firstName} {emp.lastName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-4 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              className={`pb-2.5 border-b-2 transition-colors ${
                activeTab === 'details'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Exit Details
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('interview')}
              className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'interview'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <FileText size={14} /> Exit Interview Form
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('checklists')}
              className={`pb-2.5 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'checklists'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <ClipboardCheck size={14} /> Exit Checklists (HR / Admin / Accounts)
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === 'details' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date of Exit <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={exitDetails.date_of_exit}
                  onChange={(e) => setExitDetails({ ...exitDetails, date_of_exit: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Type of Exit <span className="text-red-500">*</span>
                </label>
                <select
                  value={exitDetails.exit_type}
                  onChange={(e) => setExitDetails({ ...exitDetails, exit_type: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {EXIT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reporting Manager at Exit (Auto)
                </label>
                <input
                  type="text"
                  readOnly
                  value={exitDetails.reporting_manager_at_exit}
                  placeholder="Auto-filled from employee record"
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Eligibility for Rehire
                </label>
                <select
                  value={exitDetails.eligible_for_rehire}
                  onChange={(e) => setExitDetails({ ...exitDetails, eligible_for_rehire: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="Yes">Yes</option>
                  <option value="No">No</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason for Leaving <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={exitDetails.reason_for_leaving}
                  onChange={(e) => setExitDetails({ ...exitDetails, reason_for_leaving: e.target.value })}
                  placeholder="Enter reason for leaving..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {activeTab === 'interview' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Overall Experience</label>
                <textarea
                  rows={2}
                  value={exitInterview.overall_experience}
                  onChange={(e) => setExitInterview({ ...exitInterview, overall_experience: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Feedback on Management</label>
                <textarea
                  rows={2}
                  value={exitInterview.management_feedback}
                  onChange={(e) => setExitInterview({ ...exitInterview, management_feedback: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Work Environment Feedback</label>
                <textarea
                  rows={2}
                  value={exitInterview.work_environment_feedback}
                  onChange={(e) => setExitInterview({ ...exitInterview, work_environment_feedback: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Suggestions for Improvement</label>
                <textarea
                  rows={2}
                  value={exitInterview.suggestions}
                  onChange={(e) => setExitInterview({ ...exitInterview, suggestions: e.target.value })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {activeTab === 'checklists' && (
            <div className="space-y-5">
              {/* HR Exit Checklist */}
              <div className="border border-gray-200 rounded-lg p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">HR Employee Exit Checklist</h3>
                {[
                  { key: 'inactivate_employee', label: 'Inactivate the Employee' },
                  { key: 'exit_interview', label: 'Exit Interview' },
                  { key: 'experience_letter', label: 'Experience Letter' },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{item.label}</span>
                    <select
                      value={hrChecklist[item.key]}
                      onChange={(e) => setHrChecklist({ ...hrChecklist, [item.key]: e.target.value })}
                      className="rounded-md border border-gray-300 px-2.5 py-1 text-sm"
                    >
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </select>
                  </div>
                ))}
              </div>

              {/* Admin Exit Checklist */}
              <div className="border border-gray-200 rounded-lg p-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Admin Employee Exit Checklist</h3>
                <p className="text-xs text-gray-500">Asset handover / ID card / System access notes</p>
                <textarea
                  rows={2}
                  value={adminChecklist.notes}
                  onChange={(e) => setAdminChecklist({ notes: e.target.value })}
                  placeholder="Optional admin checklist notes..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              {/* Account Exit Checklist */}
              <div className="border border-gray-200 rounded-lg p-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900">Account Employee Exit Checklist</h3>
                <p className="text-xs text-gray-500">Full & final settlement / loan recovery notes</p>
                <textarea
                  rows={2}
                  value={accountChecklist.notes}
                  onChange={(e) => setAccountChecklist({ notes: e.target.value })}
                  placeholder="Optional accounts checklist notes..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 bg-slate-50 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Inactivating...' : 'Inactivate Employee'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ExitEmployeeModal;
