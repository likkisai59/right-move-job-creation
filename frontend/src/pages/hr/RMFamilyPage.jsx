import React, { useState, useEffect, useMemo } from 'react';
import { Users, ArrowLeft, Building } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchEmployees } from '../../api/employeesApi';
import { getSecureMediaUrl } from '../../utils/mediaUtils';

const EmployeeCard = ({ emp }) => {
  const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
  const initials = `${(emp.firstName || 'R')[0]}${(emp.lastName || 'M')[0]}`.toUpperCase();
  const officeContact = emp.contactNumberOffice
    ? `${emp.countrycodeOfficeContact ? `${emp.countrycodeOfficeContact} ` : ''}${emp.contactNumberOffice}`
    : null;
  const emailId = emp.email || emp.personalEmail || null;

  return (
    <div className="w-60 bg-white rounded-xl border border-gray-200 p-3.5 flex items-start gap-3 hover:border-emerald-300 hover:shadow-md transition-all text-left shrink-0">
      <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0 overflow-hidden mt-0.5">
        {emp.photoUrl ? (
          <img src={getSecureMediaUrl(emp.photoUrl)} alt={fullName} className="w-full h-full object-cover" />
        ) : (
          initials
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 truncate">{fullName || '—'}</p>
        <p className="text-xs text-slate-500 truncate">{emp.designation || '—'}</p>
        {officeContact && <p className="text-[11px] text-slate-600 truncate mt-0.5">{officeContact}</p>}
        {emailId && <p className="text-[11px] text-slate-500 truncate">{emailId}</p>}
        {emp.assignedBusinessUnit && (
          <p className="text-[11px] text-emerald-600 font-medium truncate flex items-center gap-1 mt-1">
            <Building size={10} className="shrink-0" />
            <span className="truncate">{emp.assignedBusinessUnit}</span>
          </p>
        )}
      </div>
    </div>
  );
};

const OrgNode = ({ node }) => {
  const hasChildren = node.children && node.children.length > 0;

  return (
    <div className="flex flex-col items-center">
      <EmployeeCard emp={node} />

      {hasChildren && (
        <>
          {/* Vertical line down from parent */}
          <div className="w-0.5 h-6 bg-emerald-200" />
          {/* Children row */}
          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              const isOnly = node.children.length === 1;

              return (
                <div key={child.id} className="flex flex-col items-center relative px-3">
                  {/* Horizontal connector bar */}
                  {!isOnly && (
                    <div
                      className={`absolute top-0 h-0.5 bg-emerald-200 ${
                        isFirst ? 'left-1/2 right-0' : isLast ? 'left-0 right-1/2' : 'left-0 right-0'
                      }`}
                    />
                  )}
                  {/* Vertical line down to child */}
                  <div className="w-0.5 h-6 bg-emerald-200" />
                  <OrgNode node={child} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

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

  const roots = useMemo(() => {
    if (!employees.length) return [];

    const nodesById = new Map();
    const lookup = new Map();

    employees.forEach((emp) => {
      const node = { ...emp, children: [] };
      nodesById.set(emp.id, node);
      const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim().toLowerCase();
      if (fullName) lookup.set(fullName, node);
      if (emp.employeeId) lookup.set(String(emp.employeeId).trim().toLowerCase(), node);
      lookup.set(String(emp.id), node);
    });

    const rootNodes = [];
    nodesById.forEach((node) => {
      const ref = String(node.reportingTo || node.reporting_to || '').trim().toLowerCase();
      const parent = ref ? lookup.get(ref) : null;
      if (parent && parent.id !== node.id) {
        parent.children.push(node);
      } else {
        rootNodes.push(node);
      }
    });

    // Sort roots so Director / Super Admin appear first
    rootNodes.sort((a, b) => {
      const aTop = a.systemRole === 'super_admin' || (a.designation || '').toLowerCase().includes('director') ? 0 : 1;
      const bTop = b.systemRole === 'super_admin' || (b.designation || '').toLowerCase().includes('director') ? 0 : 1;
      return aTop - bTop;
    });

    return rootNodes;
  }, [employees]);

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
        ) : roots.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 py-8 text-center text-gray-500">No active employees found.</div>
        ) : (
          <div className="bg-white/60 rounded-2xl border border-gray-200 p-6 overflow-x-auto">
            <div className="inline-flex flex-col items-center min-w-full gap-10">
              {roots.map((root) => (
                <OrgNode key={root.id} node={root} />
              ))}
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default RMFamilyPage;
