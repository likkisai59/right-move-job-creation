import React, { useState } from 'react';
import { ClipboardCheck, FileText, X } from 'lucide-react';
import Button from '../common/Button';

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

  let checklist = DEFAULT_CHECKLIST;
  try {
    if (checklistValue) {
      checklist = { ...DEFAULT_CHECKLIST, ...(typeof checklistValue === 'string' ? JSON.parse(checklistValue) : checklistValue) };
    }
  } catch {
    checklist = DEFAULT_CHECKLIST;
  }

  let coc = { acknowledged: false, employee_signature: '', signed_date: '', remarks: '' };
  try {
    if (cocValue) {
      coc = { ...coc, ...(typeof cocValue === 'string' ? JSON.parse(cocValue) : cocValue) };
    }
  } catch {
    // keep default
  }

  const handleToggle = (key, val) => {
    if (readOnly) return;
    const updated = { ...checklist, [key]: val };
    onChecklistChange(JSON.stringify(updated));
  };

  const handleCocSave = (e) => {
    e.preventDefault();
    onCocChange(JSON.stringify(coc));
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
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between bg-slate-50">
              <h4 className="text-base font-bold text-slate-900">Code of Conduct Form</h4>
              <button type="button" onClick={() => setIsCocOpen(false)} className="text-gray-500 hover:text-gray-700">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={Boolean(coc.acknowledged)}
                  onChange={(e) => {
                    coc = { ...coc, acknowledged: e.target.checked };
                    onCocChange(JSON.stringify(coc));
                  }}
                  className="rounded border-gray-300 text-blue-600"
                />
                Employee has read and acknowledged the Company Code of Conduct.
              </label>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee Name / Signature</label>
                <input
                  type="text"
                  disabled={readOnly}
                  defaultValue={coc.employee_signature}
                  onChange={(e) => {
                    coc = { ...coc, employee_signature: e.target.value };
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Signed Date</label>
                <input
                  type="date"
                  disabled={readOnly}
                  defaultValue={coc.signed_date}
                  onChange={(e) => {
                    coc = { ...coc, signed_date: e.target.value };
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea
                  rows={2}
                  disabled={readOnly}
                  defaultValue={coc.remarks}
                  onChange={(e) => {
                    coc = { ...coc, remarks: e.target.value };
                  }}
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
