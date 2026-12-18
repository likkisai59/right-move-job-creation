import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Package, Ticket, ClipboardList, CalendarRange, ArrowRight } from 'lucide-react';
import PageContainer from '../../components/layout/PageContainer';

const AdminCentralPage = () => {
  const navigate = useNavigate();

  const cards = [
    {
      title: 'Employee Data',
      description: 'Master data, Admin Details and Exit Checklists',
      icon: Users,
      iconBg: 'bg-blue-50 text-blue-600',
      path: '/admin-central/employee-data',
    },
    {
      title: 'Inventory',
      description: 'SIM Cards, Systems, Keyboards, Mice and Headphones',
      icon: Package,
      iconBg: 'bg-violet-50 text-violet-600',
      path: '/admin-central/inventory',
    },
    {
      title: 'Tickets Raised',
      description: 'Track and resolve employee tickets',
      icon: Ticket,
      iconBg: 'bg-amber-50 text-amber-600',
      path: '/admin-central/tickets',
    },
    {
      title: 'To Do List',
      description: 'Month-wise work and pending tasks',
      icon: ClipboardList,
      iconBg: 'bg-emerald-50 text-emerald-600',
      path: '/admin-central/todo',
    },
    {
      title: 'Daily Tracker',
      description: 'Requirements assigned to recruiters by BU teams',
      icon: CalendarRange,
      iconBg: 'bg-rose-50 text-rose-600',
      path: '/admin-central/daily-tracker',
    },
  ];

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-slate-50 via-blue-50 to-indigo-100 border border-blue-100 p-6 flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-white/80 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
            <Users size={34} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin Central</h1>
            <p className="text-sm text-slate-600 mt-1">
              Employee Data, Inventory, Tickets, To Do List and Daily Tracker — all admin operations in one place.
            </p>
          </div>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                onClick={() => navigate(card.path)}
                className="bg-white rounded-xl border border-gray-200 p-5 flex items-center justify-between transition-all cursor-pointer hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                    <Icon size={26} />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{card.title}</h2>
                    <p className="text-sm text-slate-500 mt-0.5">{card.description}</p>
                  </div>
                </div>
                <ArrowRight size={18} className="text-blue-600" />
              </div>
            );
          })}
        </div>
      </div>
    </PageContainer>
  );
};

export default AdminCentralPage;
