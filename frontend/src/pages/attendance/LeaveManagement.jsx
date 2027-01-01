import React, { useState, useEffect } from 'react';
import { ClipboardList, Plus, Clock, CheckCircle2, XCircle, Calendar, ShieldAlert, ChevronLeft, ChevronRight } from 'lucide-react';
import { applyLeave, getLeaveHistory, getLeaveConfig, selectOptionalHoliday } from '../../api/attendanceApi';
import { fetchHRCalendar } from '../../api/hrCalendarApi';
import { fetchLeaveTypes } from '../../api/leaveTypesApi';
import { formatDate } from '../../utils/formatters';
import { getCurrentEmployee } from '../../api/authApi';
import toast from 'react-hot-toast';

const LeaveManagement = () => {
  const [showForm, setShowForm] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [annualQuota, setAnnualQuota] = useState(0);
  const [monthlyQuota, setMonthlyQuota] = useState(0);
  const [holidays, setHolidays] = useState([]);
  const [optionalHolidays, setOptionalHolidays] = useState([]);
  const [maxOptionalHolidays, setMaxOptionalHolidays] = useState(2);
  const [pendingOptionalHolidays, setPendingOptionalHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rmCalendarEvents, setRmCalendarEvents] = useState([]);
  const [calDate, setCalDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [leaveTypes, setLeaveTypes] = useState([]);

  // Form states
  const [leaveType, setLeaveType] = useState('');
  const [sessionType, setSessionType] = useState('Full Day');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const employee = getCurrentEmployee();
  const employeeId = employee.id;

  const fetchLeavesAndConfig = async () => {
    if (!employeeId) return;
    setLoading(true);
    setError('');
    try {
      const [historyData, configData, typesData] = await Promise.all([
        getLeaveHistory(employeeId),
        getLeaveConfig(employeeId),
        fetchLeaveTypes({ active_only: true }).catch(() => [])
      ]);
      setLeaves(historyData || []);
      if (configData) {
        setAnnualQuota(configData.leaves ?? 0);
        setMonthlyQuota(configData.monthly_leaves ?? 0);
        setHolidays(configData.holidays || []);
        setOptionalHolidays(configData.optional_holidays || []);
        if (configData.max_optional_holidays) {
          setMaxOptionalHolidays(configData.max_optional_holidays);
        }
      }
      if (typesData) {
        // Exclude 'Half Day Leave' and only keep active types
        setLeaveTypes(typesData.filter(lt => lt.is_active && lt.name.toLowerCase() !== 'half day leave'));
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch leave details. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeavesAndConfig();
  }, [employeeId]);

  useEffect(() => {
    const allowedTypes = ['festival', 'event', 'fixed_leave', 'optional_leave'];
    fetchHRCalendar(calDate.year, calDate.month)
      .then((res) => {
        const data = res?.data || [];
        setRmCalendarEvents(data.filter((ev) => allowedTypes.includes(ev.event_type)));
        setOptionalHolidays(
          data
            .filter((ev) => ev.event_type === 'optional_leave')
            .map((ev) => ({ id: ev.id, name: ev.title, date: ev.event_date, is_selected: false }))
        );
      })
      .catch(() => setRmCalendarEvents([]));
  }, [calDate.year, calDate.month]);

  const calculateDays = (start, end) => {
    const s = new Date(start);
    const e = new Date(end);
    const diff = Math.abs(e - s);
    return Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1;
  };

  // Dynamic Quota Calculations based on approved leaves
  const approvedLeaves = leaves.filter(l => l.status === 'Approved');
  const totalApprovedDays = approvedLeaves.reduce((acc, leave) => {
    return acc + (leave.total_leaves !== undefined && leave.total_leaves !== null ? Number(leave.total_leaves) : calculateDays(leave.start_date, leave.end_date));
  }, 0);

  const approvedUnpaidLeaves = leaves.filter(l => l.status === 'Approved' && l.leave_type.toLowerCase().includes('unpaid'));
  const totalUnpaidLeaves = approvedUnpaidLeaves.reduce((acc, leave) => {
    return acc + (leave.total_leaves !== undefined && leave.total_leaves !== null ? Number(leave.total_leaves) : calculateDays(leave.start_date, leave.end_date));
  }, 0);

  const pendingLeavesCount = leaves.filter(l => l.status === 'Pending').length;
  const availableBalance = Math.max(0, annualQuota - totalApprovedDays);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!leaveType) {
      setError('Please select a leave type.');
      return;
    }
    if (!startDate || (!endDate && sessionType === 'Full Day')) {
      setError('Start date and end date are required.');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (startDate < todayStr) {
      setError('Past dates are not allowed. Please select today or a future date.');
      return;
    }

    const effectiveEndDate = (sessionType === 'First Half' || sessionType === 'Second Half') ? startDate : endDate;
    const requestedDays = (sessionType === 'First Half' || sessionType === 'Second Half')
      ? 0.5
      : calculateDays(startDate, effectiveEndDate);

    if (new Date(startDate) > new Date(effectiveEndDate)) {
      setError('Start date cannot be after end date.');
      return;
    }

    // Quota validation for Paid Leave
    if (leaveType === 'Paid Leave') {
      if (availableBalance <= 0) {
        setError('You have only 0 Paid Leaves available. Please select Unpaid Leave or Casual Leave.');
        return;
      }
      if (availableBalance === 0.5 && sessionType === 'Full Day') {
        setError('You have only 0.5 Paid Leave available. Please select First Half or Second Half.');
        return;
      }
      if (requestedDays > availableBalance) {
        setError(`You have only ${availableBalance} leave${availableBalance === 1 ? '' : 's'} available.`);
        return;
      }
    }

    // Check if any date in the applied range is a holiday
    const start = new Date(startDate);
    const end = new Date(effectiveEndDate);
    const holidayDates = holidays.map(h => h.date);

    let current = new Date(start);
    let hasHoliday = false;

    while (current <= end) {
      const yyyy = current.getFullYear();
      const mm = String(current.getMonth() + 1).padStart(2, '0');
      const dd = String(current.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;

      if (holidayDates.includes(dateStr)) {
        hasHoliday = true;
        break;
      }
      current.setDate(current.getDate() + 1);
    }

    if (hasHoliday) {
      setError('Applied date is a holiday');
      return;
    }

    setError('');
    setSuccessMsg('');

    try {
      const payload = {
        employee_id: employeeId,
        leave_type: leaveType,
        session_type: sessionType,
        start_date: startDate,
        end_date: effectiveEndDate,
        reason: reason || null
      };
      await applyLeave(payload);
      setSuccessMsg('Leave application submitted successfully!');
      setShowForm(false);

      // Reset form
      setLeaveType('');
      setSessionType('Full Day');
      setStartDate('');
      setEndDate('');
      setReason('');

      // Refresh details
      fetchLeavesAndConfig();

      // Clear success banner after 4s
      setTimeout(() => {
        setSuccessMsg('');
      }, 4000);
    } catch (err) {
      console.error(err);
      setError('Failed to submit leave application. Please check details and try again.');
    }
  };

  const toggleOptionalHoliday = (holidayId) => {
    setPendingOptionalHolidays(prev => {
      if (prev.includes(holidayId)) {
        return prev.filter(id => id !== holidayId);
      }
      const alreadyApproved = optionalHolidays.filter(oh => oh.is_selected).length;
      if (alreadyApproved + prev.length >= maxOptionalHolidays) {
        toast.error(`You can select a maximum of ${maxOptionalHolidays} optional holidays per year.`);
        return prev;
      }
      return [...prev, holidayId];
    });
  };

  const handleSubmitOptionalHolidays = async () => {
    if (pendingOptionalHolidays.length === 0) return;
    if (!window.confirm("Are you sure? Once submitted, you cannot change these optional holidays.")) return;
    
    try {
      setLoading(true);
      await Promise.all(pendingOptionalHolidays.map(id => selectOptionalHoliday(id, employeeId)));
      toast.success('Optional holidays saved successfully.');
      setPendingOptionalHolidays([]);
      await fetchLeavesAndConfig();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save optional holidays.');
    } finally {
      setLoading(false);
    }
  };

  const statusColors = {
    'Approved': 'bg-emerald-50 text-emerald-600 border-emerald-100',
    'Pending': 'bg-amber-50 text-amber-600 border-amber-100',
    'Rejected': 'bg-rose-50 text-rose-600 border-rose-100',
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">

      {/* Banners */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl flex items-center gap-3 animate-slide-down shadow-sm">
          <CheckCircle2 className="text-emerald-500 shrink-0" size={20} />
          <span className="text-sm font-semibold">{successMsg}</span>
        </div>
      )}

      {error && !showForm && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-center gap-3 animate-slide-down shadow-sm">
          <ShieldAlert className="text-rose-500 shrink-0" size={20} />
          <span className="text-sm font-semibold">{error}</span>
        </div>
      )}

      {/* Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Monthly Quota', val: monthlyQuota, color: 'blue' },
          { label: 'Leaves Taken (Approved)', val: approvedLeaves.length, color: 'rose' },
          { label: 'Total Unpaid Leaves', val: totalUnpaidLeaves, color: 'red' },
          { label: 'Pending Requests', val: pendingLeavesCount, color: 'amber' },
          { label: 'Available Balance', val: availableBalance, color: 'emerald' },
        ].map(item => (
          <div key={item.label} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 flex flex-col justify-between">
            <div>
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-widest mb-1">{item.label}</p>
              <p className={`text-2xl font-black text-${item.color}-600`}>{item.val}</p>
            </div>
            {item.label === 'Available Balance' && (
              <div className="mt-2 pt-2 border-t border-gray-100 text-[11px] font-semibold text-gray-500 flex items-center justify-between">
                <span>Monthly Quota:</span>
                <span className="font-bold text-blue-600">{monthlyQuota} / mo</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <ClipboardList size={20} className="text-blue-600" />
          Leave Requests
        </h2>
        <button
          onClick={() => {
            setShowForm(!showForm);
            setError('');
          }}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all text-sm"
        >
          <Plus size={18} />
          {showForm ? 'Close Form' : 'Apply for Leave'}
        </button>
      </div>

      {showForm && (
        <div className="bg-white p-8 rounded-xl shadow-sm border border-blue-100 animate-slide-down">
          <h3 className="text-lg font-bold text-gray-800 mb-6">New Leave Application</h3>
          {error && (
            <div className="mb-5 p-4 bg-rose-50 border border-rose-100 text-rose-700 rounded-xl flex items-center gap-2.5 text-sm font-semibold animate-shake shadow-sm">
              <ShieldAlert className="shrink-0 text-rose-500" size={18} />
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => {
                    const selected = e.target.value;
                    setLeaveType(selected);
                    if (selected === 'Paid Leave' && availableBalance === 0.5 && sessionType === 'Full Day') {
                      setSessionType('First Half');
                    }
                  }}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold text-gray-700"
                >
                  {(() => {
                    const todayStr = new Date().toISOString().split('T')[0];
                    const effEnd = (sessionType === 'First Half' || sessionType === 'Second Half') ? startDate : endDate;
                    const reqDays = (sessionType === 'First Half' || sessionType === 'Second Half') ? 0.5 : (startDate && effEnd ? calculateDays(startDate, effEnd) : 0);
                    const isExceeded = reqDays > 0 && reqDays > availableBalance;
                    return (
                      <>
                        <option value="" disabled>Select</option>
                        <option value="Paid Leave" disabled={availableBalance <= 0 || isExceeded}>
                          Paid Leave {availableBalance <= 0 ? '(0 Leaves Available)' : (isExceeded ? `(Limit: Only ${availableBalance} Available)` : `(Balance: ${availableBalance})`)}
                        </option>
                      </>
                    );
                  })()}
                  <option value="Unpaid Leave">Unpaid Leave</option>
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Optional Leave">Optional Leave</option>
                </select>
              </div>
              
              {/* Session Type (Full Day, First Half, Second Half) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Select Session</label>
                  {leaveType === 'Paid Leave' && availableBalance === 0.5 && (
                    <span className="text-[11px] font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Quota 0.5 only — Full Day disabled
                    </span>
                  )}
                </div>
                <div className="flex gap-3">
                  <label className={`flex items-center gap-2 cursor-pointer p-3 bg-gray-50 border rounded-xl flex-1 transition-all ${
                    leaveType === 'Paid Leave' && availableBalance === 0.5
                      ? 'opacity-40 cursor-not-allowed border-gray-200 bg-gray-100'
                      : sessionType === 'Full Day' ? 'border-blue-500 bg-blue-50/40 text-blue-700 font-bold' : 'border-gray-200 hover:border-blue-300'
                  }`}>
                    <input 
                      type="radio" 
                      name="sessionType" 
                      value="Full Day" 
                      disabled={leaveType === 'Paid Leave' && availableBalance === 0.5}
                      checked={sessionType === 'Full Day'}
                      onChange={(e) => setSessionType(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span className="font-semibold text-sm">Full Day</span>
                  </label>
                  <label className={`flex items-center gap-2 cursor-pointer p-3 bg-gray-50 border rounded-xl flex-1 transition-all ${
                    sessionType === 'First Half' ? 'border-blue-500 bg-blue-50/40 text-blue-700 font-bold' : 'border-gray-200 hover:border-blue-300'
                  }`}>
                    <input 
                      type="radio" 
                      name="sessionType" 
                      value="First Half" 
                      checked={sessionType === 'First Half'}
                      onChange={(e) => setSessionType(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span className="font-semibold text-sm">First Half</span>
                  </label>
                  <label className={`flex items-center gap-2 cursor-pointer p-3 bg-gray-50 border rounded-xl flex-1 transition-all ${
                    sessionType === 'Second Half' ? 'border-blue-500 bg-blue-50/40 text-blue-700 font-bold' : 'border-gray-200 hover:border-blue-300'
                  }`}>
                    <input 
                      type="radio" 
                      name="sessionType" 
                      value="Second Half" 
                      checked={sessionType === 'Second Half'}
                      onChange={(e) => setSessionType(e.target.value)}
                      className="text-blue-600 focus:ring-blue-500 w-4 h-4"
                    />
                    <span className="font-semibold text-sm">Second Half</span>
                  </label>
                </div>
              </div>

              {sessionType === 'Full Day' ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">Start Date</label>
                    <input
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 font-medium text-gray-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">End Date</label>
                    <input
                      type="date"
                      min={startDate || new Date().toISOString().split('T')[0]}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 font-medium text-gray-700"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">Date</label>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setEndDate(e.target.value);
                    }}
                    required
                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 font-medium text-gray-700"
                  />
                </div>
              )}
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide">Reason</label>
                <textarea
                  rows="4"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 text-gray-700"
                  placeholder="Please specify your reason..."
                />
              </div>
              <button type="submit" className="w-full py-4 bg-gray-800 text-white font-bold rounded-xl hover:bg-gray-900 transition-all shadow-md">
                Submit Application
              </button>
            </div>
          </form>
        </div>
      )}

      {/* History Table */}
      {loading ? (
        <div className="bg-white p-12 rounded-xl border border-gray-100 flex flex-col items-center justify-center gap-2 shadow-sm min-h-[200px]">
          <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-bold text-gray-400">Loading history...</span>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
              <ClipboardList size={18} className="text-blue-600" />
              Leave Applications History
            </h3>
          </div>
          {leaves.length === 0 ? (
            <div className="p-10 text-center text-gray-400 text-sm font-medium">
              No leave history records found.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Type</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Duration</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest text-right">Approved By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {leaves.map((leave) => (
                  <tr key={leave.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-5">
                      <p className="font-bold text-gray-700">
                        {leave.leave_type} {leave.session_type && <span className="text-xs text-gray-500 font-normal">({leave.session_type})</span>}
                      </p>
                      <p className="text-[10px] text-gray-400 font-medium truncate max-w-[250px]">{leave.reason}</p>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-gray-600">{formatDate(leave.start_date)}</span>
                        <span className="text-[10px] text-gray-400">to {formatDate(leave.end_date)} ({calculateDays(leave.start_date, leave.end_date)} {calculateDays(leave.start_date, leave.end_date) === 1 ? 'day' : 'days'})</span>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${statusColors[leave.status]}`}>
                          {leave.status}
                        </span>
                        {leave.status === 'Rejected' && leave.rejection_reason && (
                          <span className="text-[10px] text-red-500 font-semibold max-w-[150px]">
                            Reason: {leave.rejection_reason}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <p className="text-sm font-bold text-gray-500">{leave.approved_by || '-'}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Holiday Calendar (Company Calendar: Events/Festivals, Fixed & Optional Leaves only) */}
      {!loading && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                <Calendar size={18} className="text-blue-600" />
                Holiday Calendar
              </h3>
              <span className="text-[10px] text-gray-400 font-medium">
                Events / Festivals, Fixed &amp; Optional Leaves
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCalDate((prev) =>
                    prev.month === 1
                      ? { year: prev.year - 1, month: 12 }
                      : { year: prev.year, month: prev.month - 1 }
                  )
                }
                className="p-1.5 rounded-lg border border-gray-200 hover:bg-white text-gray-600"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="text-xs font-bold text-gray-700 min-w-[110px] text-center">
                {new Date(calDate.year, calDate.month - 1).toLocaleString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                type="button"
                onClick={() =>
                  setCalDate((prev) =>
                    prev.month === 12
                      ? { year: prev.year + 1, month: 1 }
                      : { year: prev.year, month: prev.month + 1 }
                  )
                }
                className="p-1.5 rounded-lg border border-gray-200 hover:bg-white text-gray-600"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {rmCalendarEvents.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs font-semibold">
              No events, festivals, or leaves scheduled for this month.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-gray-500 text-[10px] font-bold uppercase tracking-widest">
                    <th className="px-6 py-3">Holiday / Event</th>
                    <th className="px-6 py-3">Type</th>
                    <th className="px-6 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {rmCalendarEvents.map((ev, idx) => {
                    const typeLabels = {
                      festival: { label: 'Festival', cls: 'bg-purple-50 text-purple-700 border-purple-200' },
                      event: { label: 'Event', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
                      fixed_leave: { label: 'Fixed Leave', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
                      optional_leave: { label: 'Optional Leave', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
                    };
                    const badge = typeLabels[ev.event_type] || typeLabels.event;
                    return (
                      <tr key={ev.id || idx} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <p className="font-bold text-gray-700 text-sm">{ev.title}</p>
                          {ev.description && (
                            <p className="text-xs text-gray-400 mt-0.5">{ev.description}</p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <p className="text-xs font-bold text-gray-500">
                            {formatDate(ev.event_date)}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Optional Holiday List (read-only) */}
      {!loading && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-violet-50/50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
              <Calendar size={18} className="text-violet-500" />
              Optional Holidays
            </h3>
            <span className="text-[10px] text-gray-400 font-medium">Organization optional holidays</span>
          </div>

          {optionalHolidays.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs font-semibold">
              No optional holidays configured yet.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-gray-500 text-[10px] font-bold uppercase tracking-widest">
                    <th className="px-6 py-3">Holiday Name</th>
                    <th className="px-6 py-3">Description</th>
                    <th className="px-6 py-3 text-center">Date</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {optionalHolidays.map((h, idx) => {
                    const isPast = new Date(h.date) < new Date(new Date().setHours(0,0,0,0));
                    const isAlreadySelected = h.is_selected;
                    const isPendingSelected = pendingOptionalHolidays.includes(h.id);
                    const selectedCount = optionalHolidays.filter(oh => oh.is_selected).length + pendingOptionalHolidays.length;
                    const canSelectMore = selectedCount < maxOptionalHolidays;

                    return (
                      <tr key={h.id || idx} className={`hover:bg-violet-50/30 transition-colors ${isPast && !isAlreadySelected ? 'opacity-60' : ''}`}>
                        <td className="px-6 py-4">
                          <p className="font-bold text-gray-700 text-sm">{h.name}</p>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-xs text-gray-400">{h.description || '—'}</p>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <p className="text-xs font-bold text-gray-500">
                            {formatDate(h.date)}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {isAlreadySelected ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-600 text-xs font-bold border border-emerald-100">
                              <CheckCircle2 size={12} /> Approved
                            </span>
                          ) : isPast ? (
                            <span className="text-xs text-gray-400 font-medium cursor-not-allowed" title="This date has already passed">
                              Expired
                            </span>
                          ) : (
                            <label className="flex items-center justify-end gap-2 cursor-pointer">
                              <input 
                                type="checkbox"
                                className="w-4 h-4 text-violet-600 rounded border-gray-300 focus:ring-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                checked={isPendingSelected}
                                disabled={!isPendingSelected && !canSelectMore}
                                onChange={() => toggleOptionalHoliday(h.id)}
                              />
                              <span className="text-xs font-semibold text-gray-600">Select</span>
                            </label>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            {optionalHolidays.some(h => !h.is_selected && new Date(h.date) >= new Date(new Date().setHours(0,0,0,0))) && (
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500">
                  Selected: {optionalHolidays.filter(oh => oh.is_selected).length + pendingOptionalHolidays.length} / {maxOptionalHolidays}
                </span>
                <button
                  onClick={handleSubmitOptionalHolidays}
                  disabled={pendingOptionalHolidays.length === 0}
                  className="px-5 py-2 bg-violet-600 text-white rounded-lg text-sm font-bold shadow-sm hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  Submit Selections
                </button>
              </div>
            )}
          </>
          )}
        </div>
      )}

    </div>
  );
};

export default LeaveManagement;
