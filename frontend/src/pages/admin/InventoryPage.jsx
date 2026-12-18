import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  ArrowLeft,
  Plus,
  RefreshCw,
  X,
  Smartphone,
  Monitor,
  Keyboard,
  Mouse,
  Headphones,
  UserPlus,
  Undo2,
  Trash2,
  Pencil,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import {
  fetchSIMCards, addSIMCard, updateSIMCard, deleteSIMCard, assignSIMCard, returnSIMCard,
  fetchSystems, addSystem, deleteSystem, assignSystem, returnSystem,
  fetchKeyboards, addKeyboard, deleteKeyboard, assignKeyboard, returnKeyboard,
  fetchMice, addMouse, deleteMouse, assignMouse, returnMouse,
  fetchHeadphones, addHeadphone, updateHeadphone, deleteHeadphone,
} from '../../api/inventoryApi';
import { fetchEmployees } from '../../api/employeesApi';
import { getSystemRole } from '../../api/authApi';

const TABS = [
  { key: 'sim', label: 'SIM Cards', icon: Smartphone },
  { key: 'systems', label: 'Systems', icon: Monitor },
  { key: 'keyboards', label: 'Keyboards', icon: Keyboard },
  { key: 'mice', label: 'Mice', icon: Mouse },
  { key: 'headphones', label: 'Headphones', icon: Headphones },
];

const IN_STORE = 'In Store';

const StatusPill = ({ value }) => {
  const isStore = value === IN_STORE;
  return (
    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${
      isStore ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
    }`}>
      {value || IN_STORE}
    </span>
  );
};

const InventoryPage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('sim');
  const [loading, setLoading] = useState(true);

  // Data
  const [simCards, setSimCards] = useState([]);
  const [systems, setSystems] = useState([]);
  const [keyboards, setKeyboards] = useState([]);
  const [mice, setMice] = useState([]);
  const [headphones, setHeadphones] = useState([]);
  const [employees, setEmployees] = useState([]);

  // Filters
  const [simFilters, setSimFilters] = useState({ bu: 'ALL', operator: 'ALL', search: '' });
  const [systemFilters, setSystemFilters] = useState({ system_type: 'ALL', brand: 'ALL', search: '' });
  const [hpLocationFilter, setHpLocationFilter] = useState('ALL');

  // Add modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [editingHeadphoneId, setEditingHeadphoneId] = useState(null);

  // Assign modal
  const [assignTarget, setAssignTarget] = useState(null); // { type, id }
  const [assignEmployeeId, setAssignEmployeeId] = useState('');

  const systemRole = getSystemRole();
  const canManage = ['super_admin', 'admin_admin', 'admin_user'].includes(systemRole);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sim, sys, kb, ms, hp] = await Promise.all([
        fetchSIMCards(),
        fetchSystems(),
        fetchKeyboards(),
        fetchMice(),
        fetchHeadphones(),
      ]);
      setSimCards(sim.data || []);
      setSystems(sys.data || []);
      setKeyboards(kb.data || []);
      setMice(ms.data || []);
      setHeadphones(hp.data || []);
    } catch (err) {
      console.error('Failed to load inventory:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    fetchEmployees({ status: 'Active' })
      .then((res) => setEmployees(res.data || []))
      .catch(() => {});
  }, [loadAll]);

  // ── Add form configs per tab ────────────────────────────────
  const openAddModal = () => {
    setEditingHeadphoneId(null);
    if (activeTab === 'sim') setAddForm({ sim_number: '', operator: 'Airtel', monthly_charges: '' });
    if (activeTab === 'systems') setAddForm({ rm_code: '', system_type: 'PC', brand: '' });
    if (activeTab === 'keyboards' || activeTab === 'mice') setAddForm({ rm_code: '' });
    if (activeTab === 'headphones') setAddForm({ rm_code: '', brand: '', location: '', invoice_date: '' });
    setIsAddOpen(true);
  };

  const openEditHeadphone = (row) => {
    setEditingHeadphoneId(row.id);
    setAddForm({ rm_code: row.rm_code, brand: row.brand, location: row.location, invoice_date: row.invoice_date || '' });
    setIsAddOpen(true);
  };

  const handleAddSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (activeTab === 'sim') {
        const payload = {
          sim_number: addForm.sim_number.trim(),
          operator: addForm.operator,
          monthly_charges: addForm.monthly_charges === '' ? null : Number(addForm.monthly_charges),
        };
        if (editingHeadphoneId) {
          await updateSIMCard(editingHeadphoneId, payload);
        } else {
          await addSIMCard(payload);
        }
      } else if (activeTab === 'systems') {
        await addSystem({
          rm_code: addForm.rm_code.trim(),
          system_type: addForm.system_type,
          brand: addForm.brand,
        });
      } else if (activeTab === 'keyboards') {
        await addKeyboard({ rm_code: addForm.rm_code.trim() });
      } else if (activeTab === 'mice') {
        await addMouse({ rm_code: addForm.rm_code.trim() });
      } else if (activeTab === 'headphones') {
        const payload = {
          rm_code: addForm.rm_code.trim(),
          brand: addForm.brand,
          location: addForm.location,
          invoice_date: addForm.invoice_date || null,
        };
        if (editingHeadphoneId) {
          await updateHeadphone(editingHeadphoneId, payload);
        } else {
          await addHeadphone(payload);
        }
      }
      setIsAddOpen(false);
      await loadAll();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data?.detail || 'Failed to save inventory item.';
      alert(msg);
    } finally {
      setSaving(false);
    }
  };

  // ── Assign / Return ─────────────────────────────────────────
  const openAssignModal = (type, id) => {
    setAssignTarget({ type, id });
    setAssignEmployeeId('');
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignTarget || !assignEmployeeId) return;
    const { type, id } = assignTarget;
    try {
      if (type === 'sim') await assignSIMCard(id, assignEmployeeId);
      if (type === 'system') await assignSystem(id, assignEmployeeId);
      if (type === 'keyboard') await assignKeyboard(id, assignEmployeeId);
      if (type === 'mouse') await assignMouse(id, assignEmployeeId);
      setAssignTarget(null);
      await loadAll();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to assign.');
    }
  };

  const handleReturn = async (type, id) => {
    try {
      if (type === 'sim') await returnSIMCard(id);
      if (type === 'system') await returnSystem(id);
      if (type === 'keyboard') await returnKeyboard(id);
      if (type === 'mouse') await returnMouse(id);
      await loadAll();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to return item to store.');
    }
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm('Remove this item from the inventory?')) return;
    try {
      if (type === 'sim') await deleteSIMCard(id);
      if (type === 'system') await deleteSystem(id);
      if (type === 'keyboard') await deleteKeyboard(id);
      if (type === 'mouse') await deleteMouse(id);
      if (type === 'headphone') await deleteHeadphone(id);
      await loadAll();
    } catch {
      alert('Failed to delete item.');
    }
  };

  const employeeOptions = employees.map((emp) => ({
    value: emp.employeeId,
    label: `${emp.firstName || ''} ${emp.lastName || ''} (${emp.employeeId})`.trim(),
  }));

  const buOptions = Array.from(new Set(simCards.map((s) => s.bu).filter(Boolean))).map((b) => ({ value: b, label: b }));
  const brandOptions = Array.from(new Set(systems.map((s) => s.brand).filter(Boolean))).map((b) => ({ value: b, label: b }));
  const locationOptions = Array.from(new Set(headphones.map((h) => h.location).filter(Boolean))).map((l) => ({ value: l, label: l }));

  // ── Filtered data ───────────────────────────────────────────
  const filteredSims = simCards.filter((s) =>
    (simFilters.bu === 'ALL' || s.bu === simFilters.bu) &&
    (simFilters.operator === 'ALL' || s.operator === simFilters.operator) &&
    (!simFilters.search.trim() || (s.sim_number || '').toLowerCase().includes(simFilters.search.trim().toLowerCase()))
  );
  const filteredSystems = systems.filter((s) =>
    (systemFilters.system_type === 'ALL' || s.system_type === systemFilters.system_type) &&
    (systemFilters.brand === 'ALL' || s.brand === systemFilters.brand) &&
    (!systemFilters.search.trim() || (s.rm_code || '').toLowerCase().includes(systemFilters.search.trim().toLowerCase()))
  );
  const filteredHeadphones = headphones.filter((h) => hpLocationFilter === 'ALL' || h.location === hpLocationFilter);

  const resetSimFilters = () => setSimFilters({ bu: 'ALL', operator: 'ALL', search: '' });
  const resetSystemFilters = () => setSystemFilters({ system_type: 'ALL', brand: 'ALL', search: '' });
  const resetHpFilter = () => setHpLocationFilter('ALL');

  const addModalTitle = editingHeadphoneId
    ? 'Edit Headphone'
    : {
        sim: 'Add New Number',
        systems: 'Add New System',
        keyboards: 'Add New Keyboard',
        mice: 'Add New Mouse',
        headphones: 'Add New Headphone',
      }[activeTab];

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-violet-50 via-purple-50 to-violet-100 border border-violet-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-violet-600 shrink-0">
              <Package size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Inventory</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                SIM Cards, Systems, Keyboards, Mice and Headphones — unassigned items show as In Store
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/admin-central')}>Back</Button>
            <Button variant="secondary" icon={RefreshCw} onClick={loadAll}>Refresh</Button>
            {canManage && <Button icon={Plus} onClick={openAddModal}>{addModalTitle}</Button>}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 bg-white rounded-xl border border-gray-200 p-2">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeTab === key ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* ── SIM CARDS TRACKER ─────────────────────────────── */}
        {activeTab === 'sim' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter by BU:</span>
                <select value={simFilters.bu} onChange={(e) => setSimFilters({ ...simFilters, bu: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700">
                  <option value="ALL">All BUs</option>
                  {buOptions.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter by SIM Operator:</span>
                <select value={simFilters.operator} onChange={(e) => setSimFilters({ ...simFilters, operator: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700">
                  <option value="ALL">All Operators</option>
                  <option value="Airtel">Airtel</option>
                  <option value="Jio">Jio</option>
                  <option value="VI">VI</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <button type="button" onClick={resetSimFilters} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-slate-600 hover:bg-gray-50">
                <RefreshCw size={13} /> Reset
              </button>
              <input
                type="text"
                value={simFilters.search}
                onChange={(e) => setSimFilters({ ...simFilters, search: e.target.value })}
                placeholder="Search by Mobile Number..."
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700 min-w-[200px]"
              />
              <span className="text-xs text-slate-500 font-medium ml-auto">{filteredSims.length} SIM card{filteredSims.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Sr.</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">SIM Operator</th>
                    <th className="py-3 px-4">Current User</th>
                    <th className="py-3 px-4">BU</th>
                    <th className="py-3 px-4">Previous User 1</th>
                    <th className="py-3 px-4">Previous User 2</th>
                    <th className="py-3 px-4">Previous User 3</th>
                    <th className="py-3 px-4">Monthly Charges</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {loading ? (
                    <tr><td colSpan={10} className="py-8 text-center text-gray-500">Loading...</td></tr>
                  ) : filteredSims.length === 0 ? (
                    <tr><td colSpan={10} className="py-8 text-center text-gray-500">No SIM cards found.</td></tr>
                  ) : filteredSims.map((s, i) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{s.sim_number}</td>
                      <td className="py-3 px-4 text-slate-600">{s.operator}</td>
                      <td className="py-3 px-4"><StatusPill value={s.current_user} /></td>
                      <td className="py-3 px-4 text-slate-600">{s.bu || '—'}</td>
                      <td className="py-3 px-4 text-slate-500">{s.previous_user_1 || '—'}</td>
                      <td className="py-3 px-4 text-slate-500">{s.previous_user_2 || '—'}</td>
                      <td className="py-3 px-4 text-slate-500">{s.previous_user_3 || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{s.monthly_charges != null ? `₹${s.monthly_charges}` : '—'}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" title="Assign" onClick={() => openAssignModal('sim', s.id)} className="p-1.5 text-slate-500 hover:text-blue-600"><UserPlus size={16} /></button>
                            {s.current_user !== IN_STORE && (
                              <button type="button" title="Return to Store" onClick={() => handleReturn('sim', s.id)} className="p-1.5 text-slate-500 hover:text-amber-600"><Undo2 size={16} /></button>
                            )}
                            <button type="button" title="Delete" onClick={() => handleDelete('sim', s.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── SYSTEMS TRACKER ───────────────────────────────── */}
        {activeTab === 'systems' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter by System Type:</span>
                <select value={systemFilters.system_type} onChange={(e) => setSystemFilters({ ...systemFilters, system_type: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700">
                  <option value="ALL">All Types</option>
                  <option value="PC">PC</option>
                  <option value="Laptop">Laptop</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter by Brand:</span>
                <select value={systemFilters.brand} onChange={(e) => setSystemFilters({ ...systemFilters, brand: e.target.value })} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700">
                  <option value="ALL">All Brands</option>
                  {brandOptions.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
              </div>
              <button type="button" onClick={resetSystemFilters} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-slate-600 hover:bg-gray-50">
                <RefreshCw size={13} /> Reset
              </button>
              <input
                type="text"
                value={systemFilters.search}
                onChange={(e) => setSystemFilters({ ...systemFilters, search: e.target.value })}
                placeholder="Search by RM Code..."
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700 min-w-[200px]"
              />
              <span className="text-xs text-slate-500 font-medium ml-auto">{filteredSystems.length} system{filteredSystems.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Sr.</th>
                    <th className="py-3 px-4">RM Code</th>
                    <th className="py-3 px-4">Brand</th>
                    <th className="py-3 px-4">System Type</th>
                    <th className="py-3 px-4">Current User</th>
                    <th className="py-3 px-4">Previous User</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {loading ? (
                    <tr><td colSpan={7} className="py-8 text-center text-gray-500">Loading...</td></tr>
                  ) : filteredSystems.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-gray-500">No systems found.</td></tr>
                  ) : filteredSystems.map((s, i) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{s.rm_code}</td>
                      <td className="py-3 px-4 text-slate-600">{s.brand || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{s.system_type}</td>
                      <td className="py-3 px-4"><StatusPill value={s.current_user} /></td>
                      <td className="py-3 px-4 text-slate-500">{s.previous_user || '—'}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" title="Assign" onClick={() => openAssignModal('system', s.id)} className="p-1.5 text-slate-500 hover:text-blue-600"><UserPlus size={16} /></button>
                            {s.current_user !== IN_STORE && (
                              <button type="button" title="Return to Store" onClick={() => handleReturn('system', s.id)} className="p-1.5 text-slate-500 hover:text-amber-600"><Undo2 size={16} /></button>
                            )}
                            <button type="button" title="Delete" onClick={() => handleDelete('system', s.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── KEYBOARDS TRACKER ─────────────────────────────── */}
        {activeTab === 'keyboards' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="py-3 px-4">Sr.</th>
                  <th className="py-3 px-4">RM Code</th>
                  <th className="py-3 px-4">Current User</th>
                  <th className="py-3 px-4">Previous User</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {loading ? (
                  <tr><td colSpan={5} className="py-8 text-center text-gray-500">Loading...</td></tr>
                ) : keyboards.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-gray-500">No keyboards found.</td></tr>
                ) : keyboards.map((k, i) => (
                  <tr key={k.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{k.rm_code}</td>
                    <td className="py-3 px-4"><StatusPill value={k.current_user} /></td>
                    <td className="py-3 px-4 text-slate-500">{k.previous_user || '—'}</td>
                    {canManage && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" title="Assign" onClick={() => openAssignModal('keyboard', k.id)} className="p-1.5 text-slate-500 hover:text-blue-600"><UserPlus size={16} /></button>
                          {k.current_user !== IN_STORE && (
                            <button type="button" title="Return to Store" onClick={() => handleReturn('keyboard', k.id)} className="p-1.5 text-slate-500 hover:text-amber-600"><Undo2 size={16} /></button>
                          )}
                          <button type="button" title="Delete" onClick={() => handleDelete('keyboard', k.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── MICE TRACKER ──────────────────────────────────── */}
        {activeTab === 'mice' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="py-3 px-4">Sr.</th>
                  <th className="py-3 px-4">RM Code</th>
                  <th className="py-3 px-4">Current User</th>
                  <th className="py-3 px-4">Previous User</th>
                  {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {loading ? (
                  <tr><td colSpan={5} className="py-8 text-center text-gray-500">Loading...</td></tr>
                ) : mice.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-gray-500">No mice found.</td></tr>
                ) : mice.map((m, i) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{m.rm_code}</td>
                    <td className="py-3 px-4"><StatusPill value={m.current_user} /></td>
                    <td className="py-3 px-4 text-slate-500">{m.previous_user || '—'}</td>
                    {canManage && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button type="button" title="Assign" onClick={() => openAssignModal('mouse', m.id)} className="p-1.5 text-slate-500 hover:text-blue-600"><UserPlus size={16} /></button>
                          {m.current_user !== IN_STORE && (
                            <button type="button" title="Return to Store" onClick={() => handleReturn('mouse', m.id)} className="p-1.5 text-slate-500 hover:text-amber-600"><Undo2 size={16} /></button>
                          )}
                          <button type="button" title="Delete" onClick={() => handleDelete('mouse', m.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── HEADPHONES TRACKER ────────────────────────────── */}
        {activeTab === 'headphones' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 bg-white rounded-xl border border-gray-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Filter by Location:</span>
                <select value={hpLocationFilter} onChange={(e) => setHpLocationFilter(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-slate-700">
                  <option value="ALL">All Locations</option>
                  {locationOptions.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </select>
              </div>
              <button type="button" onClick={resetHpFilter} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-slate-600 hover:bg-gray-50">
                <RefreshCw size={13} /> Reset
              </button>
              <span className="text-xs text-slate-500 font-medium ml-auto">{filteredHeadphones.length} headphone{filteredHeadphones.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Sr.</th>
                    <th className="py-3 px-4">RM Code</th>
                    <th className="py-3 px-4">Brand</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Invoice Date</th>
                    {canManage && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {loading ? (
                    <tr><td colSpan={6} className="py-8 text-center text-gray-500">Loading...</td></tr>
                  ) : filteredHeadphones.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-gray-500">No headphones found.</td></tr>
                  ) : filteredHeadphones.map((h, i) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500">{i + 1}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">{h.rm_code}</td>
                      <td className="py-3 px-4 text-slate-600">{h.brand || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{h.location || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{h.invoice_date || '—'}</td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" title="Edit" onClick={() => openEditHeadphone(h)} className="p-1.5 text-slate-500 hover:text-blue-600"><Pencil size={16} /></button>
                            <button type="button" title="Delete" onClick={() => handleDelete('headphone', h.id)} className="p-1.5 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">{addModalTitle}</h3>
              <button type="button" onClick={() => setIsAddOpen(false)} className="text-gray-500 hover:text-gray-700"><X size={18} /></button>
            </div>
            <form onSubmit={handleAddSave} className="p-5 space-y-4">
              {activeTab === 'sim' && (
                <>
                  <Input label="SIM Card Number" required value={addForm.sim_number || ''} onChange={(e) => setAddForm({ ...addForm, sim_number: e.target.value })} placeholder="e.g. 9876543210" />
                  <Select label="SIM Card Operator" required value={addForm.operator || 'Airtel'} onChange={(e) => setAddForm({ ...addForm, operator: e.target.value })} options={[{ value: 'Airtel', label: 'Airtel' }, { value: 'Jio', label: 'Jio' }, { value: 'VI', label: 'VI' }, { value: 'Other', label: 'Other' }]} />
                  <Input label="Monthly Charges (₹)" type="number" step="0.01" min="0" value={addForm.monthly_charges ?? ''} onChange={(e) => setAddForm({ ...addForm, monthly_charges: e.target.value })} placeholder="Entered manually" />
                </>
              )}
              {activeTab === 'systems' && (
                <>
                  <Input label="RM Code" required value={addForm.rm_code || ''} onChange={(e) => setAddForm({ ...addForm, rm_code: e.target.value })} placeholder="e.g. SYS001" />
                  <Select label="System Type" required value={addForm.system_type || 'PC'} onChange={(e) => setAddForm({ ...addForm, system_type: e.target.value })} options={[{ value: 'PC', label: 'PC' }, { value: 'Laptop', label: 'Laptop' }]} />
                  <Input label="Brand" value={addForm.brand || ''} onChange={(e) => setAddForm({ ...addForm, brand: e.target.value })} placeholder="e.g. Dell, HP, Lenovo" />
                </>
              )}
              {(activeTab === 'keyboards' || activeTab === 'mice') && (
                <Input label="RM Code" required value={addForm.rm_code || ''} onChange={(e) => setAddForm({ ...addForm, rm_code: e.target.value })} placeholder={`e.g. ${activeTab === 'keyboards' ? 'KB001' : 'MS001'}`} />
              )}
              {activeTab === 'headphones' && (
                <>
                  <Input label="RM Code" required value={addForm.rm_code || ''} onChange={(e) => setAddForm({ ...addForm, rm_code: e.target.value })} placeholder="e.g. HP001" />
                  <Input label="Brand" value={addForm.brand || ''} onChange={(e) => setAddForm({ ...addForm, brand: e.target.value })} placeholder="e.g. Boat, JBL" />
                  <Input label="Location" value={addForm.location || ''} onChange={(e) => setAddForm({ ...addForm, location: e.target.value })} placeholder="e.g. Hyderabad Office" />
                  <Input label="Invoice Date" type="date" value={addForm.invoice_date || ''} onChange={(e) => setAddForm({ ...addForm, invoice_date: e.target.value })} />
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-bold text-slate-900">Assign to Employee</h3>
              <button type="button" onClick={() => setAssignTarget(null)} className="text-gray-500 hover:text-gray-700"><X size={18} /></button>
            </div>
            <form onSubmit={handleAssign} className="p-5 space-y-4">
              <Select
                label="Employee"
                required
                value={assignEmployeeId}
                onChange={(e) => setAssignEmployeeId(e.target.value)}
                placeholder="Select employee"
                options={employeeOptions}
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setAssignTarget(null)}>Cancel</Button>
                <Button type="submit" disabled={!assignEmployeeId}>Assign</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default InventoryPage;
