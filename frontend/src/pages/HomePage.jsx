import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Users,
  CalendarCheck,
  LayoutGrid,
  Building2,
  ShieldCheck,
  ArrowRight,
  Network,
  Calendar,
  Info,
  Megaphone,
  ChevronLeft,
  ChevronRight,
  Cake,
  PartyPopper,
} from 'lucide-react';
import PageContainer from '../components/layout/PageContainer';
import { getCurrentEmployee, checkPermission, hasNavPermission } from '../api/authApi';
import { fetchHRCalendar } from '../api/hrCalendarApi';
import { fetchEmployees } from '../api/employeesApi';
import { getSecureMediaUrl } from '../utils/mediaUtils';

const MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const HomePage = () => {
  const navigate = useNavigate();
  const employee = getCurrentEmployee() || {};
  const firstName = (employee.name || employee.first_name || 'User').split(' ')[0];
  const [bannerIdx, setBannerIdx] = useState(0);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 16 ? 'Good Afternoon' : 'Good Evening';

  const [calendarEvents, setCalendarEvents] = useState([]);
  const [employeesList, setEmployeesList] = useState([]);

  // ── Rotating banner: upcoming events/holidays + DOJ/DOB anniversaries ──
  const banners = useMemo(() => {
    const today = new Date();
    const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const items = [];

    calendarEvents.forEach((ev) => {
      if (!ev.event_date) return;
      const d = new Date(ev.event_date + 'T00:00:00');
      const titleLower = (ev.title || '').toLowerCase();
      const isDobOrDoj = /\b(dob|doj|birthday|anniversary)\b/.test(titleLower);

      if (isDobOrDoj && d.getTime() !== todayStart.getTime()) {
        return;
      }

      if (d >= todayStart && d <= monthEnd && items.length < 12) {
        let tag = ev.event_type === 'fixed_leave' || ev.event_type === 'optional_leave' ? 'Holiday' : ev.event_type === 'festival' ? 'Festival' : 'Upcoming Event';
        let photo = null;
        if (isDobOrDoj) {
          tag = titleLower.includes('dob') || titleLower.includes('birthday') ? 'Birthday' : 'Work Anniversary';
          const matchedEmp = employeesList.find((emp) => {
            const fullName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim().toLowerCase();
            return fullName && titleLower.includes(fullName);
          });
          if (matchedEmp) {
            photo = matchedEmp.photoUrl || matchedEmp.profile_photo || matchedEmp.profilePhoto || matchedEmp.photo_url || matchedEmp.photo || null;
          }
        }
        items.push({
          tag,
          title: ev.title,
          subtitle: ev.description || '',
          photo,
          eventDate: String(d.getDate()).padStart(2, '0'),
          eventMonth: MONTHS_SHORT[d.getMonth()],
          eventRange: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`,
          accent: isDobOrDoj ? (tag === 'Birthday' ? 'rose' : 'blue') : 'purple',
        });
      }
    });

    // DOJ / DOB display for today only (do not show future DOB or DOJ as upcoming events)
    employeesList.forEach((emp) => {
      if (emp.status !== 'Active') return;
      const name = `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
      const photo = emp.photoUrl || emp.profile_photo || emp.profilePhoto || emp.photo_url || emp.photo || null;
      if (emp.dateOfJoining) {
        const doj = new Date(emp.dateOfJoining + 'T00:00:00');
        const anniv = new Date(today.getFullYear(), doj.getMonth(), doj.getDate());
        if (anniv.getTime() === todayStart.getTime()) {
          const years = anniv.getFullYear() - doj.getFullYear();
          items.push({
            tag: 'Work Anniversary',
            title: `${name} — ${years} year${years === 1 ? '' : 's'} at RIGHT MOVE`,
            subtitle: `Date of Joining: ${emp.dateOfJoining}`,
            photo,
            eventDate: String(anniv.getDate()).padStart(2, '0'),
            eventMonth: MONTHS_SHORT[anniv.getMonth()],
            eventRange: `${anniv.getDate()} ${MONTHS_SHORT[anniv.getMonth()]} ${anniv.getFullYear()}`,
            accent: 'blue',
          });
        }
      }
      if (emp.dateOfBirth) {
        const dob = new Date(emp.dateOfBirth + 'T00:00:00');
        const bday = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
        if (bday.getTime() === todayStart.getTime()) {
          items.push({
            tag: 'Birthday',
            title: `Happy Birthday ${name}!`,
            subtitle: '',
            photo,
            eventDate: String(bday.getDate()).padStart(2, '0'),
            eventMonth: MONTHS_SHORT[bday.getMonth()],
            eventRange: `${bday.getDate()} ${MONTHS_SHORT[bday.getMonth()]} ${bday.getFullYear()}`,
            accent: 'rose',
          });
        }
      }
    });

    return items.slice(0, 12);
  }, [calendarEvents, employeesList]);

  useEffect(() => {
    const now = new Date();
    fetchHRCalendar(now.getFullYear(), now.getMonth() + 1)
      .then((res) => setCalendarEvents(res?.data || []))
      .catch(() => { });
    fetchEmployees({ status: 'Active' })
      .then((res) => setEmployeesList(res?.data || []))
      .catch(() => { });
  }, []);

  // Auto-rotate the banner every 6 seconds
  useEffect(() => {
    if (banners.length <= 1) return undefined;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const showFallbackBanner = banners.length === 0;
  const activeBanners = showFallbackBanner
    ? [{
      tag: 'Company Update',
      title: 'Welcome to Right Move CRM',
      subtitle: 'Your central workspace for recruitment and HR operations.',
      eventDate: String(new Date().getDate()).padStart(2, '0'),
      eventMonth: MONTHS_SHORT[new Date().getMonth()],
      eventTitle: 'Have a great day at work!',
      eventRange: `${new Date().getDate()} ${MONTHS_SHORT[new Date().getMonth()]} ${new Date().getFullYear()}`,
    }]
    : banners;
  const banner = activeBanners[Math.min(bannerIdx, activeBanners.length - 1)];

  const canAdminCentral = checkPermission('view_admin_central');

  // Modules — quick access cards filtered by user's system_role
  const mainModules = [
    {
      title: 'Home',
      navLabel: 'Home',
      description: 'Access company information and resources and more.',
      cta: 'Go to Home',
      icon: LayoutGrid,
      gradient: 'from-slate-50 to-blue-50 border-slate-100',
      iconBg: 'bg-slate-700 text-white',
      ctaColor: 'text-slate-700',
      path: '/home',
    },
    {
      title: 'Organisation',
      navLabel: 'Organizations',
      description: 'View and manage organization structure and information.',
      cta: 'Go to Organisation',
      icon: Building2,
      gradient: 'from-cyan-50 to-sky-50 border-cyan-100',
      iconBg: 'bg-cyan-600 text-white',
      ctaColor: 'text-cyan-600',
      path: '/organizations',
    },
    {
      title: 'Jobs',
      navLabel: 'Jobs',
      description: 'Explore all job openings across the company.',
      cta: 'Go to Jobs',
      icon: Briefcase,
      gradient: 'from-blue-50 to-indigo-50 border-blue-100',
      iconBg: 'bg-blue-600 text-white',
      ctaColor: 'text-blue-600',
      path: '/jobs',
    },
    {
      title: 'Candidate',
      navLabel: 'Candidates',
      description: 'Track and manage candidates, interviews and pipeline.',
      cta: 'Go to Candidate',
      icon: Users,
      gradient: 'from-purple-50 to-fuchsia-50 border-purple-100',
      iconBg: 'bg-purple-600 text-white',
      ctaColor: 'text-purple-600',
      path: '/candidates',
    },
    {
      title: 'RMEP',
      navLabel: 'RMEP',
      description: 'Access your personal workspace for leave and services.',
      cta: 'Go to RMEP',
      icon: CalendarCheck,
      gradient: 'from-emerald-50 to-teal-50 border-emerald-100',
      iconBg: 'bg-emerald-600 text-white',
      ctaColor: 'text-emerald-600',
      path: '/attendance/portal',
    },
    {
      title: 'Admin Central',
      navLabel: 'Admin Central',
      description: 'Manage employee data, tickets, inventory and reports.',
      cta: 'Go to Admin Central',
      icon: ShieldCheck,
      gradient: 'from-rose-50 to-red-50 border-rose-100',
      iconBg: 'bg-rose-600 text-white',
      ctaColor: 'text-rose-600',
      path: '/admin-central',
    },
    {
      title: 'HR Central',
      navLabel: 'HR Central',
      description: 'Manage employees, HR calendar, policies and HR operations.',
      cta: 'Go to HR Central',
      icon: Users,
      gradient: 'from-indigo-50 to-blue-50 border-indigo-100',
      iconBg: 'bg-indigo-600 text-white',
      ctaColor: 'text-indigo-600',
      path: '/hr-central',
    },
  ].filter((mod) => hasNavPermission(mod.navLabel));

  const resources = [
    {
      title: 'About RM',
      description: 'Company information, vision and mission.',
      cta: 'Learn More',
      icon: Info,
      iconBg: 'bg-amber-50 text-amber-600',
      ctaColor: 'text-amber-600',
      path: '/about-company',
    },
    {
      title: 'RM Family',
      description: 'The RIGHT MOVE organisation hierarchy.',
      cta: 'Explore',
      icon: Network,
      iconBg: 'bg-blue-50 text-blue-600',
      ctaColor: 'text-blue-600',
      path: '/rm-family',
    },
    {
      title: 'RM Policies & NDA',
      description: 'Access company policies and NDA documents.',
      cta: 'View Policies',
      icon: ShieldCheck,
      iconBg: 'bg-purple-50 text-purple-600',
      ctaColor: 'text-purple-600',
      path: '/hr-policies',
    },
    {
      title: 'Company Calendar',
      description: 'Holidays, events, birthdays and optional leaves.',
      cta: 'View Calendar',
      icon: Calendar,
      iconBg: 'bg-emerald-50 text-emerald-600',
      ctaColor: 'text-emerald-600',
      path: '/company-calendar',
    },
  ];

  const accentStyles = {
    purple: { tag: 'bg-purple-600 text-white', icon: Megaphone, iconWrap: 'bg-purple-100 text-purple-600' },
    blue: { tag: 'bg-blue-600 text-white', icon: PartyPopper, iconWrap: 'bg-blue-100 text-blue-600' },
    rose: { tag: 'bg-rose-600 text-white', icon: Cake, iconWrap: 'bg-rose-100 text-rose-600' },
  };
  const accent = accentStyles[banner.accent] || accentStyles.purple;
  const AccentIcon = accent.icon;

  return (
    <PageContainer>
      <div className="space-y-7">
        {/* Greeting Header */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-100 border border-blue-100 p-6">
          {/* Decorative RIGHT MOVE logo (top-right) */}
          <div className="absolute right-6 top-4 hidden lg:flex items-center opacity-90 pointer-events-none">
            <div className="bg-white/95 rounded-lg px-4 py-2 shadow-md flex items-center justify-center">
              <span className="text-lg font-black tracking-tight leading-none">
                <span className="text-[#0088FF]">RIGHT </span>
                <span className="text-black">MOVE</span>
              </span>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-slate-900 relative">
            {greeting}, {firstName}!
          </h1>
          <p className="text-sm text-slate-600 mt-1 relative max-w-xl">
            Welcome to RIGHT MOVE CRM. Your central workspace for recruitment and HR operations.
          </p>

          {/* Rotating banner — upcoming events, holidays, DOJ & DOB highlights */}
          <div className="mt-5 bg-white/90 backdrop-blur rounded-xl border border-blue-100 p-4 flex flex-col md:flex-row items-center justify-between gap-4 shadow-sm">
            <button
              type="button"
              onClick={() => setBannerIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hidden md:flex"
              aria-label="Previous"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="flex-1 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
              <div className="flex items-center gap-3">
                {banner.photo ? (
                  <img
                    src={getSecureMediaUrl(banner.photo)}
                    alt={banner.title}
                    className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-200"
                  />
                ) : (
                  <div className={`w-11 h-11 rounded-xl ${accent.iconWrap} flex items-center justify-center shrink-0`}>
                    <AccentIcon size={22} />
                  </div>
                )}
                <div>
                  <span className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${accent.tag}`}>
                    {banner.tag}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{banner.title}</h3>
                  {banner.subtitle && <p className="text-xs text-slate-500">{banner.subtitle}</p>}
                </div>
              </div>

              <div className="hidden md:block h-10 w-px bg-gray-200" />

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl border border-red-200 bg-red-50 flex flex-col items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-slate-900 leading-none">{banner.eventDate}</span>
                  <span className="text-[10px] font-semibold text-red-600 uppercase">{banner.eventMonth}</span>
                </div>
                <div>
                  <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-red-500 text-white">
                    Save the Date
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1">{banner.eventTitle || banner.eventRange}</h3>
                  <p className="text-xs text-slate-500">{banner.eventRange}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBannerIdx((prev) => (prev + 1) % activeBanners.length)}
              className="p-1.5 rounded-full hover:bg-slate-100 text-slate-500 hidden md:flex"
              aria-label="Next"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Carousel dots */}
          {activeBanners.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-3">
              {activeBanners.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setBannerIdx(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${i === bannerIdx ? 'w-5 bg-blue-600' : 'w-1.5 bg-slate-300 hover:bg-slate-400'}`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Admin Modules */}
        <div>
          <h2 className="text-base font-bold text-slate-900 border-l-4 border-blue-600 pl-2.5 mb-4">
            Admin Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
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
