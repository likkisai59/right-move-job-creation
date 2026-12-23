import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Calendar, ClipboardList, BarChart3, ArrowRight, Ticket } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';

const HRCentralPage = () => {
  const navigate = useNavigate();

  const cards = [
    {
      title: 'Employee Data',
      description: 'View, edit and manage employee records',
      icon: Users,
      iconBg: 'bg-blue-50 text-blue-600',
      path: '/employees',
      badge: null,
    },
    {
      title: 'HR Calendar',
      description: 'Track important events and activities',
      icon: Calendar,
      iconBg: 'bg-blue-50 text-blue-600',
      path: '/hr-central/calendar',
      badge: null,
    },
    {
      title: 'To-Do List',
      description: 'View your pending tasks',
      icon: ClipboardList,
      iconBg: 'bg-blue-50 text-blue-600',
      path: '/hr-central/todo',
      badge: null,
    },
    {
      title: 'HR Metrics & Analysis',
      description: 'Get insights on HR data and reports',
      icon: BarChart3,
      iconBg: 'bg-indigo-50 text-indigo-600',
      path: '/hr-central/metrics',
      badge: null,
    },
    {
      title: 'Tickets',
      description: 'Manage raised tickets, update status and add comments',
      icon: Ticket,
      iconBg: 'bg-rose-50 text-rose-600',
      path: '/hr-central/tickets',
      badge: null,
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-blue-100 border border-blue-100 p-6 flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
            <Users size={34} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">HR Central</h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage your HR operations, track key metrics and stay updated.
            </p>
          </div>
        </div>

        {/* 4-Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {cards.map((card) => {
            const Icon = card.icon;
            const isActive = Boolean(card.path);
            return (
              <div
                key={card.title}
                onClick={() => isActive && navigate(card.path)}
                className={`bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between transition-all ${
                  isActive
                    ? 'cursor-pointer hover:border-blue-300 hover:shadow-md'
                    : 'opacity-80 cursor-default'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                    <Icon size={26} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900">{card.title}</h2>
                      {card.badge && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-0.5">{card.description}</p>
                  </div>
                </div>
                <ArrowRight
                  size={18}
                  className={isActive ? 'text-blue-600' : 'text-gray-300'}
                />
              </div>
            );
          })}
        </div>
      </div>
    </PageContainer>
  );
};

export default HRCentralPage;
