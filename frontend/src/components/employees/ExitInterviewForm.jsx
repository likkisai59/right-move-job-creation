import React from 'react';

const RadioGroup = ({ label, options, value, onChange }) => (
  <div className="space-y-1.5">
    {label && <p className="text-xs font-semibold text-slate-700">{label}</p>}
    <div className="flex flex-wrap gap-3">
      {options.map((opt) => (
        <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="radio"
            checked={value === opt}
            onChange={() => onChange(opt)}
            className="text-blue-600 focus:ring-blue-500"
          />
          {opt}
        </label>
      ))}
    </div>
  </div>
);

const CheckboxGroup = ({ label, options, values = [], onChange }) => {
  const toggle = (opt) => {
    const next = values.includes(opt) ? values.filter((v) => v !== opt) : [...values, opt];
    onChange(next);
  };
  return (
    <div className="space-y-1.5">
      {label && <p className="text-xs font-semibold text-slate-700">{label}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        {options.map((opt) => (
          <label key={opt} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={values.includes(opt)}
              onChange={() => toggle(opt)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            {opt}
          </label>
        ))}
      </div>
    </div>
  );
};

const SectionHeader = ({ title, subtitle }) => (
  <div className="border-b border-slate-200 pb-1.5 mb-3">
    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">{title}</h4>
    {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
  </div>
);

const ExitInterviewForm = ({ employee, exitDetails, value = {}, onChange }) => {
  const set = (key, val) => onChange({ ...value, [key]: val });

  const empName = employee ? `${employee.firstName || ''} ${employee.lastName || ''}`.trim() : '';

  return (
    <div className="space-y-6 text-sm">
      {/* 1. EMPLOYEE DETAILS */}
      <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-4">
        <SectionHeader title="1. Employee Details" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500">Employee Name:</span>{' '}
            <span className="font-semibold text-slate-800">{empName || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500">Employee ID:</span>{' '}
            <span className="font-semibold text-slate-800">{employee?.employeeId || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500">Designation / Role:</span>{' '}
            <span className="font-semibold text-slate-800">{employee?.designation || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500">Department / Team:</span>{' '}
            <span className="font-semibold text-slate-800">{employee?.assignedBusinessUnit || employee?.department || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500">Date of Joining:</span>{' '}
            <span className="font-semibold text-slate-800">{employee?.dateOfJoining || '-'}</span>
          </div>
          <div>
            <span className="text-slate-500">Last Working Day:</span>{' '}
            <span className="font-semibold text-slate-800">{exitDetails?.last_working_date || employee?.lastWorkingDate || new Date().toISOString().split('T')[0]}</span>
          </div>
          <div>
            <span className="text-slate-500">Reporting Manager:</span>{' '}
            <span className="font-semibold text-slate-800">{exitDetails?.reporting_manager_at_exit || '-'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Interview Date:</span>
            <input
              type="date"
              value={value.interview_date || ''}
              onChange={(e) => set('interview_date', e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 2. REASON FOR LEAVING */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-4">
        <SectionHeader title="2. Reason for Leaving" />
        <CheckboxGroup
          label="1. What is your primary reason for leaving the company?"
          options={[
            'Better Job Opportunity',
            'Higher Studies',
            'Relocation',
            'Salary / Compensation Issue',
            'Lack of Career Growth',
            'Work Environment',
            'Manager / Reporting Issues',
            'Role Mismatch',
            'Work Pressure / Workload',
            'Personal Reasons',
            'Health Reasons',
            'Other',
          ]}
          values={value.primary_reasons || []}
          onChange={(v) => set('primary_reasons', v)}
        />
        {(value.primary_reasons || []).includes('Other') && (
          <input
            type="text"
            placeholder="Specify other reason..."
            value={value.primary_reason_other || ''}
            onChange={(e) => set('primary_reason_other', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        )}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            2. What is the main reason behind your decision to leave? (Brief explanation)
          </label>
          <textarea
            rows={2}
            value={value.main_reason_explanation || ''}
            onChange={(e) => set('main_reason_explanation', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <RadioGroup
          label="3. Did you explore the possibility of discussing your concerns with HR or your reporting manager before deciding to leave?"
          options={['Yes', 'No']}
          value={value.discussed_concerns || ''}
          onChange={(v) => set('discussed_concerns', v)}
        />
        {value.discussed_concerns === 'Yes' && (
          <input
            type="text"
            placeholder="If yes, please share the outcome..."
            value={value.discussed_concerns_outcome || ''}
            onChange={(e) => set('discussed_concerns_outcome', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        )}
      </div>

      {/* 3. EMPLOYEE EXPERIENCE & SATISFACTION */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-4">
        <SectionHeader
          title="3. Employee Experience & Satisfaction"
          subtitle="Please rate your experience with RIGHT MOVE during your employment."
        />
        <RadioGroup
          label="1. Overall Work Experience"
          options={['Excellent', 'Good', 'Average', 'Poor']}
          value={value.overall_experience || ''}
          onChange={(v) => set('overall_experience', v)}
        />
        <RadioGroup
          label="2. Job Satisfaction"
          options={['Very Satisfied', 'Satisfied', 'Neutral', 'Not Satisfied']}
          value={value.job_satisfaction || ''}
          onChange={(v) => set('job_satisfaction', v)}
        />
        <RadioGroup
          label="3. Role & Responsibilities — Were your job responsibilities and expectations clearly communicated?"
          options={['Yes', 'No', 'Partially']}
          value={value.role_clarity || ''}
          onChange={(v) => set('role_clarity', v)}
        />
        <RadioGroup
          label="4. Career Growth & Learning Opportunities"
          options={['Excellent', 'Good', 'Average', 'Poor']}
          value={value.career_growth || ''}
          onChange={(v) => set('career_growth', v)}
        />
        <div className="space-y-2">
          <RadioGroup
            label="5. Manager Support — Did you receive adequate support and guidance from your reporting manager?"
            options={['Yes', 'No', 'Sometimes']}
            value={value.manager_support || ''}
            onChange={(v) => set('manager_support', v)}
          />
          <input
            type="text"
            placeholder="Details..."
            value={value.manager_support_details || ''}
            onChange={(e) => set('manager_support_details', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            6. Feedback for Reporting Manager
          </label>
          <textarea
            rows={2}
            value={value.management_feedback || ''}
            onChange={(e) => set('management_feedback', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div className="space-y-2">
          <RadioGroup
            label="7. Company Work Environment"
            options={['Positive', 'Neutral', 'Negative']}
            value={value.work_environment || ''}
            onChange={(v) => set('work_environment', v)}
          />
          <input
            type="text"
            placeholder="Details..."
            value={value.work_environment_feedback || ''}
            onChange={(e) => set('work_environment_feedback', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div className="space-y-2">
          <RadioGroup
            label="8. Employee Recognition & Value — Did you feel valued and appreciated for your contributions?"
            options={['Yes', 'No', 'Sometimes']}
            value={value.recognition || ''}
            onChange={(v) => set('recognition', v)}
          />
          <input
            type="text"
            placeholder="Details..."
            value={value.recognition_details || ''}
            onChange={(e) => set('recognition_details', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <RadioGroup
          label="9. Work-Life Balance"
          options={['Excellent', 'Good', 'Average', 'Poor']}
          value={value.work_life_balance || ''}
          onChange={(v) => set('work_life_balance', v)}
        />
        <div className="space-y-2">
          <RadioGroup
            label="10. Communication & HR Support — Were your queries, concerns and requests addressed appropriately by the HR team?"
            options={['Yes', 'No', 'Sometimes']}
            value={value.hr_support || ''}
            onChange={(v) => set('hr_support', v)}
          />
          <input
            type="text"
            placeholder="Details..."
            value={value.hr_support_details || ''}
            onChange={(e) => set('hr_support_details', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* 4. COMPANY PROPERTY & ASSET SATISFACTION */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-4">
        <SectionHeader title="4. Company Property & Asset Satisfaction" />
        <RadioGroup
          label="1. How satisfied were you with the company-provided resources and facilities?"
          options={['Very Satisfied', 'Satisfied', 'Neutral', 'Not Satisfied']}
          value={value.resource_satisfaction || ''}
          onChange={(v) => set('resource_satisfaction', v)}
        />
        <RadioGroup
          label="2. Were the resources and equipment provided adequate to perform your job effectively?"
          options={['Yes', 'No', 'Partially']}
          value={value.resources_adequate || ''}
          onChange={(v) => set('resources_adequate', v)}
        />
        <RadioGroup
          label="3. How would you rate the condition and maintenance of company-provided assets?"
          options={['Excellent', 'Good', 'Average', 'Poor']}
          value={value.asset_condition || ''}
          onChange={(v) => set('asset_condition', v)}
        />
        <div className="space-y-2">
          <RadioGroup
            label="4. Were there any issues related to company assets, infrastructure or workplace facilities?"
            options={['Yes', 'No']}
            value={value.asset_issues || ''}
            onChange={(v) => set('asset_issues', v)}
          />
          {value.asset_issues === 'Yes' && (
            <input
              type="text"
              placeholder="If yes, please specify..."
              value={value.asset_issues_details || ''}
              onChange={(e) => set('asset_issues_details', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          )}
        </div>
        <RadioGroup
          label="5. Have you returned all company-provided assets?"
          options={['Yes', 'No', 'Not Applicable']}
          value={value.assets_returned || ''}
          onChange={(v) => set('assets_returned', v)}
        />
        <CheckboxGroup
          label="6. Asset Return Details (To be verified by HR / Admin / IT)"
          options={[
            'Laptop / Desktop',
            'Charger / Accessories',
            'Headphones / Mouse / Keyboard',
            'ID Card',
            'Access Card / Keys',
            'Documents / Files',
            'Other',
          ]}
          values={value.returned_assets_list || []}
          onChange={(v) => set('returned_assets_list', v)}
        />
        {(value.returned_assets_list || []).includes('Other') && (
          <input
            type="text"
            placeholder="Specify other asset..."
            value={value.returned_assets_other || ''}
            onChange={(e) => set('returned_assets_other', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        )}
        <input
          type="text"
          placeholder="Pending Asset Return / Remarks..."
          value={value.pending_asset_remarks || ''}
          onChange={(e) => set('pending_asset_remarks', e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
      </div>

      {/* 5. ISSUES & CONCERNS */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-4">
        <SectionHeader title="5. Issues & Concerns" />
        <CheckboxGroup
          label="1. Did you experience any of the following during your employment?"
          options={[
            'Harassment',
            'Discrimination',
            'Unfair Treatment',
            'Workplace Conflicts',
            'Lack of Management Support',
            'None',
            'Other',
          ]}
          values={value.issues_experienced || []}
          onChange={(v) => set('issues_experienced', v)}
        />
        {(value.issues_experienced || []).includes('Other') && (
          <input
            type="text"
            placeholder="Specify other issue..."
            value={value.issues_other || ''}
            onChange={(e) => set('issues_other', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        )}
        <RadioGroup
          label="2. If you faced any concerns, were they addressed appropriately?"
          options={['Yes', 'No', 'Partially', 'Not Applicable']}
          value={value.concerns_addressed || ''}
          onChange={(v) => set('concerns_addressed', v)}
        />
        <textarea
          rows={2}
          placeholder="Details (Optional)..."
          value={value.concerns_details || ''}
          onChange={(e) => set('concerns_details', e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Note: Any POSH-related concerns disclosed during the exit interview must be handled confidentially through the appropriate ICC process.
        </p>
      </div>

      {/* 6. RETENTION & FUTURE ASSOCIATION */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-4">
        <SectionHeader title="6. Retention & Future Association" />
        <div className="space-y-2">
          <RadioGroup
            label="1. Could the company have done anything differently to retain you?"
            options={['Yes', 'No']}
            value={value.could_retain || ''}
            onChange={(v) => set('could_retain', v)}
          />
          {value.could_retain === 'Yes' && (
            <input
              type="text"
              placeholder="If yes, please specify..."
              value={value.could_retain_details || ''}
              onChange={(e) => set('could_retain_details', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          )}
        </div>
        <RadioGroup
          label="2. Would you have reconsidered your resignation if the identified concerns had been addressed?"
          options={['Yes', 'No', 'Maybe']}
          value={value.reconsider_resignation || ''}
          onChange={(v) => set('reconsider_resignation', v)}
        />
        <RadioGroup
          label="3. Would you consider rejoining RIGHT MOVE in the future?"
          options={['Yes', 'No', 'Maybe']}
          value={value.consider_rejoining || ''}
          onChange={(v) => set('consider_rejoining', v)}
        />
        <RadioGroup
          label="4. Would you recommend RIGHT MOVE as a workplace to others?"
          options={['Yes', 'No', 'Maybe']}
          value={value.recommend_company || ''}
          onChange={(v) => set('recommend_company', v)}
        />
      </div>

      {/* 7. GENERAL FEEDBACK & SUGGESTIONS */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-3">
        <SectionHeader title="7. General Feedback & Suggestions" />
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            1. What did you like the most about working with RIGHT MOVE?
          </label>
          <textarea
            rows={2}
            value={value.liked_most || ''}
            onChange={(e) => set('liked_most', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            2. What areas do you feel require improvement?
          </label>
          <textarea
            rows={2}
            value={value.areas_for_improvement || ''}
            onChange={(e) => set('areas_for_improvement', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            3. Any suggestions for improving employee experience, policies, management or workplace culture?
          </label>
          <textarea
            rows={2}
            value={value.suggestions || ''}
            onChange={(e) => set('suggestions', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            4. Any additional comments or feedback you would like to share?
          </label>
          <textarea
            rows={2}
            value={value.additional_comments || ''}
            onChange={(e) => set('additional_comments', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* 8. HR OBSERVATIONS & INTERNAL RECORD */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-3">
        <SectionHeader
          title="8. HR Observations & Internal Record"
          subtitle="To be completed by the HR representative conducting the exit interview."
        />
        {[
          { key: 'hr_key_discussion', label: 'Key Discussion Points' },
          { key: 'hr_primary_reason', label: 'Primary Reason for Leaving' },
          { key: 'hr_concerns_identified', label: 'Employee Concerns Identified' },
          { key: 'hr_retention_opportunity', label: 'Retention Opportunity' },
          { key: 'hr_observations', label: 'HR Observations' },
          { key: 'hr_action_required', label: 'Action Required / Follow-up' },
        ].map((item) => (
          <div key={item.key}>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{item.label}</label>
            <input
              type="text"
              value={value[item.key] || ''}
              onChange={(e) => set(item.key, e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        ))}
        <RadioGroup
          label="Retention Assessment"
          options={['Retention Possible', 'Retention Not Possible', 'Employee Not Interested in Retention Discussion']}
          value={value.hr_retention_assessment || ''}
          onChange={(v) => set('hr_retention_assessment', v)}
        />
        <RadioGroup
          label="Rehire Eligibility (HR Assessment)"
          options={['Eligible', 'Not Eligible', 'To Be Reviewed']}
          value={value.hr_rehire_eligibility || ''}
          onChange={(v) => set('hr_rehire_eligibility', v)}
        />
      </div>

      {/* 9. FINAL CLEARANCE & ACKNOWLEDGEMENT */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-3">
        <SectionHeader title="9. Final Clearance & Acknowledgement" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <RadioGroup
            label="Company Assets Returned"
            options={['Yes', 'No', 'N/A']}
            value={value.clearance_assets_returned || ''}
            onChange={(v) => set('clearance_assets_returned', v)}
          />
          <RadioGroup
            label="ID Card Returned"
            options={['Yes', 'No', 'N/A']}
            value={value.clearance_id_card || ''}
            onChange={(v) => set('clearance_id_card', v)}
          />
          <RadioGroup
            label="Data / Documents Handover"
            options={['Completed', 'Pending']}
            value={value.clearance_data_handover || ''}
            onChange={(v) => set('clearance_data_handover', v)}
          />
          <RadioGroup
            label="Knowledge Transfer"
            options={['Completed', 'Pending']}
            value={value.clearance_kt || ''}
            onChange={(v) => set('clearance_kt', v)}
          />
          <RadioGroup
            label="Department Clearance"
            options={['Completed', 'Pending']}
            value={value.clearance_dept || ''}
            onChange={(v) => set('clearance_dept', v)}
          />
          <RadioGroup
            label="HR Clearance"
            options={['Completed', 'Pending']}
            value={value.clearance_hr || ''}
            onChange={(v) => set('clearance_hr', v)}
          />
          <RadioGroup
            label="Admin / IT Clearance"
            options={['Completed', 'Pending']}
            value={value.clearance_admin_it || ''}
            onChange={(v) => set('clearance_admin_it', v)}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Employee Remarks</label>
          <textarea
            rows={2}
            value={value.employee_remarks || ''}
            onChange={(e) => set('employee_remarks', e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Employee Signature</label>
            <input
              type="text"
              value={value.employee_signature || ''}
              onChange={(e) => set('employee_signature', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Conducted By</label>
            <input
              type="text"
              value={value.interview_taken_by || ''}
              onChange={(e) => set('interview_taken_by', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExitInterviewForm;
