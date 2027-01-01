import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, Outlet } from 'react-router-dom';
import {
  CalendarCheck,
  ClipboardList, PieChart, UserCircle, ArrowLeft, CheckSquare, Clock, Briefcase
} from 'lucide-react';
import { FEATURE_FLAGS } from '../../config/features';
import { getCurrentEmployee, getSystemRole } from '../../api/authApi';
import { getSecureMediaUrl } from '../../utils/mediaUtils';

const AttendancePortalLayout = () => {
  const navigate = useNavigate();
  const employee = getCurrentEmployee();
  const [showToast, setShowToast] = useState(false);

  const handleComingSoon = () => {
    setShowToast(true);
  };

  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => {
        setShowToast(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  const role = getSystemRole();

  let navItems = [];
  if (role === 'temporary') {
    // Temporary role only has access to Leave Management in RMEP
    navItems = [
      { name: 'Leave Management', path: '/attendance/portal/leaves', icon: ClipboardList }
    ];
  } else {
    navItems = [
      { name: 'Assigned Tasks', path: '/attendance/portal/tasks', icon: Briefcase },
      { name: 'Leave Management', path: '/attendance/portal/leaves', icon: ClipboardList },
      { name: 'Attendance Status', path: '/attendance/portal/status', icon: PieChart },
      { name: 'Tickets', path: '/attendance/portal/tickets', icon: CheckSquare },
      { name: 'My Profile', path: '/attendance/portal/profile', icon: UserCircle },
    ];

    const allowedRoles = ['leader', 'admin_user', 'admin_admin', 'super_admin'];
    if (allowedRoles.includes(role)) {
      navItems.push({ name: 'Manage Approvals', path: '/attendance/portal/approvals', icon: CheckSquare });
    }

    navItems.push({
      name: 'Attendance Marking',
      path: '/attendance/portal/mark',
      icon: CalendarCheck,
      disabled: !FEATURE_FLAGS.enableAttendanceMarking
    });
  }

  return (
    <div className="flex-1 overflow-y-auto bg-gray-50 flex flex-col">
      {/* ── MAIN CONTENT (shares common Sidebar & Header from AppRoutes shell) ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">

        {/* RMEP Section Sub-Navigation Tabs (responsive, horizontally scrollable on mobile) */}
        <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 flex items-center gap-1 overflow-x-auto shadow-sm">
          <button
            onClick={() => navigate('/home')}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 hover:bg-gray-50 rounded-lg transition-colors shrink-0 mr-1 border-r border-gray-100 pr-3"
          >
            <ArrowLeft size={14} />
            Home
          </button>
          {navItems.map((item) => {
            if (item.disabled) {
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={handleComingSoon}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all text-gray-300 opacity-60 hover:bg-transparent whitespace-nowrap shrink-0"
                >
                  <item.icon size={16} />
                  {item.name}
                </NavLink>
              );
            }
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `
                  flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap shrink-0
                  ${isActive
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'}
                `}
              >
                <item.icon size={16} />
                {item.name}
              </NavLink>
            );
          })}
        </div>

        {/* Basic Info Header (Profile Card) */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-6 w-full">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 border-4 border-gray-50 overflow-hidden shrink-0">
              {employee?.photo_url ? (
                <img
                  src={getSecureMediaUrl(employee.photo_url)}
                  alt={employee.name || 'Profile'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserCircle size={40} />
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">{employee.name}</h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                <span className="text-sm text-gray-500 font-medium">ID: {employee.employee_id}</span>
                <span className="text-sm text-gray-500 font-medium">Designation: {employee.designation}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">Contact</p>
              <p className="text-gray-700 font-medium">{employee.contact || 'N/A'}</p>
            </div>
            <div className="bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">Email</p>
              <p className="text-gray-700 font-medium">{employee.email || 'N/A'}</p>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <Outlet />
      </main>

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-6 right-6 bg-gray-900 text-white px-5 py-3 rounded-xl shadow-xl z-50 flex items-center gap-2.5 animate-fade-in border border-gray-800 text-xs font-bold">
          <Clock size={16} className="text-amber-400 animate-pulse" />
          <span>Attendance Marking is coming soon!</span>
        </div>
      )}
    </div>
  );
};

export default AttendancePortalLayout;
