import React, { useState, useEffect } from 'react';
import { ClipboardCheck, FileText, X } from 'lucide-react';
import Button from '../common/Button';

export const CODE_OF_CONDUCT_POLICIES = [
  {
    title: 'ID Card & Helmet Policy',
    description:
      'All employees must wear their ID cards at all times within office premises. Employees using two-wheelers must wear helmets for their personal safety.',
  },
  {
    title: 'Working Hours Compliance',
    description:
      'Employees are required to complete 9 working hours daily. Regular attendance and punctuality are expected.',
  },
  {
    title: 'Cyber Security Awareness',
    description:
      'Employees must remain alert to cyber threats. Avoid clicking on suspicious emails, links, or attachments and report any concerns to the IT team immediately.',
  },
  {
    title: 'Confidentiality & Data Protection',
    description:
      'Employees must maintain strict confidentiality of all company-related information, including data, clients, and compensation details. Any unauthorized sharing of information is strictly prohibited.',
  },
  {
    title: 'Non-Discrimination Policy',
    description:
      'No discrimination shall be made based on race, religion, caste, gender, age, disability, marital status, or sexual orientation. We promote a respectful and inclusive workplace for all.',
  },
  {
    title: 'Dress Code & Professional Appearance',
    description:
      'Employees are expected to maintain a professional appearance at all times. Wearing inappropriate or revealing clothing, including short clothes or torn/distressed jeans, is not permitted in the workplace.',
  },
  {
    title: 'Workplace Behavior & Conduct',
    description:
      'Employees are expected to behave respectfully and professionally with colleagues, clients and visitors. Any form of misconduct, harassment, or disruptive behavior will not be tolerated.',
  },
  {
    title: 'Use of Company Property',
    description:
      'Company assets such as laptops, systems, and other resources must be used responsibly and strictly for work-related purposes.',
  },
  {
    title: 'Punctuality & Break Management',
    description:
      'Employees should adhere to designated break times and avoid extended or unauthorized breaks.',
  },
  {
    title: 'Reporting Concerns',
    description:
      'Any policy violations, concerns, or unethical behavior should be reported to HR or the concerned authority without hesitation.',
  },
];

const DEFAULT_CHECKLIST = {
  documentation: 'No',
  induction: 'No',
  code_of_conduct: 'No',
  offer_letter: 'No',
  review_10_days: 'No',
  review_1_month: 'No',
  review_3_months: 'No',
};

const HROnboardingChecklist = ({
  checklistValue,
  onChecklistChange,
  cocValue,
  onCocChange,
  readOnly = false,
}) => {
  const [isCocOpen, setIsCocOpen] = useState(false);

  const parseCoc = (val) => {
    const base = { acknowledged: false, employee_signature: '', signed_date: '', remarks: '' };
    if (!val) return base;
    try {
      return { ...base, ...(typeof val === 'string' ? JSON.parse(val) : val) };
    } catch {
      return base;
    }
  };

  const [cocState, setCocState] = useState(() => parseCoc(cocValue));

  useEffect(() => {
    setCocState(parseCoc(cocValue));
  }, [cocValue]);

  let checklist = DEFAULT_CHECKLIST;
  try {
    if (checklistValue) {
      checklist = { ...DEFAULT_CHECKLIST, ...(typeof checklistValue === 'string' ? JSON.parse(checklistValue) : checklistValue) };
    }
  } catch {
    checklist = DEFAULT_CHECKLIST;
  }

  const handleToggle = (key, val) => {
    if (readOnly) return;
    const updated = { ...checklist, [key]: val };
    onChecklistChange(JSON.stringify(updated));
  };

  const handleCocSave = (e) => {
    e.preventDefault();
    onCocChange(JSON.stringify(cocState));
    setIsCocOpen(false);
  };

  const items = [
    { key: 'documentation', label: 'Documentation' },
    { key: 'induction', label: 'Induction' },
    { key: 'code_of_conduct', label: 'Code of Conduct' },
    { key: 'offer_letter', label: 'Offer Letter' },
    { key: 'review_10_days', label: 'Post-Onboarding Review — 10 Days' },
    { key: 'review_1_month', label: 'Post-Onboarding Review — 1 Month' },
    { key: 'review_3_months', label: 'Post-Onboarding Review — 3 Months' },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardCheck size={18} className="text-blue-600" />
          <h3 className="text-base font-bold text-slate-900">HR Onboarding Checklist</h3>
        </div>
        <Button
          type="button"
          variant="secondary"
          icon={FileText}
          onClick={() => setIsCocOpen(true)}
        >
          Code of Conduct Form
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-slate-50/60"
          >
            <span className="text-sm font-medium text-slate-700">{item.label}</span>
            <select
              disabled={readOnly}
              value={checklist[item.key] || 'No'}
              onChange={(e) => handleToggle(item.key, e.target.value)}
              className="rounded-md border border-gray-300 bg-white px-2.5 py-1 text-sm"
            >
              <option value="Yes">Yes</option>
              <option value="No">No</option>
            </select>
          </div>
        ))}
      </div>

      {/* Separate Code of Conduct Form Modal */}
      {isCocOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h4 className="text-base font-bold text-slate-900">Code of Conduct Form</h4>
              <button type="button" onClick={() => setIsCocOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-5 overflow-y-auto">
              <div className="space-y-3">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Company Code of Conduct Policies
                </h5>
                <div className="space-y-2.5">
                  {CODE_OF_CONDUCT_POLICIES.map((policy, idx) => (
                    <div key={policy.title} className="p-3 rounded-lg border border-gray-200 bg-slate-50/60">
                      <p className="text-sm font-semibold text-slate-800">
                        {idx + 1}. {policy.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{policy.description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 pt-1">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={Boolean(cocState.acknowledged)}
                  onChange={(e) => setCocState((prev) => ({ ...prev, acknowledged: e.target.checked }))}
                  className="rounded border-gray-300 text-blue-600"
                />
                Employee has read and acknowledged all Company Code of Conduct policies above.
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Employee Name / Signature</label>
                  <input
                    type="text"
                    disabled={readOnly}
                    value={cocState.employee_signature}
                    onChange={(e) => setCocState((prev) => ({ ...prev, employee_signature: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Signed Date</label>
                  <input
                    type="date"
                    disabled={readOnly}
                    value={cocState.signed_date}
                    onChange={(e) => setCocState((prev) => ({ ...prev, signed_date: e.target.value }))}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  disabled={readOnly}
                  value={cocState.remarks}
                  onChange={(e) => setCocState((prev) => ({ ...prev, remarks: e.target.value }))}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-gray-200 bg-slate-50 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setIsCocOpen(false)}>
                Close
              </Button>
              {!readOnly && (
                <Button type="button" onClick={handleCocSave}>
                  Save Code of Conduct
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HROnboardingChecklist;
