import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import HROnboardingChecklist from '../../components/employees/HROnboardingChecklist';
import { fetchEmployeeById, updateEmployee } from '../../api/employeesApi';
import { getSystemRole } from '../../api/authApi';

const HROnboardingChecklistPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const systemRole = getSystemRole();
  const canEdit = systemRole === 'super_admin' || systemRole === 'hr';

  const [employee, setEmployee] = useState(null);
  const [checklist, setChecklist] = useState('');
  const [cocForm, setCocForm] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetchEmployeeById(id);
        const emp = res.data || res;
        setEmployee(emp);
        setChecklist(emp.onboarding_checklist || '');
        setCocForm(emp.code_of_conduct_form || '');
      } catch (err) {
        console.error('Failed to load employee:', err);
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateEmployee(id, {
        onboarding_checklist: checklist,
        code_of_conduct_form: cocForm,
      });
      alert('HR Onboarding Checklist saved successfully!');
    } catch (err) {
      console.error('Failed to save checklist:', err);
      alert('Failed to save checklist. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageContainer
      title="HR Onboarding Checklist"
      subtitle={
        employee
          ? `${employee.employeeId || employee.employee_id} — ${employee.firstName || employee.first_name || ''} ${employee.lastName || employee.last_name || ''}`
          : 'Loading employee...'
      }
      actions={
        <div className="flex items-center gap-3">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/employees')}>
            Back to Employees
          </Button>
          {canEdit && (
            <Button icon={Save} onClick={handleSave} disabled={saving || loading}>
              {saving ? 'Saving...' : 'Save Checklist'}
            </Button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
          Loading onboarding checklist...
        </div>
      ) : (
        <HROnboardingChecklist
          checklistValue={checklist}
          onChecklistChange={setChecklist}
          cocValue={cocForm}
          onCocChange={setCocForm}
          readOnly={!canEdit}
        />
      )}
    </PageContainer>
  );
};

export default HROnboardingChecklistPage;
