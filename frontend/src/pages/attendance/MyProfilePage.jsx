import React, { useState, useEffect, useRef } from 'react';
import { UserCircle, FileText, ShieldCheck, Briefcase, Pencil } from 'lucide-react';
import { getCurrentEmployee, getCurrentUser } from '../../api/authApi';
import { fetchEmployeeById, uploadEmployeeFile } from '../../api/employeesApi';
import api from '../../api/axios';
import { getSecureMediaUrl } from '../../utils/mediaUtils';
import { CODE_OF_CONDUCT_POLICIES } from '../../components/employees/HROnboardingChecklist';

const Field = ({ label, value }) => (
  <div className="bg-gray-50 px-4 py-3 rounded-xl border border-gray-100">
    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">{label}</p>
    <p className="text-gray-700 font-medium text-sm break-words">{value || 'N/A'}</p>
  </div>
);

const SectionTitle = ({ icon: Icon, title }) => (
  <div className="flex items-center gap-2 mb-3">
    <Icon size={16} className="text-blue-600" />
    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{title}</h3>
  </div>
);

const MyProfilePage = () => {
  const employee = getCurrentEmployee() || {};
  const user = getCurrentUser() || {};
  const [details, setDetails] = useState(null);
  const [photoUrl, setPhotoUrl] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingCoc, setSubmittingCoc] = useState(false);
  const photoInputRef = useRef(null);

  useEffect(() => {
    // Resolve the employee record id: employee login stores id; admin login stores id too
    const empId = employee.id || user.id;
    if (empId) {
      fetchEmployeeById(empId)
        .then((res) => {
          setDetails(res?.data || null);
          setPhotoUrl(res?.data?.photoUrl || employee.photo_url || null);
        })
        .catch(() => {});
    }
  }, [employee.id, user.id]);

  // Doc 1: account holder may edit their own profile picture
  const handlePhotoSelect = async (file) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploadRes = await uploadEmployeeFile(file);
      const url = uploadRes?.data?.url;
      if (!url) throw new Error('Upload failed');
      const empId = employee.id || user.id;
      await api.put(`/employees/${empId}/photo`, { photo_url: url });
      setPhotoUrl(url);
      // Refresh localStorage so the header/sidebar pick up the new photo
      const stored = localStorage.getItem('employee_data');
      if (stored) {
        try {
          const empData = JSON.parse(stored);
          empData.photo_url = url;
          localStorage.setItem('employee_data', JSON.stringify(empData));
        } catch { /* ignore parse errors */ }
      }
      const storedUser = localStorage.getItem('user');
      if (storedUser) {
        try {
          const userData = JSON.parse(storedUser);
          userData.photo_url = url;
          localStorage.setItem('user', JSON.stringify(userData));
        } catch { /* ignore parse errors */ }
      }
    } catch (err) {
      console.error('Failed to update profile picture:', err);
      alert('Failed to update profile picture. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const declaration = (() => {
    try {
      return details?.onboardingChecklist ? JSON.parse(details.onboardingChecklist) : null;
    } catch {
      return null;
    }
  })();

  const coc = (() => {
    try {
      return details?.codeOfConductForm ? JSON.parse(details.codeOfConductForm) : null;
    } catch {
      return null;
    }
  })();

  const documents = [
    { label: 'Aadhar Card', url: details?.aadharUrl },
    { label: 'PAN Card', url: details?.panUrl },
    { label: '10th Marksheet', url: details?.marksheet10thUrl },
    { label: '12th Marksheet', url: details?.marksheet12thUrl },
    { label: 'Graduation Marksheet', url: details?.marksheetGraduationUrl },
    { label: 'Address Proof (Present)', url: details?.presentAddressProofUrl },
    { label: 'Address Proof (Permanent)', url: details?.permanentAddressProofUrl },
    { label: 'Resume', url: details?.resumeUrl },
    { label: 'Salary Slips', url: details?.salarySlipsUrl },
    { label: 'Offer Letter', url: details?.offerLetterUrl },
    { label: 'Experience Letter', url: details?.experienceLetterUrl },
    { label: 'Passbook / Cheque', url: details?.passbookOrChequeUrl },
  ].filter((d) => d.url);

  return (
    <div className="space-y-6">
      {/* Read-only notice */}
      <div className="rounded-xl bg-blue-50 border border-blue-100 px-4 py-3 flex items-center gap-2">
        <ShieldCheck size={16} className="text-blue-600 shrink-0" />
        <p className="text-xs font-semibold text-blue-700">
          My Profile is read-only. To update any detail, please raise a ticket or contact HR. (You can edit your profile picture.)
        </p>
      </div>

      {/* Personal Details */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-5 mb-6">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 border-4 border-gray-50 overflow-hidden">
              {photoUrl ? (
                <img src={getSecureMediaUrl(photoUrl)} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <UserCircle size={48} />
              )}
            </div>
            {/* Editable profile picture (doc 1) */}
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              title={uploadingPhoto ? 'Uploading...' : 'Edit profile picture'}
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              <Pencil size={13} />
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
            />
          </div>
          <div className="text-center md:text-left">
            <h2 className="text-xl font-bold text-gray-800">
              {details ? `${details.firstName || ''} ${details.lastName || ''}`.trim() : employee.name}
            </h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 justify-center md:justify-start">
              <span className="text-sm text-gray-500 font-medium">ID: {details?.employeeId || employee.employee_id}</span>
              <span className="text-sm text-gray-500 font-medium">Designation: {details?.designation || employee.designation}</span>
              <span className={`text-sm font-medium ${details?.status === 'Active' ? 'text-emerald-600' : 'text-rose-600'}`}>
                {details?.status || ''}
              </span>
            </div>
          </div>
        </div>

        <SectionTitle icon={UserCircle} title="Personal Details" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          <Field label="Date of Birth" value={details?.dateOfBirth} />
          <Field label="Gender" value={details?.gender} />
          <Field label="Blood Group" value={details?.bloodGroup} />
          <Field label="Personal Mobile" value={details?.personalMobile || details?.contactNumber} />
          <Field label="Personal Email" value={details?.personalEmail || details?.email} />
          <Field label="Emergency Contact" value={details?.emergencyContactNumber} />
          <Field label="Permanent Address" value={details?.permanentAddress} />
          <Field label="Current Address" value={details?.currentAddress} />
          <Field label="Aadhar Number" value={details?.aadharNumber} />
          <Field label="PAN Number" value={details?.panNumber} />
          <Field label="Medical Condition" value={details?.medicalCondition} />
        </div>

        <SectionTitle icon={Briefcase} title="Professional Details" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          <Field label="Date of Joining" value={details?.dateOfJoining} />
          <Field label="Business Unit" value={details?.assignedBusinessUnit} />
          <Field label="Work Mode" value={details?.workMode} />
          <Field label="Work Location" value={details?.workLocation} />
          <Field label="Employment Type" value={details?.employmentType} />
          <Field label="Reporting To" value={details?.reportingTo} />
          <Field label="Reporting Designation" value={details?.reportingDesignation} />
          <Field label="Previous Company" value={details?.lastCompanyName} />
          <Field label="Previous Experience (DOJ – LWD)" value={details?.isPreviousEmploymentApplicable ? `${details?.prevDoj || '—'} to ${details?.prevLwd || '—'}` : 'Not applicable'} />
        </div>
      </div>

      {/* My Declaration & Documents */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <SectionTitle icon={FileText} title="My Declaration & Documents" />

        {/* Code of Conduct */}
        <div className="mb-5">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Code of Conduct</h4>
          <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 space-y-3">
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {CODE_OF_CONDUCT_POLICIES.map((policy, idx) => (
                <div key={policy.title} className="bg-white rounded-lg px-3 py-2.5 border border-gray-100">
                  <p className="text-xs font-bold text-slate-800">
                    {idx + 1}. {policy.title}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{policy.description}</p>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={Boolean(coc?.acknowledged) || submittingCoc}
                  checked={Boolean(coc?.acknowledged)}
                  onChange={async (e) => {
                    if (!e.target.checked || coc?.acknowledged) return;
                    setSubmittingCoc(true);
                    try {
                      const empName = `${details?.firstName || details?.first_name || employee.first_name || ''} ${details?.lastName || details?.last_name || employee.last_name || ''}`.trim();
                      const res = await api.post('/employees/me/code-of-conduct', {
                        acknowledged: true,
                        employee_signature: empName,
                      });
                      const updatedCoc = res.data?.data?.code_of_conduct_form || JSON.stringify({ acknowledged: true, employee_signature: empName });
                      setDetails((prev) => ({ ...(prev || {}), codeOfConductForm: updatedCoc, code_of_conduct_form: updatedCoc }));
                      alert('Code of Conduct acknowledged and HR has been notified.');
                    } catch (err) {
                      console.error('Failed to submit Code of Conduct:', err);
                      alert('Failed to submit Code of Conduct. Please try again.');
                    } finally {
                      setSubmittingCoc(false);
                    }
                  }}
                  className="rounded border-gray-300 text-blue-600"
                />
                <span>
                  {coc?.acknowledged
                    ? `Acknowledged${coc.signed_date ? ` on ${coc.signed_date}` : ''}`
                    : submittingCoc
                      ? 'Submitting...'
                      : 'I have read and acknowledge the Company Code of Conduct'}
                </span>
              </label>

              {coc?.acknowledged && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                  Accepted
                </span>
              )}
            </div>
          </div>
        </div>

        {/* My Declaration (onboarding checklist) */}
        {declaration && (
          <div className="mb-5">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">My Declaration</h4>
            <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 text-sm text-gray-600">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {Object.entries(declaration).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-gray-100">
                    <span className="capitalize text-slate-600">{k.replace(/_/g, ' ')}</span>
                    <span className="font-semibold text-slate-800">{typeof v === 'boolean' ? (v ? 'Done' : 'Pending') : String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Uploaded documents */}
        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Uploaded Documents</h4>
        {documents.length === 0 ? (
          <p className="text-sm text-gray-500 italic">No documents uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {documents.map((doc) => (
              <a
                key={doc.label}
                href={getSecureMediaUrl(doc.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 bg-gray-50 hover:bg-blue-50 border border-gray-100 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-blue-700 transition-colors"
              >
                <FileText size={14} className="text-slate-400 shrink-0" />
                {doc.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyProfilePage;
