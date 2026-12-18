import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, AlertTriangle, Filter, X } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import OrganizationTable from '../../components/organizations/OrganizationTable';
import { fetchOrganizations, deleteOrganization } from '../../api/organizationsApi';
import { checkPermission } from '../../api/authApi';

const OrganizationListPage = () => {
  const navigate = useNavigate();
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', startDate: '', endDate: '', sortField: '', sortOrder: 'desc' });

  const SORT_OPTIONS = [
    { label: 'Organization Name (A-Z)', value: 'organization_name:asc' },
    { label: 'Organization Name (Z-A)', value: 'organization_name:desc' },
    { label: 'Organization ID Ascending', value: 'organization_id:asc' },
    { label: 'Organization ID Descending', value: 'organization_id:desc' },
    { label: 'Created Date (Newest)', value: 'created_at:desc' },
    { label: 'Created Date (Oldest)', value: 'created_at:asc' },
  ];

  const loadOrganizations = async (search = '', start = '', end = '') => {
    setLoading(true);
    try {
      const response = await fetchOrganizations({
        search: search.trim(),
        start_date: start,
        end_date: end,
        sortField: filters.sortField,
        sortOrder: filters.sortOrder
      });
      setOrganizations(response.data || []);
    } catch (error) {
      console.error('Failed to fetch organizations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name || 'this organization'}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setLoading(true);
      await deleteOrganization(id);
      await loadOrganizations(filters.search, filters.startDate, filters.endDate);
    } catch (error) {
      console.error('Failed to delete organization:', error);
      alert('Error deleting organization. Please try again.');
      setLoading(false);
    }
  };

  const handleCreate = () => {
    navigate('/organizations/create');
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      loadOrganizations(filters.search, filters.startDate, filters.endDate);
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [filters]);

  const expiringOrgs = organizations.filter(org => {
    if (!org.contract_end_date) return false;
    if (org.status !== 'active') return false;
    const endDate = new Date(org.contract_end_date);
    const today = new Date();
    const diffTime = endDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30;
  });

  // Pop-up notification: organisations whose contracts are about to end (doc 3.2)
  const [showExpiryPopup, setShowExpiryPopup] = useState(false);
  useEffect(() => {
    if (!loading && expiringOrgs.length > 0) {
      setShowExpiryPopup(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  return (
    <PageContainer
      title="Organizations"
      subtitle={`${organizations.length} organization${organizations.length !== 1 ? 's' : ''} registered`}
      actions={
        <div className="flex items-center gap-3">
          {checkPermission('add_organization') && (
            <Button icon={Plus} onClick={() => navigate('/organizations/create')}>
              Add Organization
            </Button>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6 animate-fade-in mt-6">
        {/* Contract-expiry information at the top of the view (doc 3.2) */}
        {expiringOrgs.length > 0 && (
          <div className="bg-white border border-indigo-100 rounded-2xl p-5 flex items-start gap-4 shadow-sm relative overflow-hidden group">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500"></div>
            <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 flex-shrink-0">
              <AlertTriangle size={24} />
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <h4 className="text-base font-bold text-slate-900">Contract Renewal Notice</h4>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    The following active organizations have contracts that are already expired or reaching their termination date within the next <span className="font-bold text-indigo-600">30 days</span>.
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {expiringOrgs.map(org => (
                  <span key={org.id} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {org.organization_name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Table Component */}
        <OrganizationTable
          filters={filters}
          onFilterChange={setFilters}
          organizations={organizations}
          loading={loading}
          onCreate={handleCreate}
          onDelete={handleDelete}
        />
      </div>

      {/* Contract expiry pop-up — expiring contracts receive visibility first */}
      <Modal
        isOpen={showExpiryPopup}
        onClose={() => setShowExpiryPopup(false)}
        title="Contracts About to End"
        size="md"
      >
        <div className="space-y-3">
          <div className="flex items-start gap-3 bg-indigo-50 border border-indigo-100 rounded-xl p-3">
            <AlertTriangle size={18} className="text-indigo-600 shrink-0 mt-0.5" />
            <p className="text-sm text-slate-600">
              The following organisation contracts have expired or end within the next 30 days. Please review and initiate renewals.
            </p>
          </div>
          <ul className="divide-y divide-gray-100">
            {expiringOrgs.map(org => (
              <li key={org.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-sm font-bold text-slate-800">{org.organization_name}</p>
                  <p className="text-xs text-slate-500">Contract ends: {org.contract_end_date}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setShowExpiryPopup(false); navigate(`/organizations/edit/${org.id}`); }}
                  className="text-xs font-bold text-blue-600 hover:text-blue-800"
                >
                  Review
                </button>
              </li>
            ))}
          </ul>
          <div className="flex justify-end pt-2">
            <Button variant="secondary" onClick={() => setShowExpiryPopup(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
};

export default OrganizationListPage;
