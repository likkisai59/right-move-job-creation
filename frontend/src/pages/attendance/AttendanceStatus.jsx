import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { getAttendanceHistory, getLeaveConfig } from '../../api/attendanceApi';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

const STATUS_CONFIG = {
  P:  { label: 'Present',  short: 'P', bg: 'bg-emerald-50',  text: 'text-emerald-700', border: 'border-emerald-200' },
  A:  { label: 'Absent',   short: 'A', bg: 'bg-red-50',      text: 'text-red-700',     border: 'border-red-200'     },
  L:  { label: 'Leave',    short: 'L', bg: 'bg-amber-50',    text: 'text-amber-700',   border: 'border-amber-200'   },
  H:  { label: 'Holiday',  short: 'H', bg: 'bg-rose-50',     text: 'text-rose-700',    border: 'border-rose-200'    },
  WO: { label: 'Weekend',  short: '—', bg: 'bg-gray-50',     text: 'text-gray-300',    border: 'border-gray-100'    },
  FT: { label: 'Future',   short: '',  bg: 'bg-white',       text: 'text-gray-200',    border: 'border-gray-100'    },
};

import { getCurrentEmployee } from '../../api/authApi';

// ── Range helpers for Monthly / Weekly / Yearly filters (doc 5.2) ──
const startOfWeek = (d) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = (day === 0 ? -6 : 1 - day); // Monday as first day
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

const AttendanceStatus = () => {
  const now = new Date();
  const [viewMode, setViewMode] = useState('month'); // month | week | year
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [weekStart, setWeekStart] = useState(startOfWeek(now));
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [holidaysList, setHolidaysList] = useState([]);
  const [loading, setLoading] = useState(true);

  const employee = getCurrentEmployee();

  useEffect(() => {
    const fetchHistory = async () => {
      if (!employee.id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [historyData, configData] = await Promise.all([
          getAttendanceHistory(employee.id),
          getLeaveConfig(employee.id).catch(err => {
            console.error("Failed to load leave config/holidays", err);
            return { holidays: [] };
          })
        ]);
        setAttendanceRecords(historyData || []);
        setHolidaysList(configData?.holidays || []);
      } catch (err) {
        console.error("Error fetching attendance data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [employee.id]);

  // ── Navigation per view mode ──
  const goToPrev = () => {
    if (viewMode === 'month') {
      if (month === 0) { setMonth(11); setYear(y => y - 1); }
      else setMonth(m => m - 1);
    } else if (viewMode === 'week') {
      setWeekStart(ws => new Date(ws.getTime() - 7 * 24 * 60 * 60 * 1000));
    } else {
      setYear(y => y - 1);
    }
  };
  const goToNext = () => {
    if (viewMode === 'month') {
      if (month === 11) { setMonth(0); setYear(y => y + 1); }
      else setMonth(m => m + 1);
    } else if (viewMode === 'week') {
      setWeekStart(ws => new Date(ws.getTime() + 7 * 24 * 60 * 60 * 1000));
    } else {
      setYear(y => y + 1);
    }
  };

  const periodLabel = viewMode === 'month'
    ? `${MONTHS[month]} ${year}`
    : viewMode === 'week'
      ? `${weekStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} – ${new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`
      : `${year}`;

  // ── Records within the selected period ──
  const recordsInRange = attendanceRecords.filter(rec => {
    if (!rec.attendance_date) return false;
    const d = new Date(rec.attendance_date + 'T00:00:00');
    if (viewMode === 'month') {
      return d.getMonth() === month && d.getFullYear() === year;
    }
    if (viewMode === 'week') {
      const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000);
      weekEnd.setHours(23, 59, 59, 999);
      return d >= weekStart && d <= weekEnd;
    }
    return d.getFullYear() === year;
  });

  // Summary counts (punch-in/punch-out & late marks come from biometric data)
  const summary = recordsInRange.reduce((acc, rec) => {
    const statuses = [rec.first_half_status, rec.second_half_status].filter(Boolean);
    statuses.forEach(s => {
      const key = STATUS_CONFIG[s] ? s : null;
      if (key) acc[key] = (acc[key] || 0) + 1;
    });
    return acc;
  }, {});

  // Year view: monthly breakdown
  const monthlyBreakdown = viewMode === 'year'
    ? Array.from({ length: 12 }, (_, m) => {
        const rows = attendanceRecords.filter(rec => {
          if (!rec.attendance_date) return false;
          const d = new Date(rec.attendance_date + 'T00:00:00');
          return d.getFullYear() === year && d.getMonth() === m;
        });
        const present = rows.filter(r => r.first_half_status === 'P' || r.second_half_status === 'P').length;
        const absent = rows.filter(r => r.first_half_status === 'A' || r.second_half_status === 'A').length;
        const leave = rows.filter(r => r.first_half_status === 'L' || r.second_half_status === 'L').length;
        return { month: MONTHS[m], present, absent, leave, records: rows.length };
      })
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Attendance Status</h1>

        {/* Monthly / Weekly / Yearly filters */}
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-white border border-gray-200 rounded-xl overflow-hidden">
            {['month', 'week', 'year'].map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-2 text-xs font-bold capitalize transition-colors ${
                  viewMode === mode ? 'bg-blue-600 text-white' : 'text-gray-500 hover:bg-gray-50'
                }`}
              >
                {mode === 'month' ? 'Monthly' : mode === 'week' ? 'Weekly' : 'Yearly'}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <button onClick={goToPrev} className="p-2 hover:bg-gray-50 transition-colors border-r border-gray-100">
              <ChevronLeft size={18} />
            </button>
            <span className="px-4 py-2 text-sm font-bold text-gray-700 min-w-[170px] text-center">
              {periodLabel}
            </span>
            <button onClick={goToNext} className="p-2 hover:bg-gray-50 transition-colors border-l border-gray-100">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Attendance calendar hidden — attendance is marked via company biometric system */}
      {/*
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        Calendar Grid (commented out — biometric handles attendance marking)
      </div>
      */}

      {/* Records summary for the selected period (read-only) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">Records — {periodLabel}</h3>
          <span className="text-xs text-slate-400 font-semibold">{recordsInRange.length} record{recordsInRange.length !== 1 ? 's' : ''}</span>
        </div>

        {viewMode === 'year' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                  <th className="py-2 px-3">Month</th>
                  <th className="py-2 px-3">Present</th>
                  <th className="py-2 px-3">Absent</th>
                  <th className="py-2 px-3">Leave</th>
                  <th className="py-2 px-3">Total Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {monthlyBreakdown.map(row => (
                  <tr key={row.month}>
                    <td className="py-2 px-3 font-medium text-slate-700">{row.month}</td>
                    <td className="py-2 px-3 text-emerald-700 font-semibold">{row.present}</td>
                    <td className="py-2 px-3 text-red-700 font-semibold">{row.absent}</td>
                    <td className="py-2 px-3 text-amber-700 font-semibold">{row.leave}</td>
                    <td className="py-2 px-3 text-slate-500">{row.records}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : recordsInRange.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">No attendance records for this period.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 mb-4">
              {Object.entries(summary).map(([key, count]) => {
                const cfg = STATUS_CONFIG[key];
                return (
                  <span key={key} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.bg} ${cfg.text} ${cfg.border}`}>
                    {cfg.short} {cfg.label}: {count}
                  </span>
                );
              })}
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="sticky top-0 bg-white">
                  <tr className="bg-slate-50 border-b border-gray-200 text-xs font-bold text-slate-600 uppercase">
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">First Half</th>
                    <th className="py-2 px-3">Second Half</th>
                    <th className="py-2 px-3">Punch In</th>
                    <th className="py-2 px-3">Punch Out</th>
                    <th className="py-2 px-3">Late Mark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[...recordsInRange].sort((a, b) => (b.attendance_date || '').localeCompare(a.attendance_date || '')).map(rec => (
                    <tr key={rec.attendance_date}>
                      <td className="py-2 px-3 font-medium text-slate-700">{rec.attendance_date}</td>
                      <td className="py-2 px-3 text-slate-600">{STATUS_CONFIG[rec.first_half_status]?.label || rec.first_half_status || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{STATUS_CONFIG[rec.second_half_status]?.label || rec.second_half_status || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{rec.punch_in_time || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{rec.punch_out_time || '—'}</td>
                      <td className="py-2 px-3">
                        {rec.late_mark === 'Yes' ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">Late</span>
                        ) : rec.late_mark === 'No' ? (
                          <span className="text-slate-400 text-xs">On time</span>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 text-center">
        <CalendarDays size={40} className="mx-auto text-blue-200 mb-3" />
        <p className="text-gray-700 font-bold">Attendance is recorded via Biometric</p>
        <p className="text-gray-400 text-sm mt-1">
          Your attendance — including punch-in and punch-out details and late marks — is automatically tracked through the company biometric system.
        </p>
        <p className="mt-4 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 inline-block">
          Note: Data generated through the biometric system will be considered final.
        </p>
      </div>

    </div>
  );
};

export default AttendanceStatus;
