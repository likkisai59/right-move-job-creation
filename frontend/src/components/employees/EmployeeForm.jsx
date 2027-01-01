import React, { useState, useEffect, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { Upload, CheckCircle2, Loader2, AlertCircle, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import Input from '../common/Input';
import Select from '../common/Select';
import SearchableSelect from '../common/SearchableSelect';
import ScrollableSelect from '../common/ScrollableSelect';
import Button from '../common/Button';
import {
  EMPLOYEE_STATUS_OPTIONS,
  EMPLOYEE_EXIT_TYPES,
  EMPLOYEE_GENDER_OPTIONS,
  EMPLOYEE_BLOOD_GROUP_OPTIONS,
  COUNTRY_CODES,
  EMPLOYEE_COMPLIANCE_OPTIONS,
  EMPLOYEE_YES_NO_OPTIONS,

  getPhoneValidationRules
} from '../../utils/constants';
import { fetchDesignations } from '../../api/designationsApi';
import { fetchBusinessUnits } from '../../api/businessUnitsApi';
import { fetchWorkModes } from '../../api/workModesApi';
import { uploadEmployeeFile, fetchEmployees } from '../../api/employeesApi';
import { getCurrentUser, getSystemRole } from '../../api/authApi';
import { validateEmail } from '../../utils/emailValidator';

// ─────────────────────────────────────────────────────────────
// MANDATORY_HR_FIELDS: Single source of truth for HR form validation.
// Used in both register({required}) AND handleHrSubmit trigger().
// Add/remove fields here to update validation everywhere at once.
// ─────────────────────────────────────────────────────────────
const MANDATORY_HR_FIELDS = [
  'firstName', 'lastName', 'gender', 'bloodGroup', 'dateOfBirth', 'email', 'contactNumber', 'emergencyContactNumber', 'medicalCondition', 'aadharNumber', 'aadharUrl', 'panNumber', 'panUrl', 'photoUrl'
];

const SectionTitle = ({ children }) => (
  <div className="mb-5">
    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-100 pb-2.5">
      {children}
    </h3>
  </div>
);

const FormFileUpload = ({ label, required, value, onChange, error, disabled, accept = ".pdf,.jpg,.jpeg,.png" }) => {
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState('');
  const [localError, setLocalError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (value) {
      // Extract filename from URL path if it exists
      const parts = value.split('/');
      const rawName = parts[parts.length - 1];
      // Remove the unique timestamp prefix (e.g. 1779372207_)
      const cleanName = rawName.replace(/^\d+_(.*)$/, '$1');
      setFileName(cleanName);
    } else {
      setFileName('');
    }
  }, [value]);

  const handleFileChange = async (e) => {
    if (disabled) return;
    const file = e.target.files[0];
    if (!file) return;

    const allowedExtensions = accept.split(',').map(ext => ext.trim().replace('.', '').toLowerCase());
    const fileExt = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
      setLocalError(`Invalid format. Only ${allowedExtensions.map(e => e.toUpperCase()).join(', ')} are allowed.`);
      return;
    }

    if (file.size > 500 * 1024) {
      setLocalError('File size must not exceed 500KB.');
      return;
    }

    setUploading(true);
    setLocalError('');
    try {
      const res = await uploadEmployeeFile(file);
      if (res.success && res.data?.url) {
        onChange(res.data.url);
        setFileName(file.name);
      } else {
        setLocalError('Upload failed.');
      }
    } catch (err) {
      console.error(err);
      setLocalError('Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (e) => {
    e.stopPropagation();
    if (disabled) return;
    onChange('');
    setFileName('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label className="text-sm font-medium text-gray-700 flex items-center justify-between gap-1">
        <span>{label} {required && <span className="text-red-500">*</span>}</span>
      </label>

      <div
        onClick={() => !disabled && !uploading && !value && fileInputRef.current?.click()}
        className={`relative flex items-center justify-between p-3 rounded-xl border border-dashed transition-all duration-200 min-h-[64px] ${value
          ? 'border-emerald-300 bg-emerald-50/50'
          : uploading
            ? 'border-blue-300 bg-blue-50/30'
            : disabled
              ? 'border-gray-200 bg-gray-50/50 cursor-not-allowed'
              : 'border-gray-300 bg-gray-50 hover:bg-gray-100/70 cursor-pointer'
          }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleFileChange}
          accept={accept}
          disabled={disabled}
        />

        <div className="flex items-start gap-3 overflow-hidden flex-1 mr-2">
          <div className="mt-0.5">
            {uploading ? (
              <Loader2 size={18} className="text-blue-500 animate-spin flex-shrink-0" />
            ) : value ? (
              <CheckCircle2 size={18} className="text-emerald-500 flex-shrink-0" />
            ) : (
              <Upload size={18} className="text-gray-400 flex-shrink-0" />
            )}
          </div>

          <div className="flex flex-col">
            <span className={`text-sm truncate ${value ? 'text-emerald-700 font-medium' : uploading ? 'text-blue-600 font-medium' : 'text-gray-700 font-medium'}`}>
              {uploading ? 'Uploading document...' : value ? (fileName || 'Document Uploaded ✓') : disabled ? 'No document proof uploaded' : 'Click to upload or drag and drop'}
            </span>
            {!value && !uploading && !disabled && (
              <span className="text-xs text-gray-400 mt-0.5">
                {accept.split(',').map(e => e.trim().replace('.', '').toUpperCase()).join(', ')} (Max: 500KB)
              </span>
            )}
          </div>
        </div>

        {value && !disabled && (
          <button
            type="button"
            onClick={handleRemove}
            className="text-xs font-semibold text-red-500 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded transition-colors"
          >
            Remove
          </button>
        )}
      </div>

      {(error || localError) && (
        <span className="text-xs text-red-500 flex items-center gap-1">
          <AlertCircle size={12} />
          {error || localError}
        </span>
      )}
    </div>
  );
};

const EmployeeForm = ({ initialData, onSubmit, onCancel, isSubmitting }) => {
  const isEditing = !!initialData;
  const isInitializingRef = useRef(true);

  const [step, setStep] = useState(1);
  const [designations, setDesignations] = useState([]);
  const [businessUnits, setBusinessUnits] = useState([]);
  const [workModes, setWorkModes] = useState([]);
  const [isReportingDesigOpen, setIsReportingDesigOpen] = useState(false);
  const reportingDesigRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (reportingDesigRef.current && !reportingDesigRef.current.contains(e.target)) {
        setIsReportingDesigOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Access check based on System Role
  const systemRole = getSystemRole();
  const isSuperAdminOrAdminAdmin = systemRole === 'super_admin' || systemRole === 'admin_admin';
  const isAdminUserRole = systemRole === 'admin_user';

  // Restrictions logic:
  // HR role can only edit HR form (Admin form disabled)
  // Admin User role can only edit Admin form (HR form disabled)
  // Account User cannot edit any (Both forms disabled)
  // Super Admin and Admin Admin can edit both
  const isHrDisabled = !isSuperAdminOrAdminAdmin && systemRole !== 'hr';
  const isAdminDisabled = !isSuperAdminOrAdminAdmin && !isAdminUserRole;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    getValues,
    setValue,
    trigger,
    formState: { errors }
  } = useForm({
    mode: 'onChange',
    defaultValues: {
      firstName: '',
      lastName: '',
      bloodGroup: '',
      gender: '',
      countryCode: '',
      contactNumber: '',
      email: '',
      permanentAddress: '',
      currentAddress: '',
      designation: '',
      dateOfJoining: '',
      package: '',
      status: '',
      lastWorkingDate: '',

      // New fields
      dateOfBirth: '',
      countrycodeOfficeContact: '',
      contactNumberOffice: '',
      countrycodeEmergencyContact: '',
      emergencyContactNumber: '',
      aadharNumber: '',
      aadharUrl: '',
      panNumber: '',
      panUrl: '',
      marksheet10thUrl: '',
      marksheet12thUrl: '',
      marksheetGraduationUrl: '',
      presentAddressProofUrl: '',
      permanentAddressProofUrl: '',
      photoUrl: '',
      medicalCondition: '',
      resumeUrl: '',
      salarySlipsUrl: '',
      offerLetterUrl: '',
      lastCompanyName: '',

      // Bank Details
      bankName: '',
      bankAccountNumber: '',
      bankIfscCode: '',

      // Reporting & Compliance Details
      assignedBusinessUnit: '',
      reportingDesignation: '',
      reportingTo: '',
      workMode: '',
      work_location: '',
      ctc: '',
      compliance: '',

      // Asset & System Configuration Details
      systemAssigned: '',
      simCardAssigned: '',
      emailIdConfigured: '',
      linkedinConfigured: '',
      googleSheetConfigured: '',
      whatsappBusinessConfigured: '',
      idCardAdmitted: '',
      insurancePolicyAdmitted: '',
      ...initialData
    }
  });

  // Fetch active designations and format for select options
  useEffect(() => {
    const loadDesignations = async () => {
      try {
        const res = await fetchDesignations({ active_only: true });
        if (res.success) {
          let options = res.data.map(des => ({
            value: des.name,
            label: des.name
          }));

          if (initialData?.designation) {
            const hasCurrent = options.some(opt => opt.value === initialData.designation);
            if (!hasCurrent) {
              options.push({
                value: initialData.designation,
                label: `${initialData.designation} (Inactive)`
              });
            }
          }

          setDesignations(options);
        }
      } catch (err) {
        console.error('Failed to load designations for form:', err);
      }
    };

    loadDesignations();
  }, [initialData]);

  // Fetch active business units from Settings dynamically
  useEffect(() => {
    const loadBusinessUnits = async () => {
      try {
        const res = await fetchBusinessUnits({ active_only: true });
        if (res.success && res.data) {
          let options = res.data.map(bu => ({
            value: bu.name,
            label: bu.name
          }));
          if (initialData?.assignedBusinessUnit) {
            const hasCurrent = options.some(opt => opt.value.toLowerCase() === initialData.assignedBusinessUnit.toLowerCase());
            if (!hasCurrent) {
              options.push({
                value: initialData.assignedBusinessUnit,
                label: `${initialData.assignedBusinessUnit} (Inactive)`
              });
            }
          }
          setBusinessUnits(options);
        }
      } catch (err) {
        console.error('Failed to load business units for form:', err);
      }
    };

    loadBusinessUnits();
  }, [initialData?.assignedBusinessUnit]);

  // Fetch active work modes and format for select options
  useEffect(() => {
    const loadWorkModes = async () => {
      try {
        const res = await fetchWorkModes({ active_only: true });
        if (res.success) {
          let options = res.data.map(wm => ({
            value: wm.name,
            label: wm.name
          }));

          if (initialData?.workMode) {
            const hasCurrent = options.some(opt => opt.value === initialData.workMode);
            if (!hasCurrent) {
              options.push({
                value: initialData.workMode,
                label: `${initialData.workMode} (Inactive)`
              });
            }
          }

          setWorkModes(options);
        }
      } catch (err) {
        console.error('Failed to load work modes for form:', err);
      }
    };

    loadWorkModes();
  }, [initialData]);

  const [allEmployees, setAllEmployees] = useState([]);

  // Fetch all employees for reporting selection
  useEffect(() => {
    const loadAllEmployees = async () => {
      try {
        const res = await fetchEmployees();
        if (res.success) {
          setAllEmployees(res.data || []);
        }
      } catch (err) {
        console.error('Failed to fetch employees for reporting select:', err);
      }
    };
    loadAllEmployees();
  }, []);

  // Set reportingDesignation once allEmployees and initialData are loaded
  useEffect(() => {
    if (initialData?.reportingTo && allEmployees.length > 0) {
      const managerName = initialData.reportingTo.trim().toLowerCase();
      const foundManager = allEmployees.find(emp =>
        `${emp.firstName} ${emp.lastName}`.trim().toLowerCase() === managerName
      );
      if (foundManager && foundManager.systemRole) {
        setValue('reportingDesignation', foundManager.systemRole);
      }
    }
    if (allEmployees.length > 0) {
      // Wait for next tick so that the setValue above has time to update the watch value
      setTimeout(() => {
        isInitializingRef.current = false;
      }, 50);
    }
  }, [initialData, allEmployees, setValue]);

  const selectedReportingDesignation = watch('reportingDesignation');
  const selectedPersonalCountry = watch('countryCode') || '';
  const selectedOfficeCountry = watch('countrycodeOfficeContact') || '';
  const selectedEmergencyCountry = watch('countrycodeEmergencyContact') || '';

  // Re-trigger validation when country code dropdown changes
  useEffect(() => {
    if (getValues('contactNumber')) trigger('contactNumber');
  }, [selectedPersonalCountry, trigger, getValues]);

  useEffect(() => {
    if (getValues('contactNumberOffice')) trigger('contactNumberOffice');
  }, [selectedOfficeCountry, trigger, getValues]);

  useEffect(() => {
    if (getValues('emergencyContactNumber')) trigger('emergencyContactNumber');
  }, [selectedEmergencyCountry, trigger, getValues]);

  // Clear reportingTo if it is not in the filtered manager options
  useEffect(() => {
    if (selectedReportingDesignation && allEmployees.length > 0) {
      const options = allEmployees
        .filter(emp =>
          emp.designation === selectedReportingDesignation &&
          (emp.status === 'Active' || `${emp.firstName} ${emp.lastName}`.trim() === initialData?.reportingTo)
        )
        .map(emp => `${emp.firstName} ${emp.lastName}`.trim());

      const currentVal = getValues('reportingTo');
      if (currentVal && !options.includes(currentVal)) {
        setValue('reportingTo', '');
      }
    } else if (allEmployees.length > 0) {
      if (!isInitializingRef.current) {
        setValue('reportingTo', '');
      }
    }
  }, [selectedReportingDesignation, allEmployees, setValue, getValues, initialData]);

  const reportingManagerOptions = Array.from(
    new Map(
      allEmployees
        .filter(emp =>
          emp.designation === selectedReportingDesignation &&
          (emp.status === 'Active' || `${emp.firstName} ${emp.lastName}`.trim() === initialData?.reportingTo)
        )
        .map(emp => {
          const name = `${emp.firstName} ${emp.lastName}`.trim();
          return [name, { value: name, label: name }];
        })
    ).values()
  );

  // Format dates correctly for input type="date" if initialData is passed
  useEffect(() => {
    if (initialData) {
      const formattedData = { ...initialData };
      if (formattedData.dateOfJoining && formattedData.dateOfJoining.includes('T')) {
        formattedData.dateOfJoining = formattedData.dateOfJoining.split('T')[0];
      }
      if (formattedData.lastWorkingDate && formattedData.lastWorkingDate.includes('T')) {
        formattedData.lastWorkingDate = formattedData.lastWorkingDate.split('T')[0];
      }
      if (formattedData.dateOfBirth && formattedData.dateOfBirth.includes('T')) {
        formattedData.dateOfBirth = formattedData.dateOfBirth.split('T')[0];
      }
      if (!formattedData.countrycodeOfficeContact) {
        formattedData.countrycodeOfficeContact = '';
      }
      if (!formattedData.countrycodeEmergencyContact) {
        formattedData.countrycodeEmergencyContact = '';
      }
      if (!formattedData.systemAssigned) formattedData.systemAssigned = '';
      if (!formattedData.simCardAssigned) formattedData.simCardAssigned = '';
      if (!formattedData.emailIdConfigured) formattedData.emailIdConfigured = '';
      if (!formattedData.linkedinConfigured) formattedData.linkedinConfigured = '';
      if (!formattedData.googleSheetConfigured) formattedData.googleSheetConfigured = '';
      if (!formattedData.whatsappBusinessConfigured) formattedData.whatsappBusinessConfigured = '';
      if (!formattedData.idCardAdmitted) formattedData.idCardAdmitted = '';
      if (!formattedData.insurancePolicyAdmitted) formattedData.insurancePolicyAdmitted = '';
      reset(formattedData);
    }
  }, [initialData, reset]);

  const formValues = watch();
  const currentStatus = formValues.status;

  const isHrSectionComplete = () => {
    const fields = [...MANDATORY_HR_FIELDS];
    if (currentStatus === 'Inactive') {
      fields.push('lastWorkingDate');
    }

    // Evaluate ALL fields without short-circuiting so React Hook Form's watch() 
    // proxy subscribes to every field's changes and triggers re-renders correctly.
    let isComplete = true;
    for (const field of fields) {
      const val = formValues[field];
      if (val === undefined || val === null || val === '') {
        isComplete = false;
      }
    }
    return isComplete;
  };

  const isAdminSectionComplete = () => {
    const adminMandatoryFields = [];
    let isComplete = true;
    for (const field of adminMandatoryFields) {
      const val = formValues[field];
      if (val === undefined || val === null || val === '') {
        isComplete = false;
      }
    }
    return isComplete;
  };

  const getFilteredPayload = () => {
    const values = getValues();
    const payload = {};

    const hrFields = [
      'firstName', 'lastName', 'bloodGroup', 'gender', 'countryCode', 'contactNumber', 'email',
      'permanentAddress', 'currentAddress', 'designation', 'dateOfJoining', 'package', 'status',
      'lastWorkingDate', 'dateOfBirth', 'countrycodeOfficeContact', 'contactNumberOffice',
      'countrycodeEmergencyContact', 'emergencyContactNumber', 'aadharNumber', 'aadharUrl',
      'panNumber', 'panUrl', 'marksheet10thUrl', 'marksheet12thUrl', 'marksheetGraduationUrl',
      'presentAddressProofUrl', 'permanentAddressProofUrl', 'photoUrl', 'medicalCondition',
      'resumeUrl', 'salarySlipsUrl', 'offerLetterUrl', 'lastCompanyName', 'bankName',
      'bankAccountNumber', 'bankIfscCode', 'assignedBusinessUnit', 'reportingTo', 'workMode',
      'work_location', 'ctc', 'compliance'
    ];

    const adminFields = [
      'systemAssigned', 'simCardAssigned', 'emailIdConfigured',
      'linkedinConfigured', 'googleSheetConfigured', 'whatsappBusinessConfigured',
      'idCardAdmitted', 'insurancePolicyAdmitted'
    ];

    if (isSuperAdminOrAdminAdmin) {
      // Super Admin / Admin Admin submit both HR + Admin fields
      [...hrFields, ...adminFields].forEach(field => {
        if (values[field] !== undefined) {
          payload[field] = values[field];
        }
      });
    } else if (isAdminUserRole) {
      // Admin User submits only admin fields
      adminFields.forEach(field => {
        if (values[field] !== undefined) {
          payload[field] = values[field];
        }
      });
    } else {
      // HR submits HR fields
      hrFields.forEach(field => {
        if (values[field] !== undefined) {
          payload[field] = values[field];
        }
      });
    }
    return payload;
  };

  const handleHrSubmit = async () => {
    if (isHrDisabled) return;
    // Use MANDATORY_HR_FIELDS as single source of truth — matches register({required}) above
    const fieldsToValidate = [...MANDATORY_HR_FIELDS];
    if (currentStatus === 'Inactive') {
      fieldsToValidate.push('lastWorkingDate');
    }
    const isValid = await trigger(fieldsToValidate);
    if (!isValid) {
      setTimeout(() => {
        const firstErr = document.querySelector('.text-red-500, .text-red-600');
        if (firstErr) firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
      return;
    }
    const payload = getFilteredPayload();
    payload.is_draft = false;
    onSubmit(payload);
  };

  const handleAdminSubmit = async () => {
    if (isAdminDisabled) return;
    const fieldsToValidate = []; // Admin fields are no longer mandatory
    const isValid = await trigger(fieldsToValidate);
    if (isValid) {
      const payload = getFilteredPayload();
      payload.is_draft = false;
      payload.is_final_submit = true;
      onSubmit(payload);
    }
  };

  const handleNextStep = async () => {
    let fieldsToValidate = [];
    if (step === 1) {
      fieldsToValidate = [
        'firstName', 'lastName', 'gender', 'dateOfBirth',
        'contactNumber', 'contactNumberOffice', 'emergencyContactNumber',
        'currentAddress', 'presentAddressProofUrl', 'permanentAddress', 'permanentAddressProofUrl',
        'aadharNumber', 'aadharUrl', 'panNumber', 'panUrl',
        'marksheet10thUrl', 'marksheet12thUrl', 'marksheetGraduationUrl', 'photoUrl'
      ];
    } else if (step === 2) {
      fieldsToValidate = [
        'dateOfJoining', 'resumeUrl', 'designation', 'assignedBusinessUnit',
        'reportingDesignation', 'reportingTo', 'workMode', 'ctc', 'compliance',
        'bankName', 'bankAccountNumber', 'bankIfscCode'
      ];
      if (currentStatus === 'Inactive') {
        fieldsToValidate.push('lastWorkingDate', 'exitType');
      }
    }

    // Trigger validation so errors are shown on screen, but do not block navigation to next step
    if (!isHrDisabled) {
      await trigger(fieldsToValidate);
    }
    setStep(prev => prev + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevStep = () => {
    setStep(prev => prev - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">

      {/* Top right HR and ADMIN navigation buttons */}
      <div className="flex justify-end items-center gap-2.5 mb-6 pb-4 border-b border-gray-100">
        <button
          type="button"
          onClick={() => {
            setStep(1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`px-5 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] border ${step === 1 || step === 2
            ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
            : 'bg-white border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
        >
          HR
        </button>
        <button
          type="button"
          onClick={() => {
            setStep(3);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`px-5 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] border ${step === 3
            ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-200'
            : 'bg-white border-gray-200 text-gray-500 hover:text-gray-700 hover:bg-gray-50'
            }`}
        >
          ADMIN
        </button>
      </div>

      {step === 1 && (
        <div className="animate-slide-up">
          <SectionTitle>HR</SectionTitle>
          <SectionTitle>Personal Details</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
            <Input
              label="First Name"
              placeholder="Enter first name"
              required
              error={errors.firstName?.message}
              onKeyDown={(e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); }}
              {...register('firstName', {
                required: 'First name is required',
                pattern: { value: /^[A-Za-z\s'-]+$/, message: 'Only alphabetic characters allowed' }
              })}
              disabled={isHrDisabled}
            />

            <Input
              label="Last Name"
              placeholder="Enter last name"
              required
              error={errors.lastName?.message}
              onKeyDown={(e) => { if (/[0-9]/.test(e.key)) e.preventDefault(); }}
              {...register('lastName', {
                required: 'Last name is required',
                pattern: { value: /^[A-Za-z\s'-]+$/, message: 'Only alphabetic characters allowed' }
              })}
              disabled={isHrDisabled}
            />

            <Select
              label="Gender"
              options={EMPLOYEE_GENDER_OPTIONS}
              required
              error={errors.gender?.message}
              {...register('gender', { required: 'Gender is required' })}
              disabled={isHrDisabled}
            />

            <Select
              label="Blood Group"
              options={EMPLOYEE_BLOOD_GROUP_OPTIONS}
              required
              {...register('bloodGroup')}
              disabled={isHrDisabled}
            />

            <Input
              label="Date of Birth"
              type="date"
              required
              max={new Date().toISOString().split('T')[0]}
              min="1950-01-01"
              error={errors.dateOfBirth?.message}
              {...register('dateOfBirth', {
                required: 'Date of birth is required',
                validate: (val) => {
                  if (!val) return 'Date of birth is required';
                  const date = new Date(val);
                  const year = date.getFullYear();
                  const today = new Date();
                  if (isNaN(date.getTime()) || year < 1950 || date > today || year > today.getFullYear()) {
                    return 'Please enter a valid Date of Birth';
                  }
                  return true;
                }
              })}
              disabled={isHrDisabled}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="e.g. john.doe@example.com"
              required
              error={errors.email?.message}
              {...register('email', {
                required: 'Email address is required',
                validate: validateEmail
              })}
              disabled={isHrDisabled}
            />

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">Contact Number (Personal) <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <div className="w-28">
                  <Select
                    options={COUNTRY_CODES}
                    {...register('countryCode')}
                    disabled={isHrDisabled}
                  />
                </div>
                <div className="flex-1">
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder={`Enter phone number`}
                    maxLength={getPhoneValidationRules(selectedPersonalCountry).maxLength}
                    error={errors.contactNumber?.message}
                    onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
                    onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
                    {...register('contactNumber', {
                      required: 'Personal contact number is required',
                      validate: (val) => {
                        const rules = getPhoneValidationRules(getValues('countryCode'));
                        if (val && (String(val).trim().length < rules.minLength.value || String(val).trim().length > rules.maxLength)) {
                          return rules.minLength.message;
                        }
                        return rules.validate(val);
                      }
                    })}
                    disabled={isHrDisabled}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">Contact Number (Office)</label>
              <div className="flex gap-2">
                <div className="w-28">
                  <Select
                    options={COUNTRY_CODES}
                    {...register('countrycodeOfficeContact')}
                    disabled={isHrDisabled}
                  />
                </div>
                <div className="flex-1">
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder={`Enter office phone number`}
                    maxLength={getPhoneValidationRules(selectedOfficeCountry).maxLength}
                    error={errors.contactNumberOffice?.message}
                    onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
                    onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
                    {...register('contactNumberOffice', {
                      validate: (val) => {
                        if (!val) return true;
                        const rules = getPhoneValidationRules(getValues('countrycodeOfficeContact'));
                        if (String(val).trim().length < rules.minLength.value || String(val).trim().length > rules.maxLength) {
                          return rules.minLength.message;
                        }
                        return rules.validate(val);
                      }
                    })}
                    disabled={isHrDisabled}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-700">Emergency Contact Number <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <div className="w-28">
                  <Select
                    options={COUNTRY_CODES}
                    {...register('countrycodeEmergencyContact')}
                    disabled={isHrDisabled}
                  />
                </div>
                <div className="flex-1">
                  <Input
                    type="tel"
                    inputMode="numeric"
                    placeholder={`Enter emergency contact number`}
                    maxLength={getPhoneValidationRules(selectedEmergencyCountry).maxLength}
                    error={errors.emergencyContactNumber?.message}
                    onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
                    onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
                    {...register('emergencyContactNumber', {
                      validate: (val) => {
                        if (!val) return true;
                        const rules = getPhoneValidationRules(getValues('countrycodeEmergencyContact'));
                        if (String(val).trim().length < rules.minLength.value || String(val).trim().length > rules.maxLength) {
                          return rules.minLength.message;
                        }
                        return rules.validate(val);
                      }
                    })}
                    disabled={isHrDisabled}
                  />
                </div>
              </div>
            </div>

            <Input
              label="Medical Condition (If Any)"
              placeholder="e.g. Asthma, Diabetes (Optional)"
              required
              error={errors.medicalCondition?.message}
              {...register('medicalCondition', {
                pattern: { value: /^(?!\d+$)[A-Za-z0-9\s&.,'()-]+$/, message: 'Medical condition cannot be purely numeric' }
              })}
              disabled={isHrDisabled}
            />

            <Input
              label="Aadhar Card Number"
              placeholder="Enter 12-digit Aadhar number"
              required
              inputMode="numeric"
              maxLength={12}
              error={errors.aadharNumber?.message}
              onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
              onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
              {...register('aadharNumber', {
                required: 'Aadhar number is required',
                pattern: { value: /^\d{12}$/, message: 'Aadhar number must be exactly 12 digits' }
              })}
              disabled={isHrDisabled}
            />

            <Controller
              name="aadharUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="Aadhar Card"
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.aadharUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Input
              label="PAN Card Number"
              placeholder="Enter 10-character PAN number (e.g. DAHPN8767B)"
              required
              maxLength={10}
              error={errors.panNumber?.message}
              onKeyDown={(e) => { if (!/[A-Za-z0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
              onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^[A-Za-z0-9]+$/.test(paste)) e.preventDefault(); }}
              {...register('panNumber', {
                required: 'PAN number is required',
                pattern: { value: /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, message: 'Invalid PAN format. Example: DAHPN8767B' },
                setValueAs: (v) => v ? v.toUpperCase() : v
              })}
              onInput={(e) => { e.target.value = e.target.value.toUpperCase(); }}
              disabled={isHrDisabled}
            />

            <Controller
              name="panUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="PAN Card"
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.panUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Controller
              name="marksheet10thUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="10th Marksheet"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.marksheet10thUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Controller
              name="marksheet12thUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="12th Marksheet"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.marksheet12thUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Controller
              name="marksheetGraduationUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="Graduation Marksheet"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.marksheetGraduationUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Controller
              name="photoUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="Front facing Photo"
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.photoUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
            <Input
              label="Present Address"
              placeholder="Enter present address"
              error={errors.currentAddress?.message}
              {...register('currentAddress')}
              disabled={isHrDisabled}
            />

            <Controller
              name="presentAddressProofUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="Present Address Proof"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.presentAddressProofUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />

            <Input
              label="Permanent Address"
              placeholder="Enter permanent address"
              error={errors.permanentAddress?.message}
              {...register('permanentAddress')}
              disabled={isHrDisabled}
            />

            <Controller
              name="permanentAddressProofUrl"
              control={control}
              render={({ field }) => (
                <FormFileUpload
                  label="Permanent Address Proof"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.permanentAddressProofUrl?.message}
                  disabled={isHrDisabled}
                />
              )}
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="animate-slide-up">
          {/* 2. Previous Employment Details */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-2.5 mb-5">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">
              Previous Employment Details
            </h3>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={isHrDisabled}
                checked={Boolean(watch('is_previous_employment_applicable'))}
                onChange={(e) => setValue('is_previous_employment_applicable', e.target.checked)}
                className="rounded border-gray-300 text-blue-600"
              />
              Applicable
            </label>
          </div>
          {watch('is_previous_employment_applicable') && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
              <Input label="Previous DOJ" type="date" disabled={isHrDisabled} {...register('prev_doj')} />
              <Input label="Previous LWD" type="date" disabled={isHrDisabled} {...register('prev_lwd')} />
              <Input label="Last Salary" type="number" placeholder="e.g. 45000" disabled={isHrDisabled} {...register('last_salary')} />
              <Input label="Last Company Name" placeholder="Enter company name" disabled={isHrDisabled} {...register('lastCompanyName')} />
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">Salary Slips (Last 3 Months)</label>
                <input type="file" disabled={isHrDisabled} onChange={(e) => handleFileUpload(e, 'salarySlipsUrl')} className="text-xs text-gray-600 border border-gray-300 rounded-lg p-1.5" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">Offer Letter Upload</label>
                <input type="file" disabled={isHrDisabled} onChange={(e) => handleFileUpload(e, 'offerLetterUrl')} className="text-xs text-gray-600 border border-gray-300 rounded-lg p-1.5" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-gray-700">Experience / Internship Letter Upload</label>
                <input type="file" disabled={isHrDisabled} onChange={(e) => handleFileUpload(e, 'experience_letter_url')} className="text-xs text-gray-600 border border-gray-300 rounded-lg p-1.5" />
              </div>
            </div>
          )}

          {/* 3. Employment Details */}
          <SectionTitle>Employment Details</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
            <Input label="Date of Joining (DOJ)" type="date" disabled={isHrDisabled} {...register('dateOfJoining')} />
            <Select label="Work Mode" options={workModes} disabled={isHrDisabled} {...register('workMode')} />
            <Select
              label="Location (City)"
              disabled={isHrDisabled}
              value={
                ['', 'Bund Garden, Pune', 'Vishrantwadi, Pune'].includes(watch('work_location') || '')
                  ? (watch('work_location') || '')
                  : 'Other'
              }
              onChange={(e) => setValue('work_location', e.target.value, { shouldDirty: true })}
              options={[
                { value: '', label: 'Select Location' },
                { value: 'Bund Garden, Pune', label: 'Bund Garden, Pune' },
                { value: 'Vishrantwadi, Pune', label: 'Vishrantwadi, Pune' },
                { value: 'Other', label: 'Other' },
              ]}
            />
            {!['', 'Bund Garden, Pune', 'Vishrantwadi, Pune'].includes(watch('work_location') || '') && (
              <Input
                label="Enter City Name"
                placeholder="Enter city name"
                disabled={isHrDisabled}
                value={watch('work_location') === 'Other' ? '' : (watch('work_location') || '')}
                onChange={(e) => setValue('work_location', e.target.value, { shouldDirty: true })}
              />
            )}
            <ScrollableSelect
              label="Designation"
              options={designations}
              value={watch('designation') || ''}
              onChange={(val) => setValue('designation', val, { shouldDirty: true })}
              placeholder="Select Designation"
              disabled={isHrDisabled}
            />
            <Select
              label="Type of Employment"
              options={[
                { value: 'Full-time', label: 'Full-time' },
                { value: 'Contractual', label: 'Contractual' },
              ]}
              disabled={isHrDisabled}
              {...register('employment_type')}
            />
          </div>

          {/* 4. Finance and Accounts */}
          {!(systemRole === 'admin_user' || systemRole === 'admin_admin') && (
            <>
              <SectionTitle>Finance and Accounts</SectionTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
                <Input label="IFSC Code" placeholder="e.g. SBIN0001234" disabled={isHrDisabled} {...register('bankIfscCode')} />
                <Input label="Account Number" placeholder="Enter account number" disabled={isHrDisabled} {...register('bankAccountNumber')} />
                <Input label="Account Holder Name" placeholder="Name as per bank" disabled={isHrDisabled} {...register('account_holder_name')} />
                <Input label="Bank Name" placeholder="e.g. State Bank of India" disabled={isHrDisabled} {...register('bankName')} />
                <Input label="Bank Branch" placeholder="e.g. Madhapur" disabled={isHrDisabled} {...register('bank_branch')} />
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-gray-700">Passbook / Cancelled Cheque Upload</label>
                  <input type="file" disabled={isHrDisabled} onChange={(e) => handleFileUpload(e, 'passbook_or_cheque_url')} className="text-xs text-gray-600 border border-gray-300 rounded-lg p-1.5" />
                </div>
                <Input label="Basic Salary" type="number" placeholder="e.g. 30000" disabled={isHrDisabled} {...register('basic_salary')} />
                <Select label="Compliance" options={EMPLOYEE_COMPLIANCE_OPTIONS} disabled={isHrDisabled} {...register('compliance')} />
              </div>
            </>
          )}

          {/* 5. Reporting Details */}
          <SectionTitle>Reporting Details</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
            <ScrollableSelect
              label="Reporting Designation"
              options={designations}
              value={watch('reportingDesignation') || ''}
              onChange={(val) => setValue('reportingDesignation', val, { shouldDirty: true })}
              placeholder="Select Designation"
              disabled={isHrDisabled}
            />
            <Select label="Reporting To" options={reportingManagerOptions} disabled={isHrDisabled} {...register('reportingTo')} />
            <ScrollableSelect
              label="Assigned Business Unit"
              options={businessUnits}
              value={watch('assignedBusinessUnit') || ''}
              onChange={(val) => setValue('assignedBusinessUnit', val, { shouldDirty: true })}
              placeholder="Select Business Unit"
              disabled={isHrDisabled}
            />
          </div>
        </div>
      )}


      {step === 3 && (
        <div className="animate-slide-up">
          <SectionTitle>ADMIN</SectionTitle>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mb-8">
            <Select
              label="System Assigned"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.systemAssigned?.message}
              {...register('systemAssigned')}
              disabled={isAdminDisabled}
            />

            <Select
              label="SIM Card Assigned"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.simCardAssigned?.message}
              {...register('simCardAssigned')}
              disabled={isAdminDisabled}
            />

            <Select
              label="Email ID Configured"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.emailIdConfigured?.message}
              {...register('emailIdConfigured')}
              disabled={isAdminDisabled}
            />

            <Select
              label="LinkedIn Configured"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.linkedinConfigured?.message}
              {...register('linkedinConfigured')}
              disabled={isAdminDisabled}
            />

            <Select
              label="Google Sheet Configured"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.googleSheetConfigured?.message}
              {...register('googleSheetConfigured')}
              disabled={isAdminDisabled}
            />

            <Select
              label="Whatsapp Business Configuration"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.whatsappBusinessConfigured?.message}
              {...register('whatsappBusinessConfigured')}
              disabled={isAdminDisabled}
            />

            <Select
              label="ID Card Admitted"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.idCardAdmitted?.message}
              {...register('idCardAdmitted')}
              disabled={isAdminDisabled}
            />

            <Select
              label="Insurance Policy Admitted"
              options={EMPLOYEE_YES_NO_OPTIONS}
              error={errors.insurancePolicyAdmitted?.message}
              {...register('insurancePolicyAdmitted')}
              disabled={isAdminDisabled}
            />
          </div>
        </div>
      )}

      <div className="flex justify-between items-center pt-6 border-t border-gray-100 mt-8">
        <div>
          {step === 1 ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={handlePrevStep}
              disabled={isSubmitting}
              className="flex items-center gap-1.5"
            >
              <ChevronLeft size={16} />
              Back
            </Button>
          )}
        </div>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            className="border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
            onClick={() => {
              const payload = getFilteredPayload();
              payload.is_draft = true;
              onSubmit(payload);
            }}
            disabled={isSubmitting}
          >
            Save as Draft
          </Button>

          {step === 1 && (
            <Button
              type="button"
              variant="primary"
              onClick={handleNextStep}
              disabled={isSubmitting}
              className="flex items-center gap-1.5"
            >
              Next
              <ChevronRight size={16} />
            </Button>
          )}

          {step === 2 && (
            <>
              <Button
                type="button"
                variant="primary"
                onClick={handleHrSubmit}
                loading={isSubmitting}
                disabled={isHrDisabled || isSubmitting}
              >
                Submit HR Details
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleNextStep}
                disabled={isSubmitting}
                className="flex items-center gap-1.5"
              >
                Next
                <ChevronRight size={16} />
              </Button>
            </>
          )}

          {step === 3 && (
            <Button
              type="button"
              variant="primary"
              onClick={handleAdminSubmit}
              loading={isSubmitting}
              disabled={isAdminDisabled || isSubmitting}
            >
              {isEditing ? 'Save Changes' : 'Submit Admin Details'}
            </Button>
          )}
        </div>
      </div>

    </form>
  );
};

export default EmployeeForm;
