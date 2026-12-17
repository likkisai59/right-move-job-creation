import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Users,
  CalendarCheck,
  LayoutGrid,
  ArrowRight,
  Network,
  Calendar,
  ShieldCheck,
  Info,
  Megaphone,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import { getCurrentEmployee } from '../api/authApi';

const BANNERS = [
  {
    tag: 'Company Update',
    title: 'Welcome to Right Move CRM',
    subtitle: 'Your central workspace for recruitment and HR operations.',
    eventTag: 'Upcoming Event',
    eventDate: '16',
    eventMonth: 'DEC',
    eventTitle: 'Quarterly HR & Ops Sync',
    eventRange: '16 Dec – 20 Dec 2026',
  },
  {
    tag: 'HR Announcement',
    title: 'HR Central is Now Live',
    subtitle: 'Manage employee master data, onboarding checklists, and exits in one place.',
    eventTag: 'Reminder',
    eventDate: '25',
    eventMonth: 'DEC',
    eventTitle: 'Year-End Holiday',
    eventRange: '25 Dec 2026',
  },
];

const HomePage = () => {
  const navigate = useNavigate();
  const employee = getCurrentEmployee() || {};
  const firstName = (employee.name || employee.first_name || 'User').split(' ')[0];
  const [bannerIdx, setBannerIdx] = useState(0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const mainModules = [
    {
      title: 'Jobs',
      description: 'Explore all job openings across the company.',
      cta: 'View Jobs',
      icon: Briefcase,
      gradient: 'from-blue-50 to-indigo-50 border-blue-100',
      iconBg: 'bg-blue-600 text-white',
      ctaColor: 'text-blue-600',
      path: '/jobs',
    },
    {
      title: 'Candidates',
      description: 'Access our talent pool and track candidates.',
      cta: 'View Candidates',
      icon: Users,
      gradient: 'from-purple-50 to-fuchsia-50 border-purple-100',
      iconBg: 'bg-purple-600 text-white',
      ctaColor: 'text-purple-600',
      path: '/candidates',
    },
    {
      title: 'RMEP',
      description: 'Your personal workspace for attendance, leave and more.',
      cta: 'Go to RMEP',
      icon: CalendarCheck,
      gradient: 'from-emerald-50 to-teal-50 border-emerald-100',
      iconBg: 'bg-emerald-600 text-white',
      ctaColor: 'text-emerald-600',
      path: '/attendance',
    },
    {
      title: 'HR Central',
      description: 'Manage employee data, HR activities and insights.',
      cta: 'Open HR Central',
      icon: LayoutGrid,
      gradient: 'from-amber-50 to-orange-50 border-amber-100',
      iconBg: 'bg-amber-500 text-white',
      ctaColor: 'text-amber-600',
      path: '/hr-central',
    },
  ];

  const resources = [
    {
      title: 'Company Hierarchy',
      description: 'View organisation structure and reporting managers.',
      cta: 'Explore',
      icon: Network,
      iconBg: 'bg-blue-50 text-blue-600',
      ctaColor: 'text-blue-600',
      path: '/employees',
    },
    {
      title: 'Company Calendar',
      description: 'Holidays, events, birthdays and optional leaves.',
      cta: 'View Calendar',
      icon: Calendar,
      iconBg: 'bg-emerald-50 text-emerald-600',
      ctaColor: 'text-emerald-600',
      path: '/attendance/leaves',
    },
    {
      title: 'HR Policies & NDA',
      description: 'Access company policies and NDA documents.',
      cta: 'View Policies',
      icon: ShieldCheck,
      iconBg: 'bg-purple-50 text-purple-600',
      ctaColor: 'text-purple-600',
      path: '/hr-policies',
    },
    {
      title: 'About Company',
      description: 'Know more about RIGHT MOVE – our vision, values and journey.',
      cta: 'Learn More',
      icon: Info,
      iconBg: 'bg-amber-50 text-amber-600',
      ctaColor: 'text-amber-600',
      path: '/about-company',
    },
  ];

  const banner = BANNERS[bannerIdx];

  return (
    <PageContainer>
      <div className="space-y-7">
        {/* Greeting Header */}
        <div className="rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-100 border border-blue-100 p-6">
          <h1 className="text-2xl font-bold text-slate-900">
            {greeting}, {firstName}!
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Welcome to RIGHT MOVE CRM. Your central workspace for recruitment and HR operations.
          </p>

          {/* Company Update & Upcoming Event Carousel */}
          <div className="mt-5 bg-white/90 backdrop-blur rounded-xl border border-blue-100 p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
            <button
              type="button"
              onClick={() => setBannerIdx((prev) => (prev - 1 + BANNERS.length) % BANNERS.length)}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hidden md:flex"
              aria-label="Previous"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="flex-1 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <Megaphone size={22} />
                </div>
                <div>
                  <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-600 text-white">
                    {banner.tag}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{banner.title}</h3>
                  <p className="text-xs text-slate-500">{banner.subtitle}</p>
                </div>
              </div>

              <div className="hidden md:block h-10 w-px bg-gray-200" />

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl border border-red-200 bg-red-50 flex flex-col items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-slate-900 leading-none">{banner.eventDate}</span>
                  <span className="text-[10px] font-semibold text-red-600 uppercase">{banner.eventMonth}</span>
                </div>
                <div>
                  <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-purple-600 text-white">
                    {banner.eventTag}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{banner.eventTitle}</h3>
                  <p className="text-xs text-slate-500">{banner.eventRange}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBannerIdx((prev) => (prev + 1) % BANNERS.length)}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hidden md:flex"
              aria-label="Next"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* Main Modules */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-l-4 border-blue-600 pl-2.5 mb-4">
            Main Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {mainModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  onClick={() => navigate(mod.path)}
                  className={`rounded-xl border bg-gradient-to-br ${mod.gradient} p-5 cursor-pointer hover:shadow-md transition-all flex flex-col justify-between`}
                >
                  <div>
                    <div className={`w-10 h-10 rounded-lg ${mod.iconBg} flex items-center justify-center mb-3`}>
                      <Icon size={20} />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{mod.title}</h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{mod.description}</p>
                  </div>
                  <div className={`mt-4 inline-flex items-center gap-1 text-xs font-semibold ${mod.ctaColor}`}>
                    {mod.cta} <ArrowRight size={14} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Company Resources */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-l-4 border-blue-600 pl-2.5 mb-1">
            Company Resources
          </h2>
          <p className="text-xs text-slate-500 mb-4 pl-3.5">
            Quick access to important company information
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {resources.map((res) => {
              const Icon = res.icon;
              return (
                <div
                  key={res.title}
                  onClick={() => navigate(res.path)}
                  className="bg-white rounded-xl border border-gray-200 p-4 cursor-pointer hover:border-blue-300 hover:shadow-sm transition-all flex items-start gap-3"
                >
                  <div className={`w-10 h-10 rounded-lg ${res.iconBg} flex items-center justify-center shrink-0`}>
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900">{res.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{res.description}</p>
                    <span className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${res.ctaColor}`}>
                      {res.cta} <ArrowRight size={12} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default HomePage;
