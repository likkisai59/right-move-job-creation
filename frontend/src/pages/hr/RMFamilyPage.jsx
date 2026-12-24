import React, { useState, useEffect } from 'react';
import { Users, ArrowLeft, Building } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchEmployees } from '../../api/employeesApi';
import { getSecureMediaUrl } from '../../utils/mediaUtils';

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

  // Organisation hierarchy levels:
  // 1. Super Admin / Director
  // 2. Senior Managers / HR / Admin Admin
  // 3. Managers / Team Leads
  // 4. Team Members
  const getLevel = (emp) => {
    const role = (emp.systemRole || '').toLowerCase();
    const desig = (emp.designation || '').toLowerCase();

    if (role === 'super_admin' || desig.includes('director') || desig.includes('ceo') || desig.includes('founder')) {
      return 0;
    }
    if (
      desig.includes('sr.manager') ||
      desig.includes('sr manager') ||
      desig.includes('senior manager') ||
      role === 'hr' ||
      role === 'admin_admin'
    ) {
      return 1;
    }
    if (
      desig.includes('manager') ||
      desig.includes('team lead') ||
      desig.includes('atl') ||
      desig.includes('lead') ||
      role === 'leader'
    ) {
      return 2;
    }
    return 3;
  };

  const levels = [
    { title: 'Leadership / Directors', items: [] },
    { title: 'Senior Managers & HR', items: [] },
    { title: 'Managers & Team Leads', items: [] },
    { title: 'Team Members', items: [] },
  ];

  employees.forEach((emp) => {
    levels[getLevel(emp)].items.push(emp);
  });

  const activeLevels = levels.filter((lvl) => lvl.items.length > 0);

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
        ) : activeLevels.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">No active employees found.</div>
        ) : (
          <div className="py-4 space-y-2">
            {activeLevels.map((level, idx) => (
              <React.Fragment key={level.title}>
                {idx > 0 && (
                  <div className="flex justify-center">
                    <div className="w-0.5 h-8 bg-emerald-200"></div>
                  </div>
                )}
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{level.title}</span>
                    <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                      {level.items.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-center gap-4">
                    {level.items.map((emp) => (
                      <div
                        key={emp.id}
                        className="w-64 bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3 hover:border-emerald-300 hover:shadow-sm transition-all"
                      >
                        <div className="w-11 h-11 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0 overflow-hidden">
                          {emp.photoUrl ? (
                            <img src={getSecureMediaUrl(emp.photoUrl)} alt={`${emp.firstName} ${emp.lastName}`} className="w-full h-full object-cover" />
                          ) : (
                            `${(emp.firstName || 'R')[0]}${(emp.lastName || 'M')[0]}`.toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate">{`${emp.firstName || ''} ${emp.lastName || ''}`.trim()}</p>
                          <p className="text-xs text-slate-500 truncate">{emp.designation || '—'}</p>
                          {emp.contactNumberOffice && (
                            <p className="text-[11px] text-slate-600 truncate mt-0.5">
                              {emp.countrycodeOfficeContact ? `${emp.countrycodeOfficeContact} ` : ''}{emp.contactNumberOffice}
                            </p>
                          )}
                          {(emp.email || emp.personalEmail) && (
                            <p className="text-[11px] text-slate-500 truncate">
                              {emp.email || emp.personalEmail}
                            </p>
                          )}
                          {emp.assignedBusinessUnit && (
                            <p className="text-[11px] text-emerald-600 font-medium truncate flex items-center gap-1 mt-0.5">
                              <Building size={10} />
                              {emp.assignedBusinessUnit}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default RMFamilyPage;
