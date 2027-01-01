import React, { useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Header from '../components/layout/Header';
import Dashboard from '../pages/Dashboard';
import JobListPage from '../pages/jobs/JobListPage';
import CreateJobPage from '../pages/jobs/CreateJobPage';
import EditJobPage from '../pages/jobs/EditJobPage';
import JobDetailsPage from '../pages/jobs/JobDetailsPage';
import CandidateListPage from '../pages/candidates/CandidateListPage';
import AddCandidatePage from '../pages/candidates/AddCandidatePage';
import EditCandidatePage from '../pages/candidates/EditCandidatePage';
import CandidateDetails from '../pages/candidates/CandidateDetails';
import GlobalSearchPage from '../pages/GlobalSearchPage';
import OrganizationCreatePage from '../pages/organizations/OrganizationCreatePage';
import OrganizationListPage from '../pages/organizations/OrganizationListPage';
import OrganizationEditPage from '../pages/organizations/OrganizationEditPage';
import EmployeeListPage from '../pages/employees/EmployeeListPage';
import HRCentralPage from '../pages/hr/HRCentralPage';
import HRCalendarPage from '../pages/hr/HRCalendarPage';
import HRTodoListPage from '../pages/hr/HRTodoListPage';
import HRMetricsPage from '../pages/hr/HRMetricsPage';
import HRPoliciesPage from '../pages/hr/HRPoliciesPage';
import AboutCompanyPage from '../pages/hr/AboutCompanyPage';
import AddEmployeePage from '../pages/employees/AddEmployeePage';
import EditEmployeePage from '../pages/employees/EditEmployeePage';
import HROnboardingChecklistPage from '../pages/employees/HROnboardingChecklistPage';
import SettingsPage from '../pages/settings/SettingsPage';
import PendingRolePage from '../pages/PendingRolePage';
import LoginPage from '../pages/LoginPage';
import AccountsPage from '../pages/accounts/AccountsPage';
import EditAccountPage from '../pages/accounts/EditAccountPage';
import HomePage from '../pages/HomePage';
import RMFamilyPage from '../pages/hr/RMFamilyPage';
import AdminCentralPage from '../pages/admin/AdminCentralPage';
import AdminEmployeeDataPage from '../pages/admin/AdminEmployeeDataPage';
import InventoryPage from '../pages/admin/InventoryPage';
import AdminTicketsPage from '../pages/admin/AdminTicketsPage';
import AdminTodoPage from '../pages/admin/AdminTodoPage';
import DailyTrackerPage from '../pages/admin/DailyTrackerPage';
import { isAuthenticated, checkPermission, getSystemRole } from '../api/authApi';

// ── Attendance Portal Imports ────────────────────────────────
import AttendanceLoginPage from '../pages/attendance/AttendanceLoginPage';
import AttendancePortalLayout from '../components/attendance/AttendancePortalLayout';
import AttendanceMarking from '../pages/attendance/AttendanceMarking';
import LeaveManagement from '../pages/attendance/LeaveManagement';
import AttendanceStatus from '../pages/attendance/AttendanceStatus';
import ManageApprovals from '../pages/attendance/ManageApprovals';
import AssignedTasks from '../pages/attendance/AssignedTasks';
import TicketManagement from '../pages/attendance/TicketManagement';
import MyProfilePage from '../pages/attendance/MyProfilePage';

// ── Protected Route Component ────────────────────────────────
const ProtectedRoute = ({ children }) => {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  const role = getSystemRole();
  if (role === 'unassigned') {
    return <PendingRolePage />;
  }
  return children;
};

// ── Permission Protected Route Component ─────────────────────
const PermissionProtectedRoute = ({ children, action }) => {
  if (!checkPermission(action)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

// ── Employee Protected Route ─────────────────────────────────
const EmployeeProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('employee_token') || localStorage.getItem('token');
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

// ── Manager Protected Route ──────────────────────────────────
const ManagerProtectedRoute = ({ children }) => {
  const role = getSystemRole();
  const allowedRoles = ['leader', 'admin_user', 'admin_admin', 'super_admin'];

  if (!allowedRoles.includes(role)) {
    return <Navigate to="/attendance/portal/mark" replace />;
  }
  return children;
};

// ── Temporary Role Guard for RMEP (Leaves Only) ──────────────
const TemporaryLeaveOnlyRoute = ({ children }) => {
  const role = getSystemRole();
  if (role === 'temporary') {
    return <Navigate to="/attendance/portal/leaves" replace />;
  }
  return children;
};

const AttendanceIndexRedirect = () => {
  const role = getSystemRole();
  if (role === 'temporary') {
    return <Navigate to="leaves" replace />;
  }
  return <Navigate to="mark" replace />;
};

const AppShell = ({ sidebarCollapsed, toggleSidebar, children }) => {
  const { pathname } = useLocation();
  const isRmep = pathname === '/attendance/portal' || pathname.startsWith('/attendance/portal/');
  const Guard = isRmep ? EmployeeProtectedRoute : ProtectedRoute;

  return (
    <Guard>
      <div className="flex h-screen overflow-hidden bg-gray-50">
        {/* Persistent Sidebar */}
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />

        {/* Main content */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Persistent Header */}
          <Header onSidebarToggle={toggleSidebar} />

          {/* Page content */}
          <div className="flex-1 overflow-hidden flex flex-col">
            {children}
          </div>
        </div>
      </div>
    </Guard>
  );
};

const AppRoutes = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const toggleSidebar = () => setSidebarCollapsed((prev) => !prev);

  return (
    <Routes>
      {/* Admin Login */}
      <Route path="/login" element={<LoginPage />} />

      {/* Employee Portal Login (Redirects seamlessly to Attendance Portal) */}
      <Route path="/attendance-login" element={<Navigate to="/attendance/portal/mark" replace />} />

      {/* Main Application Shell — single persistent Sidebar + Header across ALL modules incl. RMEP */}
      <Route
        path="/*"
        element={
          <AppShell sidebarCollapsed={sidebarCollapsed} toggleSidebar={toggleSidebar}>
            <Routes>
              {/* Employee Portal (RMEP) — inside common shell */}
              <Route
                path="/attendance/portal"
                element={
                  <EmployeeProtectedRoute>
                    <AttendancePortalLayout />
                  </EmployeeProtectedRoute>
                }
              >
                <Route index element={<AttendanceIndexRedirect />} />
                <Route path="mark" element={<TemporaryLeaveOnlyRoute><AttendanceMarking /></TemporaryLeaveOnlyRoute>} />
                <Route path="tasks" element={<TemporaryLeaveOnlyRoute><AssignedTasks /></TemporaryLeaveOnlyRoute>} />
                <Route path="leaves" element={<LeaveManagement />} />
                <Route path="status" element={<TemporaryLeaveOnlyRoute><AttendanceStatus /></TemporaryLeaveOnlyRoute>} />
                <Route
                  path="approvals"
                  element={
                    <ManagerProtectedRoute>
                      <ManageApprovals />
                    </ManagerProtectedRoute>
                  }
                />
                <Route path="tickets" element={<TemporaryLeaveOnlyRoute><TicketManagement /></TemporaryLeaveOnlyRoute>} />
                <Route path="profile" element={<TemporaryLeaveOnlyRoute><MyProfilePage /></TemporaryLeaveOnlyRoute>} />
              </Route>

              {/* Protected CRM Routes */}
              <Route path="/" element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/rm-family" element={<RMFamilyPage />} />
              <Route path="/hr-policies" element={<HRPoliciesPage />} />
              <Route path="/about-company" element={<AboutCompanyPage />} />
              <Route path="/company-calendar" element={<HRCalendarPage readOnly />} />
              <Route path="/dashboard" element={<Dashboard />} />

              {/* Admin Central */}
              <Route path="/admin-central" element={<PermissionProtectedRoute action="view_admin_central"><AdminCentralPage /></PermissionProtectedRoute>} />
              <Route path="/admin-central/employee-data" element={<PermissionProtectedRoute action="view_admin_central"><AdminEmployeeDataPage /></PermissionProtectedRoute>} />
              <Route path="/admin-central/inventory" element={<PermissionProtectedRoute action="view_admin_central"><InventoryPage /></PermissionProtectedRoute>} />
              <Route path="/admin-central/tickets" element={<PermissionProtectedRoute action="view_admin_central"><AdminTicketsPage /></PermissionProtectedRoute>} />
              <Route path="/admin-central/todo" element={<PermissionProtectedRoute action="view_admin_central"><AdminTodoPage /></PermissionProtectedRoute>} />
              <Route path="/admin-central/daily-tracker" element={<PermissionProtectedRoute action="view_admin_central"><DailyTrackerPage /></PermissionProtectedRoute>} />

              {/* Jobs */}
              <Route path="/jobs" element={<PermissionProtectedRoute action="view_jobs"><JobListPage /></PermissionProtectedRoute>} />
              <Route path="/jobs/create" element={<PermissionProtectedRoute action="add_job"><CreateJobPage /></PermissionProtectedRoute>} />
              <Route path="/jobs/:id" element={<PermissionProtectedRoute action="view_jobs"><JobDetailsPage /></PermissionProtectedRoute>} />
              <Route path="/jobs/edit/:id" element={<PermissionProtectedRoute action="view_jobs"><EditJobPage /></PermissionProtectedRoute>} />
              <Route path="/employees/onboarding-checklist/:id" element={<PermissionProtectedRoute action="view_employees"><HROnboardingChecklistPage /></PermissionProtectedRoute>} />

              {/* Candidates */}
              <Route path="/candidates" element={<PermissionProtectedRoute action="view_candidates"><CandidateListPage /></PermissionProtectedRoute>} />
              <Route path="/candidates/create" element={<PermissionProtectedRoute action="add_candidate"><AddCandidatePage /></PermissionProtectedRoute>} />
              <Route path="/candidates/edit/:id" element={<PermissionProtectedRoute action="view_candidates"><EditCandidatePage /></PermissionProtectedRoute>} />
              <Route path="/candidates/:id" element={<PermissionProtectedRoute action="view_candidates"><CandidateDetails /></PermissionProtectedRoute>} />

              {/* Global Search */}
              <Route path="/search" element={<GlobalSearchPage />} />

              {/* Organizations */}
              <Route path="/organizations" element={<PermissionProtectedRoute action="view_organizations"><OrganizationListPage /></PermissionProtectedRoute>} />
              <Route path="/organizations/create" element={<PermissionProtectedRoute action="add_organization"><OrganizationCreatePage /></PermissionProtectedRoute>} />
              <Route path="/organizations/edit/:id" element={<PermissionProtectedRoute action="view_organizations"><OrganizationEditPage /></PermissionProtectedRoute>} />

              {/* HR Central & Employees */}
              <Route path="/hr-central" element={<PermissionProtectedRoute action="view_employees"><HRCentralPage /></PermissionProtectedRoute>} />
              <Route path="/hr-central/calendar" element={<PermissionProtectedRoute action="view_employees"><HRCalendarPage /></PermissionProtectedRoute>} />
              <Route path="/hr-central/todo" element={<PermissionProtectedRoute action="view_employees"><HRTodoListPage /></PermissionProtectedRoute>} />
              <Route path="/hr-central/metrics" element={<PermissionProtectedRoute action="view_employees"><HRMetricsPage /></PermissionProtectedRoute>} />
              <Route path="/employees" element={<PermissionProtectedRoute action="view_employees"><EmployeeListPage /></PermissionProtectedRoute>} />
              <Route path="/employees/create" element={<PermissionProtectedRoute action="add_employee"><AddEmployeePage /></PermissionProtectedRoute>} />
              <Route path="/employees/edit/:id" element={<PermissionProtectedRoute action="view_employees"><EditEmployeePage /></PermissionProtectedRoute>} />

              {/* Accounts */}
              <Route path="/accounts" element={<PermissionProtectedRoute action="view_accounts"><AccountsPage /></PermissionProtectedRoute>} />
              <Route path="/accounts/edit/:employeeId" element={<PermissionProtectedRoute action="edit_accounts"><EditAccountPage /></PermissionProtectedRoute>} />

              {/* Settings */}
              <Route path="/settings" element={<PermissionProtectedRoute action="view_settings"><SettingsPage /></PermissionProtectedRoute>} />

              {/* Catch-all within protected area */}
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </AppShell>
        }
      />
    </Routes>
  );
};

export default AppRoutes;
