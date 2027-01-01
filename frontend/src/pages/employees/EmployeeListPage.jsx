import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, UserX, Search, Filter, Download, ArrowLeft, Users, UserCheck } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import SortBy from '../../components/common/SortBy';
import EmployeeTable from '../../components/employees/EmployeeTable';
import ExitEmployeeModal from '../../components/employees/ExitEmployeeModal';
import { EMPLOYEE_STATUS_OPTIONS, EMPLOYEE_BLOOD_GROUP_OPTIONS } from '../../utils/constants';
import { fetchEmployees, exportEmployees, updateEmployee } from '../../api/employeesApi';
import HROnboardingChecklist from '../../components/employees/HROnboardingChecklist';
import EmployeeReviewsModal from '../../components/employees/EmployeeReviewsModal';
import { fetchDesignations } from '../../api/designationsApi';
import { checkPermission } from '../../api/authApi';

const EmployeeListPage = () => {
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewsEmp, setReviewsEmp] = useState(null);
  const [checklistEmp, setChecklistEmp] = useState(null);
  const [checklistVal, setChecklistVal] = useState('');
  const [cocVal, setCocVal] = useState('');
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState(false);
  const [exitModalEmpId, setExitModalEmpId] = useState('');
  const [exitModalTab, setExitModalTab] = useState('details');

  const [filters, setFilters] = useState({
    search: '',
    status: 'ALL',
    workLocation: 'ALL',
    reportingManager: 'ALL',
    designation: 'ALL',
    bloodGroup: 'ALL',
    minPackage: '',
    maxPackage: '',
    sortField: '',
    sortOrder: 'desc'
  });
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exitId = params.get('exitChecklist');
    if (exitId) {
      setExitModalEmpId(exitId);
      setExitModalTab('checklists');
      setIsExitModalOpen(true);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 500);
    return () => clearTimeout(timer);
  }, [filters.search]);

  // Load all designations dynamically for the filter dropdown
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exitId = params.get('exitChecklist');
    if (exitId) {
      setExitModalEmpId(exitId);
      setExitModalTab('checklists');
      setIsExitModalOpen(true);
    }
  }, []);

  useEffect(() => {
    const loadDesignationOptions = async () => {
      try {
        const res = await fetchDesignations();
        if (res.success) {
          setDesignations(res.data);
        }
      } catch (err) {
        console.error('Failed to load designations for filters:', err);
      }
    };
    loadDesignationOptions();
  }, []);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.status !== 'ALL') params.status = filters.status;
      if (filters.designation !== 'ALL') params.designation = filters.designation;
      if (filters.bloodGroup !== 'ALL') params.blood_group = filters.bloodGroup;
      if (filters.minPackage) params.min_package = filters.minPackage;
      if (filters.maxPackage) params.max_package = filters.maxPackage;
      if (filters.sortField) params.sortField = filters.sortField;
      if (filters.sortOrder) params.sortOrder = filters.sortOrder;

      const response = await fetchEmployees(params);
      setEmployees(response.data || []);
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exitId = params.get('exitChecklist');
    if (exitId) {
      setExitModalEmpId(exitId);
      setExitModalTab('checklists');
      setIsExitModalOpen(true);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch, filters.status, filters.designation, filters.bloodGroup, filters.minPackage, filters.maxPackage, filters.sortField, filters.sortOrder]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {};
      if (debouncedSearch) params.search = debouncedSearch;
      if (filters.status !== 'ALL') params.status = filters.status;
      if (filters.designation !== 'ALL') params.designation = filters.designation;
      if (filters.bloodGroup !== 'ALL') params.blood_group = filters.bloodGroup;
      if (filters.minPackage) params.min_package = filters.minPackage;
      if (filters.maxPackage) params.max_package = filters.maxPackage;
      if (filters.sortField) params.sortField = filters.sortField;
      if (filters.sortOrder) params.sortOrder = filters.sortOrder;

      await exportEmployees(params);
    } catch (err) {
      console.error('Export failed:', err);
      alert('Failed to export employees.');
    } finally {
      setExporting(false);
    }
  };

  const handleEdit = (id) => {
    navigate(`/employees/edit/${id}`);
  };

  const handleFilterChange = (keyOrObj, value) => {
    if (keyOrObj && typeof keyOrObj === 'object') {
      setFilters(keyOrObj);
    } else {
      setFilters(prev => ({ ...prev, [keyOrObj]: value }));
    }
  };

  const totalCount = employees.length;
  const activeCount = employees.filter(e => e.status === 'Active').length;
  const inactiveCount = employees.filter(e => e.status === 'Inactive').length;

  const uniqueLocations = Array.from(new Set(employees.map(e => e.work_location).filter(Boolean)));
  const uniqueManagers = Array.from(new Set(employees.map(e => e.reportingTo || e.reporting_to).filter(Boolean)));

  const filteredEmployees = employees.filter(emp => {
    if (filters.workLocation !== 'ALL' && (emp.work_location || '') !== filters.workLocation) return false;
    if (filters.reportingManager !== 'ALL' && (emp.reportingTo || emp.reporting_to || '') !== filters.reportingManager) return false;
    return true;
  });

  return (
    <PageContainer
      title="Employees"
      subtitle={`${employees.length} employee${employees.length !== 1 ? 's' : ''} in the system`}
      actions={
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={() => navigate('/hr-central')}
            icon={ArrowLeft}
          >
            Back
          </Button>
          <Button
            variant="secondary"
            onClick={handleExport}
            icon={Download}
            disabled={exporting}
          >
            {exporting ? 'Exporting...' : 'Export Excel'}
          </Button>
          {checkPermission('add_employee') && (
            <>
              <Button
                variant="danger"
                onClick={() => setIsExitModalOpen(true)}
                icon={UserX}
              >
                Exit Employee
              </Button>
              <Button onClick={() => navigate('/employees/create')} icon={UserPlus}>
                Add New Employee
              </Button>
            </>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* Quick Stats */}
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

        <EmployeeTable
          employees={filteredEmployees}
          loading={loading}
          onEdit={handleEdit}
          onChecklist={(id) => {
            const emp = employees.find((e) => e.id === id);
            if (emp) {
              setChecklistEmp(emp);
              setChecklistVal(emp.onboardingChecklist || emp.onboarding_checklist || '');
              setCocVal(emp.codeOfConductForm || emp.code_of_conduct_form || '');
            }
          }}
          onReviews={(id) => {
            const emp = employees.find((e) => e.id === id);
            if (emp) setReviewsEmp(emp);
          }}
          onExitChecklist={(id) => {
            setExitModalEmpId(String(id));
            setExitModalTab('checklists');
            setIsExitModalOpen(true);
          }}
          filters={filters}
          onFilterChange={handleFilterChange}
          designations={designations}
          locations={uniqueLocations}
          managers={uniqueManagers}
        />
      </div>

      <EmployeeReviewsModal
        employee={reviewsEmp}
        onClose={() => setReviewsEmp(null)}
        onSuccess={loadEmployees}
      />

      <ExitEmployeeModal
        isOpen={isExitModalOpen}
        onClose={() => {
          setIsExitModalOpen(false);
          setExitModalEmpId('');
          setExitModalTab('details');
        }}
        employees={employees}
        onSuccess={loadEmployees}
        initialEmployeeId={exitModalEmpId}
        initialTab={exitModalTab}
      />

      {/* HR Onboarding Checklist Modal */}
      {checklistEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  HR Onboarding Checklist — {checklistEmp.firstName} {checklistEmp.lastName}
                </h3>
                <p className="text-xs text-gray-500">{checklistEmp.employeeId}</p>
              </div>
              <button
                type="button"
                onClick={() => setChecklistEmp(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-semibold px-2 py-1"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <HROnboardingChecklist
                checklistValue={checklistVal}
                onChecklistChange={setChecklistVal}
                cocValue={cocVal}
                onCocChange={setCocVal}
              />
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
              <Button variant="secondary" onClick={() => setChecklistEmp(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={savingChecklist}
                onClick={async () => {
                  try {
                    setSavingChecklist(true);
                    await updateEmployee(checklistEmp.id, {
                      onboarding_checklist: checklistVal,
                      code_of_conduct_form: cocVal,
                    });
                    setChecklistEmp(null);
                    await loadEmployees();
                  } catch (err) {
                    console.error('Failed to save onboarding checklist:', err);
                    alert('Failed to save onboarding checklist.');
                  } finally {
                    setSavingChecklist(false);
                  }
                }}
              >
                Save Checklist
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default EmployeeListPage;
