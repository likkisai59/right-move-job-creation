import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, ClipboardCheck, ClipboardList, Users, Eye, MessageSquareText } from 'lucide-react';
import Table from '../common/Table';
import EmptyState from '../common/EmptyState';
import Button from '../common/Button';
import { formatDate } from '../../utils/formatters';
import { checkPermission } from '../../api/authApi';

const EmployeeTable = ({
  employees = [],
  loading = false,
  onEdit,
  onChecklist,
  onReviews,
  onExitChecklist,
  filters,
  onFilterChange,
  designations = [],
  locations = [],
  managers = [],
  extraColumns = [],
  renderActions = null,
  showPassword = true,
}) => {
  const navigate = useNavigate();

  const userStr = localStorage.getItem('user');
  const user = userStr ? JSON.parse(userStr) : null;
  const isSuperAdmin = user?.system_role === 'super_admin';

  const baseColumns = [
    {
      key: 'employeeId',
      header: 'Employee ID',
      render: (val) => (
        <span className="font-mono text-xs text-blue-700 font-semibold bg-blue-50 px-2 py-1 rounded border border-blue-100">
          {val}
        </span>
      ),
    },
    {
      key: 'firstName',
      header: 'First Name',
      render: (val) => <span className="font-medium text-gray-900">{val || '—'}</span>,
    },
    {
      key: 'lastName',
      header: 'Last Name',
      render: (val) => <span className="font-medium text-gray-900">{val || '—'}</span>,
    },
    {
      key: 'personal_mobile',
      header: 'Personal Contact',
      render: (val, row) => <span className="text-gray-600 text-sm">{val || row.contactNumber || '—'}</span>,
    },
    {
      key: 'contactNumberOffice',
      header: 'Office Contact',
      render: (val, row) => <span className="text-gray-600 text-sm">{val || row.contact_number_office || '—'}</span>,
    },
    {
      key: 'email',
      header: 'Office Email ID',
      render: (val) => <span className="text-gray-600 text-sm">{val || '—'}</span>,
    },
    {
      key: 'reportingTo',
      header: 'Reporting Manager',
      filterKey: 'reportingManager',
      filterType: 'select',
      filterOptions: [{ value: 'ALL', label: 'All' }, ...managers.map((m) => ({ value: m, label: m }))],
      render: (val, row) => <span className="text-gray-700 text-sm">{val || row.reporting_to || '—'}</span>,
    },
    {
      key: 'work_location',
      header: 'Work Location',
      filterKey: 'workLocation',
      filterType: 'select',
      filterOptions: [{ value: 'ALL', label: 'All' }, ...locations.map((l) => ({ value: l, label: l }))],
      render: (val) => <span className="text-gray-600 text-sm">{val || '—'}</span>,
    },
    {
      key: 'dateOfJoining',
      header: 'Date of Joining',
      render: (val) => <span className="text-gray-600 text-sm whitespace-nowrap">{val ? formatDate(val) : '—'}</span>,
    },
    {
      key: 'profileStatusHr',
      header: 'HR Status',
      render: (val, row) => (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
          val === 'Completed' ? 'bg-emerald-50 text-emerald-700' :
          val === 'In Progress' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {val || 'Draft'} ({row?.completionPercentageHr ?? 0}%)
        </span>
      ),
    },
    {
      key: 'profileStatusAdmin',
      header: 'Admin Status',
      render: (val, row) => (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
          val === 'Completed' ? 'bg-emerald-50 text-emerald-700' :
          val === 'In Progress' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {val || 'Draft'} ({row?.completionPercentageAdmin ?? 0}%)
        </span>
      ),
    },
    {
      key: 'onboardingChecklist',
      header: 'Onboarding',
      render: (val) => {
        let pct = 0;
        if (val) {
          try {
            const parsed = typeof val === 'string' ? JSON.parse(val) : val;
            if (Array.isArray(parsed)) {
              const total = parsed.length || 1;
              const done = parsed.filter((i) => i === true || i?.checked || i?.completed).length;
              pct = Math.round((done / total) * 100);
            } else if (parsed && typeof parsed === 'object') {
              const vals = Object.values(parsed);
              const total = Math.max(vals.length, 7);
              const done = vals.filter((v) => v === true || String(v).toLowerCase() === 'yes').length;
              pct = Math.round((done / total) * 100);
            }
          } catch {
            pct = 0;
          }
        }
        const status = pct === 100 ? 'Completed' : pct > 0 ? 'In Progress' : 'Draft';
        const cls =
          status === 'Completed'
            ? 'bg-emerald-50 text-emerald-700'
            : status === 'In Progress'
            ? 'bg-amber-50 text-amber-700'
            : 'bg-gray-100 text-gray-600';
        return (
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${cls}`}>
            {status} ({pct}%)
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      filterKey: 'status',
      filterType: 'select',
      filterOptions: [
        { value: 'ALL', label: 'All' },
        { value: 'Active', label: 'Active' },
        { value: 'Inactive', label: 'Inactive' },
      ],
      render: (val) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
          val === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
        }`}>
          {val || 'Active'}
        </span>
      ),
    },
  ];
  
  const canEditOrDelete = checkPermission('add_employee');
  const actionColumn = {
      key: 'actions',
      header: 'Actions',
      render: (_, row) => renderActions ? renderActions(row) : (
        <div className="flex items-center gap-1">
          {canEditOrDelete ? (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit && onEdit(row.id);
                }}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                title="Edit employee"
              >
                <Pencil size={15} />
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onChecklist && onChecklist(row.id);
                }}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                title="HR Onboarding Checklist"
              >
                <ClipboardCheck size={15} />
              </button>
              {onReviews && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onReviews(row.id);
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                  title="Reviews"
                >
                  <MessageSquareText size={15} />
                </button>
              )}
              {onExitChecklist && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onExitChecklist(row.id);
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                  title={row.status === 'Inactive' ? 'Edit Exit Details' : 'Exit Employee'}
                >
                  <ClipboardList size={15} />
                </button>
              )}
            </>
          ) : (
             <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit && onEdit(row.id);
                }}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                title="View employee"
              >
                <Eye size={15} />
              </button>
          )}
        </div>
      ),
    };

  const columns = [...baseColumns, ...extraColumns];
  
  if (isSuperAdmin && showPassword) {
    columns.push({
      key: 'employeePassword',
      header: 'Employee Password',
      render: (_, row) => {
        const firstChar = (row.firstName || '')[0] || '';
        const lastName = row.lastName || '';
        const digits = (row.employeeId || '').replace(/\D/g, '');
        if (!firstChar || !digits) {
          return <span className="text-gray-400 text-sm">—</span>;
        }
        const derivedPassword = `${firstChar}${lastName}@${digits}`;
        return (
          <span className="font-mono text-xs text-slate-700 bg-slate-50 px-2 py-1 rounded border border-slate-200 select-all cursor-text">
            {derivedPassword}
          </span>
        );
      },
    });
  }

  columns.push(actionColumn);

  return <Table columns={columns} data={employees} loading={loading} filters={filters} onFilterChange={onFilterChange} />;
};

export default EmployeeTable;
