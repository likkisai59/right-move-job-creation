import React, { useState, useEffect } from 'react';
import { MessageSquareText } from 'lucide-react';
import Button from '../common/Button';
import { updateEmployee } from '../../api/employeesApi';

const REVIEW_TABS = [
  {
    key: 'review_10_days_answers',
    label: 'Review - 10 Days',
    questions: [
      'How has your experience been so far at RIGHT MOVE?',
      'Are you comfortable with your work and the responsibilities given to you?',
      'Are you finding it easy to understand your work and daily tasks?',
      'How has your experience been with your team members?',
      'Are you comfortable approaching your manager or team whenever you need help?',
      'Is everything going as you expected when you joined?',
      'Have you faced any difficulties or challenges since joining?',
      'Is there anything you feel you need more help or guidance with?',
      'What is one thing you really like about working here?',
      'Is there anything you would like us to improve or do differently?',
      'How was your joining experience?',
      'Have you settled in comfortably?',
      'Is there anything you wish someone had explained to you on your first day?',
    ],
  },
  {
    key: 'review_1_month_answers',
    label: 'Review - 1 Month',
    questions: [
      'How has your experience been so far at RIGHT MOVE?',
      'Are you comfortable with your work and the responsibilities given to you?',
      'Are you finding it easy to understand your work and daily tasks?',
      'How has your experience been with your team members?',
      'Are you comfortable approaching your manager or team whenever you need help?',
      'Is everything going as you expected when you joined?',
      'Have you faced any difficulties or challenges since joining?',
      'Is there anything you feel you need more help or guidance with?',
      'What is one thing you really like about working here?',
      'Is there anything you would like us to improve or do differently?',
      'Do you feel more confident about your work now?',
      'Is your daily work going smoothly?',
      'Is there anything you are still finding difficult?',
    ],
  },
  {
    key: 'review_3_months_answers',
    label: 'Review - 3 Months',
    questions: [
      'How has your experience been so far at RIGHT MOVE?',
      'Are you comfortable with your work and the responsibilities given to you?',
      'Are you finding it easy to understand your work and daily tasks?',
      'How has your experience been with your team members?',
      'Are you comfortable approaching your manager or team whenever you need help?',
      'Is everything going as you expected when you joined?',
      'Have you faced any difficulties or challenges since joining?',
      'Is there anything you feel you need more help or guidance with?',
      'What is one thing you really like about working here?',
      'Is there anything you would like us to improve or do differently?',
      "Now that you've spent a month here, how do you feel about your decision to join us?",
      'Do you feel you are learning and growing here?',
      'What would make your experience even better?',
    ],
  },
];

const parseChecklistJson = (val) => {
  if (!val) return {};
  try {
    return typeof val === 'string' ? JSON.parse(val) : { ...val };
  } catch {
    return {};
  }
};

const EmployeeReviewsModal = ({ employee, onClose, onSuccess }) => {
  const [activeTab, setActiveTab] = useState(REVIEW_TABS[0].key);
  const [checklistData, setChecklistData] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (employee) {
      setChecklistData(parseChecklistJson(employee.onboarding_checklist));
    }
  }, [employee]);

  if (!employee) return null;

  const currentTab = REVIEW_TABS.find((t) => t.key === activeTab) || REVIEW_TABS[0];
  const currentAnswers = checklistData[currentTab.key] || {};

  const handleAnswerChange = (qIndex, value) => {
    setChecklistData((prev) => ({
      ...prev,
      [currentTab.key]: {
        ...(prev[currentTab.key] || {}),
        [`q_${qIndex}`]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateEmployee(employee.id, {
        onboarding_checklist: JSON.stringify(checklistData),
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to save reviews:', err);
      alert('Failed to save reviews. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <MessageSquareText size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">
                Reviews — {employee.firstName} {employee.lastName}
              </h3>
              <p className="text-xs text-gray-500">{employee.employeeId}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-sm font-semibold px-2 py-1"
          >
            Close
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-gray-200 flex gap-2 bg-slate-50/70">
          {REVIEW_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-indigo-600 text-indigo-600 bg-white'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Questions */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {currentTab.questions.map((question, idx) => (
            <div key={idx} className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-800">
                {idx + 1}. {question}
              </label>
              <textarea
                rows={2}
                value={currentAnswers[`q_${idx}`] || ''}
                onChange={(e) => handleAnswerChange(idx, e.target.value)}
                placeholder="Enter response..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
              />
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Reviews'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EmployeeReviewsModal;
