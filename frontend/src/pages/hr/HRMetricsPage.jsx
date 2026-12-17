import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ArrowLeft,
  Users,
  LogOut,
  UserPlus,
  UserCheck,
  TrendingUp,
} from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import { fetchHRMetrics } from '../../api/hrMetricsApi';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const HRMetricsPage = () => {
  const navigate = useNavigate();
  const now = new Date();

  const [periodType, setPeriodType] = useState('month'); // month | quarter | year
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [quarter, setQuarter] = useState(Math.ceil((now.getMonth() + 1) / 3));
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchHRMetrics({ period_type: periodType, year, month, quarter });
        setMetrics(res.data || null);
      } catch (err) {
        console.error('Failed to load HR Metrics:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [periodType, year, month, quarter]);

  const hc = metrics?.headcount || {};
  const ex = metrics?.exit_data || {};
  const ob = metrics?.onboarding || {};
  const og = metrics?.ongoing || {};

  const maxTenure = Math.max(1, ...Object.values(og.tenure_buckets || { a: 1 }));
  const maxTrend = Math.max(1, ...(hc.trend || []).map((t) => t.count));

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border border-blue-100 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
              <BarChart3 size={28} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">HR Metrics &amp; Analysis</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Monitor workforce trends and HR performance
              </p>
            </div>
          </div>

          {/* Uniform Back Button + Reporting Period Selector */}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/hr-central')}>
              Back
            </Button>

            <div className="flex items-center gap-2 bg-white rounded-xl border border-blue-200 px-3 py-1.5 shadow-sm">
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value)}
                className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none"
              >
                <option value="month">Month-wise</option>
                <option value="quarter">Quarterly</option>
                <option value="year">Year-wise</option>
              </select>

              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="text-xs font-semibold text-slate-700 bg-transparent border-l border-gray-200 pl-2 focus:outline-none"
              >
                {[2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>

              {periodType === 'month' && (
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="text-xs font-semibold text-blue-600 bg-transparent border-l border-gray-200 pl-2 focus:outline-none"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>{m}</option>
                  ))}
                </select>
              )}

              {periodType === 'quarter' && (
                <select
                  value={quarter}
                  onChange={(e) => setQuarter(Number(e.target.value))}
                  className="text-xs font-semibold text-blue-600 bg-transparent border-l border-gray-200 pl-2 focus:outline-none"
                >
                  <option value={1}>Q1 (Jan–Mar)</option>
                  <option value={2}>Q2 (Apr–Jun)</option>
                  <option value={3}>Q3 (Jul–Sep)</option>
                  <option value={4}>Q4 (Oct–Dec)</option>
                </select>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-sm text-gray-500">
            Loading HR metrics...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3.2.1 HEADCOUNT */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Headcount</h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Opening', val: hc.opening ?? 0, cls: 'bg-blue-50 text-blue-700' },
                  { label: 'Closing', val: hc.closing ?? 0, cls: 'bg-indigo-50 text-indigo-700' },
                  { label: 'Average', val: hc.average ?? 0, cls: 'bg-purple-50 text-purple-700' },
                  {
                    label: 'Net Change',
                    val: `${(hc.net_change || 0) >= 0 ? '+' : ''}${hc.net_change ?? 0}`,
                    cls: 'bg-emerald-50 text-emerald-700',
                  },
                  {
                    label: 'Net Change %',
                    val: `${(hc.net_change_pct || 0) >= 0 ? '+' : ''}${hc.net_change_pct ?? 0}%`,
                    cls: 'bg-amber-50 text-amber-700',
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className={`rounded-xl p-3 text-center ${kpi.cls}`}>
                    <div className="text-[11px] font-medium opacity-80">{kpi.label}</div>
                    <div className="text-lg font-bold mt-1">{kpi.val}</div>
                  </div>
                ))}
              </div>

              {/* Monthly Trend Bars */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-3">
                  <TrendingUp size={14} className="text-blue-600" /> Monthly Headcount Trend
                </div>
                <div className="grid grid-cols-6 gap-2 items-end h-28 pt-4">
                  {(hc.trend || []).map((t) => (
                    <div key={t.label} className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold text-slate-700">{t.count}</span>
                      <div
                        className="w-full max-w-[32px] bg-blue-500 rounded-t-md transition-all"
                        style={{ height: `${Math.max(8, (t.count / maxTrend) * 64)}px` }}
                      />
                      <span className="text-[11px] text-slate-500">{t.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 3.2.2 EXIT DATA */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
              <div className="flex items-center gap-2">
                <LogOut size={18} className="text-purple-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Exit Data</h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl p-3.5 bg-purple-50 text-purple-800 text-center">
                  <div className="text-xs font-medium">Total Exits</div>
                  <div className="text-2xl font-bold mt-1">{ex.total_exits ?? 0}</div>
                </div>
                <div className="rounded-xl p-3.5 bg-rose-50 text-rose-800 text-center">
                  <div className="text-xs font-medium">Overall Attrition</div>
                  <div className="text-2xl font-bold mt-1">{ex.attrition_pct ?? 0}%</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-bold text-slate-700">Exit Types</div>
                  {Object.keys(ex.exit_types || {}).length === 0 ? (
                    <p className="text-slate-400">No exits in this period</p>
                  ) : (
                    Object.entries(ex.exit_types).map(([k, v]) => (
                      <div key={k} className="flex justify-between text-slate-600">
                        <span>{k}</span>
                        <span className="font-bold text-slate-800">{v}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-slate-700">Early Attrition Breakdown</div>
                  {Object.entries(ex.early_attrition || {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-slate-600">
                      <span>{k}</span>
                      <span className="font-bold text-slate-800">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-xs space-y-1.5 border-t border-gray-100 pt-3">
                <div className="font-bold text-slate-700">Reasons for Leaving</div>
                {Object.keys(ex.reasons || {}).length === 0 ? (
                  <p className="text-slate-400">No exit reasons recorded</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(ex.reasons).map(([k, v]) => (
                      <div key={k} className="flex justify-between text-slate-600 bg-slate-50 px-2.5 py-1 rounded">
                        <span className="truncate">{k}</span>
                        <span className="font-bold text-slate-800">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3.2.3 ONBOARDING */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
              <div className="flex items-center gap-2">
                <UserPlus size={18} className="text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Onboarding</h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Offered Candidates', val: ob.offered_candidates ?? 0, cls: 'bg-blue-50 text-blue-700' },
                  { label: 'Offered Drop', val: ob.offered_drop ?? 0, cls: 'bg-rose-50 text-rose-700' },
                  { label: 'New Joiners', val: ob.new_joiners ?? 0, cls: 'bg-emerald-50 text-emerald-700' },
                  { label: 'Rehires', val: ob.rehires ?? 0, cls: 'bg-amber-50 text-amber-700' },
                  { label: 'Joining Next Month', val: ob.offered_next_month ?? 0, cls: 'bg-indigo-50 text-indigo-700' },
                  { label: 'Offer vs Joining', val: `${ob.offer_vs_joining_ratio ?? 0}%`, cls: 'bg-purple-50 text-purple-700' },
                ].map((kpi) => (
                  <div key={kpi.label} className={`rounded-xl p-3 text-center ${kpi.cls}`}>
                    <div className="text-[11px] font-medium opacity-80">{kpi.label}</div>
                    <div className="text-lg font-bold mt-1">{kpi.val}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3.2.4 ONGOING EMPLOYEES */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck size={18} className="text-amber-600" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Ongoing Employees</h2>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                  Stability Index: {og.stability_index ?? 0}%
                </span>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-600 mb-3">Tenure Distribution</div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 items-end h-32 pt-4">
                  {Object.entries(og.tenure_buckets || {}).map(([bucket, count]) => (
                    <div key={bucket} className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-bold text-slate-700">{count}</span>
                      <div
                        className="w-full max-w-[26px] bg-blue-600 rounded-t-md transition-all"
                        style={{ height: `${Math.max(6, (count / maxTenure) * 68)}px` }}
                      />
                      <span className="text-[10px] text-slate-500 text-center leading-tight">{bucket}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default HRMetricsPage;
