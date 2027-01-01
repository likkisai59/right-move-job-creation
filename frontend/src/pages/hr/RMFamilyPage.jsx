import React, { useState, useEffect } from 'react';
import { Users, ArrowLeft, Building } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchEmployees } from '../../api/employeesApi';

const RMFamilyPage = () => {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEmployees({ status: 'Active' })
      .then((res) => setEmployees(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Organisation hierarchy — group employees by Business Unit, leaders first
  const grouped = employees.reduce((acc, emp) => {
    const bu = emp.assignedBusinessUnit || 'Unassigned';
    if (!acc[bu]) acc[bu] = [];
    acc[bu].push(emp);
    return acc;
  }, {});

  const leaderRoles = ['Director', 'Sr.Manager', 'Manager', 'Asst Manager', 'Team Lead', 'ATL'];

  const sortTeam = (team) =>
    [...team].sort((a, b) => {
      const aLead = leaderRoles.some((r) => (a.designation || '').toLowerCase().includes(r.toLowerCase())) ? 0 : 1;
      const bLead = leaderRoles.some((r) => (b.designation || '').toLowerCase().includes(r.toLowerCase())) ? 0 : 1;
      if (aLead !== bLead) return aLead - bLead;
      return (a.designation || '').localeCompare(b.designation || '');
    });

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 border border-emerald-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-emerald-600 shrink-0">
              <Users size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">RM Family</h1>
              <p className="text-sm text-slate-600 mt-0.5">The RIGHT MOVE organisation hierarchy — one family, one goal</p>
            </div>
          </div>
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/home')}>Back</Button>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">Loading RM Family...</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">No active employees found.</div>
        ) : (
          Object.entries(grouped).map(([bu, team]) => (
            <div key={bu} className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <Building size={14} className="text-slate-400" />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{bu}</span>
                <span className="text-[10px] font-bold bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">{team.length}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortTeam(team).map((emp) => (
                  <div key={emp.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3 hover:border-emerald-300 hover:shadow-sm transition-all">
                    <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0 overflow-hidden">
                      {emp.photoUrl ? (
                        <img src={emp.photoUrl} alt={`${emp.firstName} ${emp.lastName}`} className="w-full h-full object-cover" />
                      ) : (
                        `${(emp.firstName || 'R')[0]}${(emp.lastName || 'M')[0]}`.toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800 truncate">{`${emp.firstName || ''} ${emp.lastName || ''}`.trim()}</p>
                      <p className="text-xs text-slate-500 truncate">{emp.designation || '—'} • {emp.employeeId}</p>
                      {(() => {
                        const badges = [
                          emp.simCardNumber && emp.simCardNumber !== 'NA' ? `SIM: ${emp.simCardNumber}` : null,
                          emp.laptopNumber && emp.laptopNumber !== 'NA' ? `Sys: ${emp.laptopNumber}` : null,
                          emp.keyboardNumber && emp.keyboardNumber !== 'NA' ? `KB: ${emp.keyboardNumber}` : null,
                          emp.mouseNumber && emp.mouseNumber !== 'NA' ? `Mouse: ${emp.mouseNumber}` : null,
                        ].filter(Boolean);
                        if (badges.length === 0) return null;
                        return (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {badges.map((b) => (
                              <span key={b} className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 text-[10px] font-medium">
                                {b}
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </PageContainer>
  );
};

export default RMFamilyPage;
