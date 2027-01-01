import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  ArrowLeft,
  RefreshCw,
  Download,
  Search,
  X,
  ShieldCheck,
  ClipboardCheck,
  Eye,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import EmployeeTable from '../../components/employees/EmployeeTable';
import {
  fetchEmployees,
  exportEmployees,
  getAdminDetails,
  updateAdminDetails,
  updateAdminExitChecklist,
} from '../../api/employeesApi';
import { fetchDesignations } from '../../api/designationsApi';
import { fetchSIMCards, fetchSystems, fetchKeyboards, fetchMice } from '../../api/inventoryApi';
import { EMPLOYEE_BLOOD_GROUP_OPTIONS } from '../../utils/constants';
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

const INITIAL_FILTERS = {
  search: '',
  status: 'ALL',
  workLocation: 'ALL',
  reportingManager: 'ALL',
  designation: 'ALL',
  bloodGroup: 'ALL',
  minPackage: '',
  maxPackage: '',
  sortField: '',
  sortOrder: 'desc',
};

const isUsableInStore = (item) =>
  item.status !== 'Under Repair' && item.status !== 'Discarded' && !item.current_user_id;

const AdminEmployeeDataPage = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');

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

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 400);
    return () => clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    fetchDesignations()
      .then((res) => {
        if (res?.success) setDesignations(res.data || []);
      })
      .catch((err) => console.error('Failed to load designations:', err));
  }, []);

  const loadInventory = useCallback(async () => {
    try {
      const [s, sy, k, m] = await Promise.all([
        fetchSIMCards(),
        fetchSystems(),
        fetchKeyboards(),
        fetchMice(),
      ]);
      setInventory({
        sims: s.data || [],
        systems: sy.data || [],
        keyboards: k.data || [],
        mice: m.data || [],
      });
    } catch (err) {
      console.error('Failed to load inventory options:', err);
    }
  }, []);

  const buildQueryParams = useCallback(() => {
    const params = {};
    if (debouncedSearch) params.search = debouncedSearch;
    if (filters.status !== 'ALL') params.status = filters.status;
    if (filters.designation !== 'ALL') params.designation = filters.designation;
    if (filters.bloodGroup !== 'ALL') params.blood_group = filters.bloodGroup;
    if (filters.minPackage) params.min_package = filters.minPackage;
    if (filters.maxPackage) params.max_package = filters.maxPackage;
    if (filters.sortField) params.sortField = filters.sortField;
    if (filters.sortOrder) params.sortOrder = filters.sortOrder;
    return params;
  }, [debouncedSearch, filters.status, filters.designation, filters.bloodGroup, filters.minPackage, filters.maxPackage, filters.sortField, filters.sortOrder]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchEmployees(buildQueryParams());
      setEmployees(res.data || []);
    } catch (err) {
      console.error('Failed to load employees:', err);
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleRefresh = async () => {
    await Promise.all([loadEmployees(), loadInventory()]);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportEmployees(buildQueryParams());
    } catch (err) {
      console.error('Export failed:', err);
      alert('Failed to export employees.');
    } finally {
      setExporting(false);
    }
  };

  const handleFilterChange = (keyOrObj, value) => {
    if (keyOrObj && typeof keyOrObj === 'object') {
      setFilters(keyOrObj);
    } else {
      setFilters((prev) => ({ ...prev, [keyOrObj]: value }));
    }
  };

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  // ── Derived stats & HR-equivalent filter options ────────────
  const totalCount = employees.length;
  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const inactiveCount = employees.filter((e) => e.status === 'Inactive').length;

  const uniqueLocations = Array.from(new Set(employees.map((e) => e.work_location).filter(Boolean)));
  const uniqueManagers = Array.from(new Set(employees.map((e) => e.reportingTo || e.reporting_to).filter(Boolean)));

  const filteredEmployees = employees.filter((emp) => {
    if (filters.workLocation !== 'ALL' && (emp.work_location || '') !== filters.workLocation) return false;
    if (filters.reportingManager !== 'ALL' && (emp.reportingTo || emp.reporting_to || '') !== filters.reportingManager) return false;
    return true;
  });

  // ── Admin Details ───────────────────────────────────────────
  const openAdminDetails = async (emp) => {
    setActiveEmployee(emp);
    setDetailsForm({ ...EMPTY_ADMIN_DETAILS });
    setDetailsOpen(true);
    loadInventory();
    try {
      const res = await getAdminDetails(emp.id);
      if (res?.data) {
        setDetailsForm({
          ...EMPTY_ADMIN_DETAILS,
          ...res.data,
          profile_status_admin: undefined,
          completion_percentage_admin: undefined,
        });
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
      await Promise.all([loadEmployees(), loadInventory()]);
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
      await Promise.all([loadEmployees(), loadInventory()]);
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

  // Assignable options: In Store & usable, plus the item already assigned to this employee
  const withNA = (opts) => [{ value: 'NA', label: 'NA' }, ...opts];
  const simOptions = withNA(
    inventory.sims
      .filter((s) => isUsableInStore(s) || s.sim_number === detailsForm.sim_card_number)
      .map((s) => ({ value: s.sim_number, label: `${s.sim_number} (${s.operator})` }))
  );
  const systemOptions = withNA(
    inventory.systems
      .filter((s) => isUsableInStore(s) || s.rm_code === detailsForm.laptop_number)
      .map((s) => ({ value: s.rm_code, label: `${s.rm_code} (${s.system_type}${s.brand ? ` - ${s.brand}` : ''})` }))
  );
  const keyboardOptions = withNA(
    inventory.keyboards
      .filter((k) => isUsableInStore(k) || k.rm_code === detailsForm.keyboard_number)
      .map((k) => ({ value: k.rm_code, label: k.rm_code }))
  );
  const mouseOptions = withNA(
    inventory.mice
      .filter((m) => isUsableInStore(m) || m.rm_code === detailsForm.mouse_number)
      .map((m) => ({ value: m.rm_code, label: m.rm_code }))
  );

  const setField = (field, value) => setDetailsForm((prev) => ({ ...prev, [field]: value }));

  const extraColumns = [
    {
      key: 'assignedAssets',
      header: 'Assigned Assets',
      render: (_, row) => {
        const items = [
          row.simCardNumber && row.simCardNumber !== 'NA' ? `SIM: ${row.simCardNumber}` : null,
          row.laptopNumber && row.laptopNumber !== 'NA' ? `Sys: ${row.laptopNumber}` : null,
          row.keyboardNumber && row.keyboardNumber !== 'NA' ? `KB: ${row.keyboardNumber}` : null,
          row.mouseNumber && row.mouseNumber !== 'NA' ? `Mouse: ${row.mouseNumber}` : null,
        ].filter(Boolean);
        if (items.length === 0) return <span className="text-gray-400 text-xs">—</span>;
        return (
          <div className="flex flex-wrap gap-1 max-w-[220px] whitespace-normal">
            {items.map((label) => (
              <span
                key={label}
                className="inline-flex px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-medium"
              >
                {label}
              </span>
            ))}
          </div>
        );
      },
    },
  ];

  const renderAdminActions = (emp) => (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        title="View Master Data"
        onClick={(e) => { e.stopPropagation(); navigate(`/employees/edit/${emp.id}`); }}
        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
      >
        <Eye size={16} />
      </button>
      <button
        type="button"
        title={isAdmin ? 'Add / Edit Admin Details' : 'View Admin Details (read-only)'}
        onClick={(e) => { e.stopPropagation(); openAdminDetails(emp); }}
        className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
      >
        <ShieldCheck size={16} />
      </button>
      <button
        type="button"
        title="Admin Exit Checklist"
        onClick={(e) => { e.stopPropagation(); openExitChecklist(emp); }}
        className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
      >
        <ClipboardCheck size={16} />
      </button>
    </div>
  );

  return (
    <PageContainer
      title="Employee Data"
      subtitle={`${filteredEmployees.length} employee${filteredEmployees.length !== 1 ? 's' : ''} — Master Data & Admin Details${!isAdmin ? ' (Admin details read-only for HR)' : ''}`}
      actions={
        <div className="flex items-center gap-3">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/admin-central')}>Back</Button>
          <Button variant="secondary" icon={Download} onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting...' : 'Export Excel'}
          </Button>
          <Button variant="secondary" icon={RefreshCw} onClick={handleRefresh}>Refresh</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Quick Stats (same as HR EmployeeListPage) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Users size={22} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Total Employees</p>
              <p className="text-2xl font-bold text-slate-900">{totalCount}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <UserCheck size={22} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Active</p>
              <p className="text-2xl font-bold text-emerald-700">{activeCount}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <UserX size={22} />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Inactive</p>
              <p className="text-2xl font-bold text-rose-700">{inactiveCount}</p>
            </div>
          </div>
        </div>

        {/* Search & Filters Bar (mirrors HR filters) */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              placeholder="Search by name, employee ID or designation..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-1.5 text-sm text-slate-700"
            />
          </div>

          <select
            value={filters.designation}
            onChange={(e) => handleFilterChange('designation', e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            title="Filter by Designation"
          >
            <option value="ALL">All Designations</option>
            {designations.map((d) => (
              <option key={d.id || d.name} value={d.name}>{d.name}</option>
            ))}
          </select>

          <select
            value={filters.bloodGroup}
            onChange={(e) => handleFilterChange('bloodGroup', e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            title="Filter by Blood Group"
          >
            <option value="ALL">All Blood Groups</option>
            {(EMPLOYEE_BLOOD_GROUP_OPTIONS || []).map((bg) => (
              <option key={bg.value || bg} value={bg.value || bg}>{bg.label || bg}</option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700"
            title="Filter by Status"
          >
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-slate-600 hover:bg-gray-50"
          >
            <RefreshCw size={13} /> Reset Filters
          </button>

          <span className="text-xs text-slate-500 font-medium ml-auto">
            {filteredEmployees.length} of {totalCount}
          </span>
        </div>

        {/* Same Table Component & Inline Column Filters as HR Tracker */}
        <EmployeeTable
          employees={filteredEmployees}
          loading={loading}
          filters={filters}
          onFilterChange={handleFilterChange}
          designations={designations}
          locations={uniqueLocations}
          managers={uniqueManagers}
          extraColumns={extraColumns}
          renderActions={renderAdminActions}
          showPassword={false}
          emptyAction={null}
        />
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
                  Note: Saving asset numbers here automatically syncs the Inventory trackers. If any setup/allocation field is marked &quot;No&quot;, the employee&apos;s profile status stays <strong>In Process</strong>.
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
