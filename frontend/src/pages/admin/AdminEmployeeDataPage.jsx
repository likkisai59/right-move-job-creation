import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  ArrowLeft,
  RefreshCw,
  X,
  ShieldCheck,
  ClipboardCheck,
  Eye,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import { fetchEmployees, getAdminDetails, updateAdminDetails, updateAdminExitChecklist } from '../../api/employeesApi';
import { fetchSIMCards, fetchSystems, fetchKeyboards, fetchMice } from '../../api/inventoryApi';
import { getSystemRole } from '../../api/authApi';

const YES_NO_NA = [
  { value: 'Yes', label: 'Yes' },
  { value: 'No', label: 'No' },
  { value: 'NA', label: 'NA' },
];
const YES_NO = [
  { value: 'Yes', label: 'Yes' },
  { value: 'No', label: 'No' },
];

// Admin Employee Exit Checklist items (doc 4.2)
const ADMIN_EXIT_ITEMS = [
  { key: 'sim_card_collected', label: 'SIM card collected' },
  { key: 'whatsapp_backup_taken', label: 'WhatsApp backup taken' },
  { key: 'gmail_removed_from_phone', label: 'Gmail ID removed from phone' },
  { key: 'pc_laptop_collected', label: 'PC / Laptop collected' },
  { key: 'gmail_password_changed', label: 'Gmail ID password changed', allowNA: true },
  { key: 'linkedin_password_changed', label: 'LinkedIn account password changed', allowNA: true },
  { key: 'removed_from_whatsapp_groups', label: 'Removed from WhatsApp groups' },
  { key: 'id_card_collected', label: 'ID card collected' },
  { key: 'outlook_backup_taken', label: 'Outlook backup taken', allowNA: true },
  { key: 'outlook_mail_deleted', label: 'Outlook mail ID deleted', allowNA: true },
  { key: 'removed_from_insurance', label: 'Removed from insurance policy', allowNA: true },
  { key: 'removed_from_biometric', label: 'Removed from biometric system' },
];

const EMPTY_ADMIN_DETAILS = {
  outlook_mail_assigned: '', outlook_mail_id: '',
  sim_card_assigned: '', sim_card_number: '',
  gmail_configured: '', gmail_id: '',
  whatsapp_business_configured: '',
  system_assigned: '', monitor_number: '', keyboard_number: '', mouse_number: '', laptop_number: '',
  google_sheet_configured: '', linkedin_configured: '',
  added_to_biometric: '', added_to_whatsapp_groups: '',
  insurance_policy_admitted: '', id_card_admitted: '',
};

const ProfileBadge = ({ status }) => {
  const meta = {
    Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'In Progress': 'bg-amber-50 text-amber-700 border-amber-200',
    Draft: 'bg-slate-100 text-slate-600 border-slate-200',
  }[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  return <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${meta}`}>{status || 'Draft'}</span>;
};

const AdminEmployeeDataPage = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [inventory, setInventory] = useState({ sims: [], systems: [], keyboards: [], mice: [] });

  // Admin Details modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeEmployee, setActiveEmployee] = useState(null);
  const [detailsForm, setDetailsForm] = useState(EMPTY_ADMIN_DETAILS);
  const [savingDetails, setSavingDetails] = useState(false);

  // Exit Checklist modal
  const [exitOpen, setExitOpen] = useState(false);
  const [exitEmployee, setExitEmployee] = useState(null);
  const [exitChecklist, setExitChecklist] = useState({});
  const [savingExit, setSavingExit] = useState(false);

  const systemRole = getSystemRole();
  const isAdmin = ['super_admin', 'admin_admin', 'admin_user'].includes(systemRole);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchEmployees({});
      setEmployees(res.data || []);
    } catch (err) {
      console.error('Failed to load employees:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
    Promise.all([fetchSIMCards(), fetchSystems(), fetchKeyboards(), fetchMice()])
      .then(([s, sy, k, m]) => setInventory({ sims: s.data || [], systems: sy.data || [], keyboards: k.data || [], mice: m.data || [] }))
      .catch(() => {});
  }, [loadEmployees]);

  const filtered = employees.filter((e) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (e.firstName || '').toLowerCase().includes(q) ||
      (e.lastName || '').toLowerCase().includes(q) ||
      (e.employeeId || '').toLowerCase().includes(q) ||
      (e.designation || '').toLowerCase().includes(q)
    );
  });

  // ── Admin Details ───────────────────────────────────────────
  const openAdminDetails = async (emp) => {
    setActiveEmployee(emp);
    setDetailsForm({ ...EMPTY_ADMIN_DETAILS });
    setDetailsOpen(true);
    try {
      const res = await getAdminDetails(emp.id);
      if (res?.data) {
        setDetailsForm({ ...EMPTY_ADMIN_DETAILS, ...res.data, profile_status_admin: undefined, completion_percentage_admin: undefined });
      }
    } catch (err) {
      console.error('Failed to load admin details:', err);
    }
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setSavingDetails(true);
    try {
      const res = await updateAdminDetails(activeEmployee.id, detailsForm);
      setDetailsOpen(false);
      alert(res.message || 'Admin details saved');
      await loadEmployees();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to save admin details.');
    } finally {
      setSavingDetails(false);
    }
  };

  // ── Exit Checklist ──────────────────────────────────────────
  const openExitChecklist = (emp) => {
    setExitEmployee(emp);
    let saved = {};
    try {
      saved = emp.adminExitChecklist ? JSON.parse(emp.adminExitChecklist) : {};
    } catch {
      saved = {};
    }
    setExitChecklist(saved);
    setExitOpen(true);
  };

  const handleSaveExitChecklist = async () => {
    if (!exitEmployee) return;
    setSavingExit(true);
    try {
      const res = await updateAdminExitChecklist(exitEmployee.id, exitChecklist, true);
      setExitOpen(false);
      alert(res.message || 'Admin exit checklist saved');
      await loadEmployees();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to save exit checklist.');
    } finally {
      setSavingExit(false);
    }
  };

  const parseHrChecklist = (emp) => {
    try {
      return emp.hrExitChecklist ? JSON.parse(emp.hrExitChecklist) : null;
    } catch {
      return null;
    }
  };

  // In-store options (plus the value already selected for this employee)
  // Number fields allow an entry from in-store inventory or NA (doc 4.1)
  const withNA = (opts) => [{ value: 'NA', label: 'NA' }, ...opts];
  const simOptions = withNA(inventory.sims
    .filter((s) => !s.current_user_id || s.sim_number === detailsForm.sim_card_number)
    .map((s) => ({ value: s.sim_number, label: `${s.sim_number} (${s.operator})` })));
  const systemOptions = withNA(inventory.systems
    .filter((s) => !s.current_user_id || s.rm_code === detailsForm.laptop_number)
    .map((s) => ({ value: s.rm_code, label: `${s.rm_code} (${s.system_type}${s.brand ? ` - ${s.brand}` : ''})` })));
  const keyboardOptions = withNA(inventory.keyboards
    .filter((k) => !k.current_user_id || k.rm_code === detailsForm.keyboard_number)
    .map((k) => ({ value: k.rm_code, label: k.rm_code })));
  const mouseOptions = withNA(inventory.mice
    .filter((m) => !m.current_user_id || m.rm_code === detailsForm.mouse_number)
    .map((m) => ({ value: m.rm_code, label: m.rm_code })));

  const setField = (field, value) => setDetailsForm((prev) => ({ ...prev, [field]: value }));

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border border-blue-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
              <Users size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Employee Data</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Master Data and Add Admin Details for every employee
                {!isAdmin && ' (Admin details are read-only for HR)'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/admin-central')}>Back</Button>
            <Button variant="secondary" icon={RefreshCw} onClick={loadEmployees}>Refresh</Button>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center justify-between gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, employee ID or designation..."
            className="w-full max-w-sm rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
          />
          <span className="text-xs text-slate-500 font-medium">{filtered.length} employee{filtered.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                <th className="py-3 px-4">Sr.</th>
                <th className="py-3 px-4">Employee ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Designation</th>
                <th className="py-3 px-4">BU</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Admin Profile</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-500">Loading employees...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-500">No employees found.</td></tr>
              ) : (
                filtered.map((emp, i) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{emp.employeeId}</td>
                    <td className="py-3 px-4 text-slate-800">{`${emp.firstName || ''} ${emp.lastName || ''}`.trim()}</td>
                    <td className="py-3 px-4 text-slate-600">{emp.designation || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">{emp.assignedBusinessUnit || '—'}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${emp.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                        {emp.status || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4"><ProfileBadge status={emp.profileStatusAdmin} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          title="View Master Data"
                          onClick={() => navigate(`/employees/edit/${emp.id}`)}
                          className="p-1.5 text-slate-500 hover:text-blue-600"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          title={isAdmin ? 'Add / Edit Admin Details' : 'View Admin Details (read-only)'}
                          onClick={() => openAdminDetails(emp)}
                          className="p-1.5 text-slate-500 hover:text-blue-600"
                        >
                          <ShieldCheck size={16} />
                        </button>
                        <button
                          type="button"
                          title="Admin Exit Checklist"
                          onClick={() => openExitChecklist(emp)}
                          className="p-1.5 text-slate-500 hover:text-amber-600"
                        >
                          <ClipboardCheck size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Admin Details Modal ─────────────────────────────── */}
      {detailsOpen && activeEmployee && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <h3 className="text-base font-bold text-slate-900">
                Admin Details — {`${activeEmployee.firstName || ''} ${activeEmployee.lastName || ''}`.trim()} ({activeEmployee.employeeId})
              </h3>
              <button type="button" onClick={() => setDetailsOpen(false)} className="text-gray-500 hover:text-gray-700"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveDetails} className="p-5 space-y-5">
              <fieldset disabled={!isAdmin} className="space-y-5 disabled:opacity-70">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select label="Outlook Mail ID Assigned" required value={detailsForm.outlook_mail_assigned || ''} onChange={(e) => setField('outlook_mail_assigned', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Input label="Outlook Mail ID" value={detailsForm.outlook_mail_id || ''} onChange={(e) => setField('outlook_mail_id', e.target.value)} placeholder="name@rightmove.in" />

                  <Select label="SIM Card Issued" required value={detailsForm.sim_card_assigned || ''} onChange={(e) => setField('sim_card_assigned', e.target.value)} options={YES_NO} placeholder="Select" />
                  <Select label="SIM Card Number (from in-store inventory)" value={detailsForm.sim_card_number || ''} onChange={(e) => setField('sim_card_number', e.target.value)} options={simOptions} placeholder="Select SIM" />

                  <Select label="Gmail ID Configured" required value={detailsForm.gmail_configured || ''} onChange={(e) => setField('gmail_configured', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Input label="Gmail ID" value={detailsForm.gmail_id || ''} onChange={(e) => setField('gmail_id', e.target.value)} placeholder="name@gmail.com" />

                  <Select label="WhatsApp Configured" required value={detailsForm.whatsapp_business_configured || ''} onChange={(e) => setField('whatsapp_business_configured', e.target.value)} options={YES_NO} placeholder="Select" />
                  <Select label="System / Laptop Assigned" required value={detailsForm.system_assigned || ''} onChange={(e) => setField('system_assigned', e.target.value)} options={YES_NO} placeholder="Select" />

                  <Input label="Monitor Number (or NA)" value={detailsForm.monitor_number || ''} onChange={(e) => setField('monitor_number', e.target.value)} placeholder="e.g. MON12 / NA" />
                  <Select label="Keyboard Number (in-store RM Code)" value={detailsForm.keyboard_number || ''} onChange={(e) => setField('keyboard_number', e.target.value)} options={keyboardOptions} placeholder="Select keyboard" />
                  <Select label="Mouse Number (in-store RM Code)" value={detailsForm.mouse_number || ''} onChange={(e) => setField('mouse_number', e.target.value)} options={mouseOptions} placeholder="Select mouse" />
                  <Select label="Laptop Number (in-store RM Code)" value={detailsForm.laptop_number || ''} onChange={(e) => setField('laptop_number', e.target.value)} options={systemOptions} placeholder="Select system" />

                  <Select label="Google Sheet Assigned & Shared" required value={detailsForm.google_sheet_configured || ''} onChange={(e) => setField('google_sheet_configured', e.target.value)} options={YES_NO} placeholder="Select" />
                  <Select label="LinkedIn Configured" required value={detailsForm.linkedin_configured || ''} onChange={(e) => setField('linkedin_configured', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Select label="Added to Biometric System" required value={detailsForm.added_to_biometric || ''} onChange={(e) => setField('added_to_biometric', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Select label="Added to All WhatsApp Groups" required value={detailsForm.added_to_whatsapp_groups || ''} onChange={(e) => setField('added_to_whatsapp_groups', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Select label="Added to Insurance Policy" required value={detailsForm.insurance_policy_admitted || ''} onChange={(e) => setField('insurance_policy_admitted', e.target.value)} options={YES_NO_NA} placeholder="Select" />
                  <Select label="ID Card Assigned" required value={detailsForm.id_card_admitted || ''} onChange={(e) => setField('id_card_admitted', e.target.value)} options={YES_NO} placeholder="Select" />
                </div>
                <p className="text-xs text-slate-500">
                  Note: If any setup/allocation field is marked "No", the employee's profile status stays <strong>In Process</strong>.
                </p>
              </fieldset>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setDetailsOpen(false)}>Close</Button>
                {isAdmin && <Button type="submit" disabled={savingDetails}>{savingDetails ? 'Saving...' : 'Save Admin Details'}</Button>}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Exit Checklist Modal ────────────────────────────── */}
      {exitOpen && exitEmployee && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50 sticky top-0 z-10">
              <h3 className="text-base font-bold text-slate-900">
                Exit Checklist — {`${exitEmployee.firstName || ''} ${exitEmployee.lastName || ''}`.trim()} ({exitEmployee.employeeId})
              </h3>
              <button type="button" onClick={() => setExitOpen(false)} className="text-gray-500 hover:text-gray-700"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-6">
              {/* HR Checklist — read-only */}
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-2">HR Exit Checklist (read-only)</h4>
                {(() => {
                  const hr = parseHrChecklist(exitEmployee);
                  if (!hr || Object.keys(hr).length === 0) {
                    return <p className="text-sm text-gray-500 italic">HR exit checklist not filled yet.</p>;
                  }
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      {Object.entries(hr).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                          <span className="text-slate-600 capitalize">{k.replace(/_/g, ' ')}</span>
                          <span className="font-semibold text-slate-800">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Assigned assets summary */}
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-2">Assigned Assets</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                  <div className="bg-slate-50 rounded-lg px-3 py-2"><span className="block text-[10px] font-bold text-slate-400 uppercase">SIM</span><span className="text-slate-700">{exitEmployee.simCardNumber || '—'}</span></div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2"><span className="block text-[10px] font-bold text-slate-400 uppercase">Laptop / System</span><span className="text-slate-700">{exitEmployee.laptopNumber || '—'}</span></div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2"><span className="block text-[10px] font-bold text-slate-400 uppercase">Keyboard</span><span className="text-slate-700">{exitEmployee.keyboardNumber || '—'}</span></div>
                  <div className="bg-slate-50 rounded-lg px-3 py-2"><span className="block text-[10px] font-bold text-slate-400 uppercase">Mouse</span><span className="text-slate-700">{exitEmployee.mouseNumber || '—'}</span></div>
                </div>
                <p className="text-xs text-slate-500 mt-2">Saving the checklist marks returned assets (SIM, system, keyboard, mouse) as <strong>In Store</strong> in the Inventory trackers.</p>
              </div>

              {/* Admin Checklist — editable by Admin */}
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-2">Admin Employee Exit Checklist</h4>
                <fieldset disabled={!isAdmin} className="space-y-2 disabled:opacity-70">
                  {ADMIN_EXIT_ITEMS.map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-3 bg-slate-50 rounded-lg px-3 py-2">
                      <span className="text-sm text-slate-700">{item.label}</span>
                      <select
                        value={exitChecklist[item.key] || ''}
                        onChange={(e) => setExitChecklist({ ...exitChecklist, [item.key]: e.target.value })}
                        className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs text-slate-700 w-28"
                      >
                        <option value="">Select</option>
                        <option value="Yes">Yes</option>
                        <option value="No">No</option>
                        <option value="NA">NA</option>
                      </select>
                    </div>
                  ))}
                </fieldset>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setExitOpen(false)}>Close</Button>
                {isAdmin && <Button onClick={handleSaveExitChecklist} disabled={savingExit}>{savingExit ? 'Saving...' : 'Save Checklist & Return Assets'}</Button>}
              </div>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default AdminEmployeeDataPage;
