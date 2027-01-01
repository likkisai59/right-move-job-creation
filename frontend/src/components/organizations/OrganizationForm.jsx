import React, { useState, useEffect } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { Save, AlertTriangle, Building2, Calendar, Phone, Mail, Plus, Trash2, Percent } from 'lucide-react';
import Input from '../common/Input';
import Button from '../common/Button';
import Select from '../common/Select';
import FileUpload from '../common/FileUpload';
import { checkDuplicateOrganization, uploadOrganizationContract } from '../../api/organizationsApi';
import { getPhoneValidationRules } from '../../utils/constants';
import { validateEmail } from '../../utils/emailValidator';

const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

const SEZ_OPTIONS = [
  { value: 'Yes', label: 'Yes' },
  { value: 'No', label: 'No' },
];

const INVOICE_DURATION_OPTIONS = [
  { value: '30', label: '30 days' },
  { value: '60', label: '60 days' },
  { value: '90', label: '90 days' },
  { value: 'custom', label: 'Custom' },
];

const COUNTRY_CODES = [
  { value: '+91', label: '🇮🇳 India (+91)' },
  { value: '+1', label: '🇺🇸 USA (+1)' },
  { value: '+44', label: '🇬🇧 UK (+44)' },
  { value: '+61', label: '🇦🇺 Australia (+61)' },
  { value: '+1', label: '🇨🇦 Canada (+1)' },
  { value: '+49', label: '🇩🇪 Germany (+49)' },
  { value: '+33', label: '🇫🇷 France (+33)' },
  { value: '+81', label: '🇯🇵 Japan (+81)' },
  { value: '+86', label: '🇨🇳 China (+86)' },
  { value: '+971', label: '🇦🇪 UAE (+971)' },
];

const OrganizationForm = ({ initialData = {}, onSubmit, loading = false }) => {
  const isEditing = Boolean(initialData.id);
  const [warning, setWarning] = useState(false);
  const [uploadingContract, setUploadingContract] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    watch,
    trigger,
    getValues,
    setError,
    clearErrors,
    reset,
    setValue,
  } = useForm({
    defaultValues: {
      organization_name: initialData.organization_name || '',
      status: initialData.status || '',
      contract_signed_date: initialData.contract_signed_date || '',
      contract_end_date: initialData.contract_end_date || '',
      lwd: initialData.lwd || '',
      contact_number: initialData.contact_number || '',
      country_code: initialData.country_code || '',
      rate_cards: [{ band: '', rate: '' }],
      pocs: [{ poc_name: '', poc_country_code: '+91', poc_contact: '', poc_email_id: '' }],
      contract_document_url: initialData.contract_document_url || '',
      location: initialData.location || '',
      complete_address: initialData.complete_address || '',
      gst_number: initialData.gst_number || '',
      sez: initialData.sez || '',
      cgst: initialData.cgst !== undefined && initialData.cgst !== null ? initialData.cgst : 0.0,
      sgst: initialData.sgst !== undefined && initialData.sgst !== null ? initialData.sgst : 0.0,
      igst: initialData.igst !== undefined && initialData.igst !== null ? initialData.igst : 0.0,
      invoice_duration: initialData.invoice_duration || '',
    },
    mode: 'onChange'
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'rate_cards',
  });

  const { fields: pocFields, append: appendPoc, remove: removePoc } = useFieldArray({
    control,
    name: 'pocs',
  });

  // Only reset form if initialData actually changes (e.g. from an API load)
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      const bands = initialData.band ? initialData.band.split(',') : [];
      const rates = initialData.rate ? initialData.rate.split(',') : [];
      const rate_cards = [];
      const maxLength = Math.max(bands.length, rates.length);
      for (let i = 0; i < maxLength; i++) {
        rate_cards.push({
          band: bands[i] || '',
          rate: rates[i] || '',
        });
      }

      const poc_names = initialData.poc_name ? initialData.poc_name.split(',') : [];
      const poc_country_codes = initialData.poc_country_code ? initialData.poc_country_code.split(',') : [];
      const poc_contacts = initialData.poc_contact ? initialData.poc_contact.split(',') : [];
      const poc_emails = initialData.poc_email_id ? initialData.poc_email_id.split(',') : [];
      const pocs = [];
      const maxPocLength = Math.max(poc_names.length, poc_country_codes.length, poc_contacts.length, poc_emails.length);
      for (let i = 0; i < maxPocLength; i++) {
        pocs.push({
          poc_name: poc_names[i] || '',
          poc_country_code: poc_country_codes[i] || '',
          poc_contact: poc_contacts[i] || '',
          poc_email_id: poc_emails[i] || '',
        });
      }

      reset({
        ...initialData,
        lwd: initialData.lwd || '',
        rate_cards: rate_cards.length > 0 ? rate_cards : [{ band: '', rate: '' }],
        pocs: pocs.length > 0 ? pocs : [{ poc_name: '', poc_country_code: '', poc_contact: '', poc_email_id: '' }],
        contract_document_url: initialData.contract_document_url || '',
        location: initialData.location || '',
        complete_address: initialData.complete_address || '',
        gst_number: initialData.gst_number || '',
        sez: initialData.sez || '',
        cgst: initialData.cgst !== undefined && initialData.cgst !== null ? initialData.cgst : 0.0,
        sgst: initialData.sgst !== undefined && initialData.sgst !== null ? initialData.sgst : 0.0,
        igst: initialData.igst !== undefined && initialData.igst !== null ? initialData.igst : 0.0,
        invoice_duration: initialData.invoice_duration || '',
        invoice_duration_choice: initialData.invoice_duration
          ? (['30', '60', '90'].includes(initialData.invoice_duration) ? initialData.invoice_duration : 'custom')
          : '',
      });
    }
  }, [JSON.stringify(initialData), reset]);

  const organizationName = watch('organization_name');
  const orgStatus = watch('status');
  const orgLwd = watch('lwd');
  const signedDate = watch('contract_signed_date');
  const selectedCountryCode = watch('country_code') || '+91';
  const gstNumber = (watch('gst_number') || '').trim();
  const gstStateCode = gstNumber.length >= 2 ? gstNumber.slice(0, 2) : null;
  const isMaharashtra = gstStateCode === '27';
  const hasOtherStateCode = gstStateCode !== null && gstStateCode !== '27';
  const invoiceDurationChoice = watch('invoice_duration_choice') || (watch('invoice_duration') && ['30', '60', '90'].includes(watch('invoice_duration')) ? watch('invoice_duration') : watch('invoice_duration') ? 'custom' : '');

  // ── GST group validation: at least one required + state-code rules (doc 3.1) ──
  const validateGstGroup = (gstVal) => {
    const cg = Number(getValues('cgst') || 0);
    const sg = Number(getValues('sgst') || 0);
    const ig = Number(getValues('igst') || 0);
    const gstStr = (gstVal || '').trim();

    if (!gstStr && !cg && !sg && !ig) {
      return 'At least one GST field (GST Number, CGST, SGST or IGST) is required';
    }
    if (gstStr) {
      const code = gstStr.slice(0, 2);
      if (code === '27') {
        if (ig) return 'GST number starts with Maharashtra code 27 — only CGST and SGST are applicable';
        if (!cg || !sg) return 'GST number starts with Maharashtra code 27 — CGST and SGST are mandatory';
      } else {
        if (cg || sg) return 'GST belongs to another state — only IGST is applicable';
        if (!ig) return 'IGST is mandatory for GST numbers registered outside Maharashtra';
      }
    }
    return true;
  };

  const handleCheckDuplicates = async () => {
    if (!organizationName || organizationName.trim().length === 0) {
      setWarning(false);
      return;
    }

    try {
      const exists = await checkDuplicateOrganization(organizationName);
      setWarning(exists);
      if (exists) {
        setError('organization_name', {
          type: 'manual',
          message: 'Organization already exists'
        });
      } else {
        clearErrors('organization_name');
      }
    } catch (err) {
      console.error('Duplicate check failed', err);
    }
  };

  const handleContractUpload = async (file, onChange) => {
    if (!file) {
      onChange('');
      return;
    }
    try {
      setUploadingContract(true);
      clearErrors('contract_document_url');
      const res = await uploadOrganizationContract(file);
      if (res && res.data && res.data.file_url) {
        onChange(res.data.file_url);
      } else {
        setError('contract_document_url', { type: 'manual', message: 'Upload failed' });
      }
    } catch {
      setError('contract_document_url', { type: 'manual', message: 'Upload failed' });
    } finally {
      setUploadingContract(false);
    }
  };

  const handleFormSubmit = (data) => {
    if (warning) {
      setError('organization_name', { type: 'manual', message: 'Organization already exists' });
      return;
    }

    // Convert rate_cards back to comma-separated strings (rate = percentage)
    const validRateCards = (data.rate_cards || []).filter(rc => rc.band?.trim() || rc.rate?.trim());
    const bands = validRateCards.map(rc => rc.band?.trim() || '').join(',');
    const rates = validRateCards.map(rc => rc.rate?.trim() || '').join(',');

    const validPocs = (data.pocs || []).filter(p => p.poc_name?.trim() || p.poc_contact?.trim() || p.poc_email_id?.trim());
    const poc_names = validPocs.map(p => p.poc_name?.trim() || '').join(',');
    const poc_country_codes = validPocs.map(p => p.poc_country_code?.trim() || '').join(',');
    const poc_contacts = validPocs.map(p => p.poc_contact?.trim() || '').join(',');
    const poc_emails = validPocs.map(p => p.poc_email_id?.trim() || '').join(',');

    const payload = {
      ...data,
      band: bands || null,
      rate: rates || null,
      poc_name: poc_names || null,
      poc_country_code: poc_country_codes || null,
      poc_contact: poc_contacts || null,
      poc_email_id: poc_emails || null,
      complete_address: data.complete_address?.trim() || null,
      sez: data.sez || null,
      lwd: data.lwd ? data.lwd : null,
      invoice_duration: data.invoice_duration_choice === 'custom'
        ? (data.custom_invoice_duration || '').trim() || null
        : data.invoice_duration_choice || data.invoice_duration || null,
    };
    delete payload.rate_cards;
    delete payload.pocs;
    delete payload.invoice_duration_choice;
    delete payload.custom_invoice_duration;

    onSubmit(payload);
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      <form onSubmit={handleSubmit(handleFormSubmit)} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-fade-in shadow-sm">
        {/* Header */}
        <div className="bg-gray-50/50 px-8 py-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Organization Profile</h2>
              <p className="text-sm text-gray-500">Manage partnership details and contract terms. All fields are mandatory except CGST, SGST & IGST.</p>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* SECTION 1: Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <Input
                label="Organization Name"
                placeholder="e.g. Acme Corporation"
                required
                error={errors.organization_name?.message}
                {...register('organization_name', {
                  required: 'Organization name is required',
                  pattern: { value: /^(?!\d+$)[A-Za-z0-9\s&.,'-]+$/, message: 'Organization name cannot be purely numeric' },
                  onBlur: handleCheckDuplicates
                })}
              />
              {warning && !errors.organization_name && (
                <div className="mt-2 flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-xl border border-red-100 animate-pulse">
                  <AlertTriangle size={16} />
                  <span className="text-sm font-medium">Organization already exists</span>
                </div>
              )}
            </div>

            {/* Location + Complete Address (reflected in invoice — doc 3.1) */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input
                label="Location"
                placeholder="e.g. Bangalore, India"
                required
                error={errors.location?.message}
                {...register('location', {
                  required: 'Location is required',
                  pattern: { value: /^(?!\d+$)[A-Za-z0-9\s.,'-]+$/, message: 'Location cannot be purely numeric' }
                })}
              />
              <Input
                label="Complete Address"
                placeholder="e.g. 4th Floor, Tech Park, Whitefield, Bangalore 560066"
                required
                hint="This complete address will be reflected in the invoice"
                error={errors.complete_address?.message}
                {...register('complete_address', { required: 'Complete address is required' })}
              />
            </div>

            <Input
              label="GST Number"
              placeholder="e.g. 36ABCDE1234F1Z5"
              maxLength={15}
              error={errors.gst_number?.message}
              {...register('gst_number', {
                pattern: {
                  value: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
                  message: "Invalid GST Number format (e.g. 36ABCDE1234F1Z5)"
                },
                validate: validateGstGroup,
                onChange: (e) => {
                  e.target.value = e.target.value.toUpperCase();
                  trigger('gst_number');
                }
              })}
            />

            <Select
              label="SEZ"
              required
              placeholder="Select"
              options={SEZ_OPTIONS}
              error={errors.sez?.message}
              {...register('sez', { required: 'SEZ is required' })}
            />

            {/* GST tax fields — applicability driven by GST state code (27 = Maharashtra) */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-6">
              {!hasOtherStateCode && (
                <>
                  <Input
                    label="CGST (%)"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 9.0"
                    hint={gstNumber && !isMaharashtra ? 'Not applicable for non-Maharashtra GST' : gstNumber && isMaharashtra ? 'Applicable (Maharashtra GST)' : undefined}
                    error={errors.cgst?.message}
                    {...register('cgst', {
                      valueAsNumber: true,
                      onChange: () => trigger('gst_number'),
                    })}
                  />
                  <Input
                    label="SGST (%)"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 9.0"
                    hint={gstNumber && !isMaharashtra ? 'Not applicable for non-Maharashtra GST' : undefined}
                    error={errors.sgst?.message}
                    {...register('sgst', {
                      valueAsNumber: true,
                      onChange: () => trigger('gst_number'),
                    })}
                  />
                </>
              )}
              {(hasOtherStateCode || !isMaharashtra) && (
                <Input
                  label="IGST (%)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="e.g. 18.0"
                  hint={gstNumber && isMaharashtra ? 'Not applicable for Maharashtra GST' : gstNumber ? 'Applicable (non-Maharashtra GST)' : undefined}
                  error={errors.igst?.message}
                  {...register('igst', {
                    valueAsNumber: true,
                    onChange: () => trigger('gst_number'),
                  })}
                />
              )}
            </div>

            {/* New Fields: Contact */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-1">
                <Select
                  label="Code"
                  options={COUNTRY_CODES}
                  error={errors.country_code?.message}
                  {...register('country_code', {
                    onChange: () => trigger('contact_number')
                  })}
                />
              </div>
              <div className="md:col-span-3">
                <Input
                  label="Contact Number"
                  type="tel"
                  placeholder="Enter phone number"
                  required
                  icon={Phone}
                  inputMode="numeric"
                  maxLength={getPhoneValidationRules(selectedCountryCode).maxLength}
                  onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
                  onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
                  error={errors.contact_number?.message}
                  {...register('contact_number', {
                    required: 'Contact number is required',
                    validate: (val) => {
                      if (!val) return 'Contact number is required';
                      const code = getValues('country_code') || '+91';
                      const rules = getPhoneValidationRules(code);
                      if (String(val).trim().length < rules.minLength.value || String(val).trim().length > rules.maxLength) {
                        return rules.minLength.message;
                      }
                      return rules.validate(val);
                    }
                  })}
                />
              </div>
            </div>

            <Select
              label="Status"
              required
              options={STATUS_OPTIONS}
              error={errors.status?.message}
              {...register('status', { required: 'Status is required' })}
            />

            {(orgStatus === 'inactive' || orgLwd || initialData.lwd) && (
              <Input
                label="Last Working Day (LWD)"
                type="date"
                hint="Setting LWD for an Inactive organisation notifies the Accounts team."
                error={errors.lwd?.message}
                {...register('lwd')}
              />
            )}

            {/* Invoice Duration (optional — doc 3.1) */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
              <Select
                label="Invoice Duration"
                placeholder="Select (optional)"
                hint="Period after which Accounts can generate the invoice — may be set once a joiner joins"
                options={INVOICE_DURATION_OPTIONS}
                error={errors.invoice_duration_choice?.message}
                {...register('invoice_duration_choice', {
                  onChange: (e) => {
                    const val = e.target.value;
                    if (val === 'custom') {
                      setValue('invoice_duration', '');
                    } else if (val) {
                      setValue('invoice_duration', val);
                    }
                    trigger('invoice_duration');
                  }
                })}
              />
              {invoiceDurationChoice === 'custom' && (
                <Input
                  label="Custom Duration (days)"
                  type="number"
                  min="1"
                  placeholder="e.g. 45"
                  {...register('invoice_duration')}
                />
              )}
            </div>
          </div>

          {/* SECTION 1.5: Rate Card Details — rate captured as PERCENTAGE (doc 3.1) */}
          <div className="mt-6 pt-6 border-t border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                  <Percent size={16} className="text-blue-500" />
                  Rate Card
                </h3>
                <p className="text-xs text-gray-500 mt-1">Rate is captured as a percentage (0–100), not as an amount.</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => append({ band: '', rate: '' })}
                icon={Plus}
              >
                Add Card
              </Button>
            </div>

            <div className="space-y-4">
              {fields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start bg-gray-50 p-4 rounded-xl border border-gray-100 relative animate-slide-up">
                  <Input
                    label={`Band (Row ${index + 1})`}
                    placeholder="e.g. L1, Senior"
                    required
                    error={errors.rate_cards?.[index]?.band?.message}
                    {...register(`rate_cards.${index}.band`, { required: 'Band is required' })}
                  />

                  <div className="relative pr-10">
                    <Input
                      label="Rate (%)"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      placeholder="e.g. 8.5"
                      required
                      error={errors.rate_cards?.[index]?.rate?.message}
                      {...register(`rate_cards.${index}.rate`, {
                        required: 'Rate is required',
                        validate: (v) => {
                          const n = Number(v);
                          if (Number.isNaN(n)) return 'Rate must be a number';
                          if (n <= 0 || n > 100) return 'Rate must be a percentage between 0 and 100';
                          return true;
                        }
                      })}
                    />

                    {fields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="absolute right-0 bottom-3 w-8 h-8 flex items-center justify-center rounded-full bg-red-50 text-red-600 hover:bg-red-100 shadow-sm transition-all hover:scale-110 active:scale-95"
                        title="Remove rate card"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 2: POC Details */}
          <div className="mt-6 pt-6 border-t border-gray-100">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider flex items-center gap-2">
                  <Phone size={16} className="text-blue-500" />
                  POC Details
                </h3>
                <p className="text-xs text-gray-500 mt-1">Add Point of Contacts for this organization.</p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => appendPoc({ poc_name: '', poc_country_code: '', poc_contact: '', poc_email_id: '' })}
                icon={Plus}
              >
                Add POC Details
              </Button>
            </div>

            <div className="space-y-4">
              {pocFields.map((field, index) => (
                <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start bg-gray-50 p-4 rounded-xl border border-gray-100 relative animate-slide-up">
                  <div className="md:col-span-3">
                    <Input
                      label="POC Name"
                      placeholder="e.g. John Doe"
                      required
                      error={errors.pocs?.[index]?.poc_name?.message}
                      {...register(`pocs.${index}.poc_name`, { required: 'POC name is required' })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Select
                      label="Code"
                      options={COUNTRY_CODES}
                      error={errors.pocs?.[index]?.poc_country_code?.message}
                      {...register(`pocs.${index}.poc_country_code`, {
                        onChange: () => trigger(`pocs.${index}.poc_contact`)
                      })}
                    />
                  </div>

                  <div className="md:col-span-3">
                    <Input
                      label="POC Contact"
                      placeholder="Phone number"
                      required
                      icon={Phone}
                      type="tel"
                      inputMode="numeric"
                      maxLength={getPhoneValidationRules(watch(`pocs.${index}.poc_country_code`) || '+91').maxLength}
                      onKeyDown={(e) => { if (!/[0-9]/.test(e.key) && !['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) e.preventDefault(); }}
                      onPaste={(e) => { const paste = e.clipboardData.getData('text'); if (!/^\d+$/.test(paste)) e.preventDefault(); }}
                      error={errors.pocs?.[index]?.poc_contact?.message}
                      {...register(`pocs.${index}.poc_contact`, {
                        required: 'POC contact is required',
                        validate: (val) => {
                          if (!val) return 'POC contact is required';
                          const code = getValues(`pocs.${index}.poc_country_code`) || '+91';
                          const rules = getPhoneValidationRules(code);
                          if (String(val).trim().length < rules.minLength.value || String(val).trim().length > rules.maxLength) {
                            return rules.minLength.message;
                          }
                          return rules.validate(val);
                        }
                      })}
                    />
                  </div>

                  <div className="md:col-span-4 relative pr-10">
                    <Input
                      label="POC Email ID"
                      type="email"
                      placeholder="e.g. poc@company.com"
                      required
                      icon={Mail}
                      error={errors.pocs?.[index]?.poc_email_id?.message}
                      {...register(`pocs.${index}.poc_email_id`, {
                        required: 'POC email is required',
                        validate: (val) => (val && validateEmail(val)) || 'Enter a valid email'
                      })}
                    />

                    {pocFields.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePoc(index)}
                        className="absolute right-0 bottom-3 w-8 h-8 flex items-center justify-center rounded-full bg-red-50 text-red-600 hover:bg-red-100 shadow-sm transition-all hover:scale-110 active:scale-95"
                        title="Remove POC"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="h-px bg-gray-100 w-full" />

          {/* SECTION 2: Contract Details */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-5 flex items-center gap-2">
              <Calendar size={16} className="text-blue-500" />
              Contract Duration
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input
                label="Contract Signed Date"
                type="date"
                required
                min={isEditing ? undefined : new Date().toISOString().split('T')[0]}
                error={errors.contract_signed_date?.message}
                {...register('contract_signed_date', {
                  required: 'Contract signed date is required',
                  validate: (value) => {
                    if (isEditing) return true;
                    const today = new Date().toISOString().split('T')[0];
                    return value >= today || 'Signed date must be today or a future date';
                  }
                })}
              />
              <Input
                label="Contract End Date"
                type="date"
                required
                min={isEditing ? undefined : new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                error={errors.contract_end_date?.message}
                {...register('contract_end_date', {
                  required: 'Contract end date is required',
                  validate: (value) => {
                    if (!isEditing) {
                      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
                      if (value < tomorrow) return 'End date must be tomorrow or a future date';
                    }
                    if (signedDate && new Date(value) <= new Date(signedDate)) return 'End date must be after signed date';
                    return true;
                  }
                })}
              />
              <Controller
                name="contract_document_url"
                control={control}
                render={({ field }) => (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Upload Contract
                    </label>
                    <FileUpload
                      value={field.value ? { name: field.value.split('/').pop(), url: field.value } : null}
                      accept=".pdf,.jpg,.jpeg,.png"
                      title="Drag & drop your contract document here"
                      subtitle="or click to browse"
                      onFileSelect={(file) => handleContractUpload(file, field.onChange)}
                    />
                    {uploadingContract && <p className="text-sm text-blue-500 mt-2 font-medium">Uploading contract document...</p>}
                    {errors.contract_document_url && <p className="text-sm text-red-500 mt-2">{errors.contract_document_url.message}</p>}
                  </div>
                )}
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-gray-50 px-8 py-6 border-t border-gray-100 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => window.history.back()}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            icon={Save}
            loading={loading}
            disabled={loading || !!errors.organization_name}
          >
            {initialData.id ? 'Update Organization' : 'Register Organization'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default OrganizationForm;
