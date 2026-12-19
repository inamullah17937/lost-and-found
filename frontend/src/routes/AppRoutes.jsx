import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingPage } from '../components/ui';
import { PublicLayout } from '../components/layout/PublicLayout';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';
import { GuestRoute } from './GuestRoute';

import HomePage from '../pages/public/HomePage';
import {
  AboutPage,
  ContactPage,
  HelpPage,
  HowItWorksPage,
  PrivacyPage,
  SafetyPage,
  TermsPage,
} from '../pages/public/StaticPages';
import { ForbiddenPage, NotFoundPage, SessionExpiredPage } from '../pages/public/StatusErrorPages';

const SearchListingsPage = lazy(() => import('../pages/public/SearchListingsPage'));
const ListingDetailPage = lazy(() => import('../pages/public/ListingDetailPage'));

const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));

const DashboardPage = lazy(() => import('../pages/member/DashboardPage'));
const ReportListingPage = lazy(() => import('../pages/member/ReportListingPage'));
const MyListingsPage = lazy(() => import('../pages/member/MyListingsPage'));
const ManageListingPage = lazy(() => import('../pages/member/ManageListingPage'));
const ClaimsPage = lazy(() => import('../pages/member/ClaimsPage'));
const ClaimDetailPage = lazy(() => import('../pages/member/ClaimDetailPage'));
const MessagesPage = lazy(() => import('../pages/member/MessagesPage'));
const NotificationsPage = lazy(() => import('../pages/member/NotificationsPage'));
const SettingsPage = lazy(() => import('../pages/member/SettingsPage'));

const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminListingsPage = lazy(() => import('../pages/admin/AdminListingsPage'));
const AdminClaimsPage = lazy(() => import('../pages/admin/AdminClaimsPage'));
const AdminReportsPage = lazy(() => import('../pages/admin/AdminReportsPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage'));
const AdminAuditPage = lazy(() => import('../pages/admin/AdminAuditPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<PublicLayout><LoadingPage /></PublicLayout>}>
      <Routes>
        {/* Public */}
        <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
        <Route path="/lost" element={<PublicLayout><SearchListingsPage type="lost" /></PublicLayout>} />
        <Route path="/found" element={<PublicLayout><SearchListingsPage type="found" /></PublicLayout>} />
        <Route path="/listings/:slug" element={<PublicLayout><ListingDetailPage /></PublicLayout>} />
        <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
        <Route path="/how-it-works" element={<PublicLayout><HowItWorksPage /></PublicLayout>} />
        <Route path="/help" element={<PublicLayout><HelpPage /></PublicLayout>} />
        <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
        <Route path="/safety" element={<PublicLayout><SafetyPage /></PublicLayout>} />
        <Route path="/terms" element={<PublicLayout><TermsPage /></PublicLayout>} />
        <Route path="/privacy" element={<PublicLayout><PrivacyPage /></PublicLayout>} />

        {/* Guest-only Auth */}
        <Route path="/login" element={<GuestRoute><PublicLayout><LoginPage /></PublicLayout></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><PublicLayout><RegisterPage /></PublicLayout></GuestRoute>} />
        <Route path="/forgot-password" element={<GuestRoute><PublicLayout><ForgotPasswordPage /></PublicLayout></GuestRoute>} />
        <Route path="/reset-password/:token" element={<GuestRoute><PublicLayout><ResetPasswordPage /></PublicLayout></GuestRoute>} />

        {/* Protected Member */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout><DashboardPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/report/lost" element={<ProtectedRoute><DashboardLayout><ReportListingPage type="lost" /></DashboardLayout></ProtectedRoute>} />
        <Route path="/report/found" element={<ProtectedRoute><DashboardLayout><ReportListingPage type="found" /></DashboardLayout></ProtectedRoute>} />
        <Route path="/my-listings" element={<ProtectedRoute><DashboardLayout><MyListingsPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/my-listings/:id" element={<ProtectedRoute><DashboardLayout><ManageListingPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/claims" element={<ProtectedRoute><DashboardLayout><ClaimsPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/claims/:id" element={<ProtectedRoute><DashboardLayout><ClaimDetailPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/messages" element={<ProtectedRoute><DashboardLayout><MessagesPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/messages/:conversationId" element={<ProtectedRoute><DashboardLayout><MessagesPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><DashboardLayout><NotificationsPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><DashboardLayout><SettingsPage /></DashboardLayout></ProtectedRoute>} />
        <Route path="/profile/settings" element={<Navigate to="/settings" replace />} />

        {/* Staff (Moderator & Admin) */}
        <Route path="/admin" element={<RoleRoute roles={['moderator', 'admin']}><DashboardLayout><AdminDashboardPage /></DashboardLayout></RoleRoute>} />
        <Route path="/admin/listings" element={<RoleRoute roles={['moderator', 'admin']}><DashboardLayout><AdminListingsPage /></DashboardLayout></RoleRoute>} />
        <Route path="/admin/claims" element={<RoleRoute roles={['moderator', 'admin']}><DashboardLayout><AdminClaimsPage /></DashboardLayout></RoleRoute>} />
        <Route path="/admin/reports" element={<RoleRoute roles={['moderator', 'admin']}><DashboardLayout><AdminReportsPage /></DashboardLayout></RoleRoute>} />
        <Route path="/admin/users" element={<RoleRoute roles={['moderator', 'admin']}><DashboardLayout><AdminUsersPage /></DashboardLayout></RoleRoute>} />

        {/* Admin Only */}
        <Route path="/admin/settings" element={<RoleRoute roles={['admin']}><DashboardLayout><AdminSettingsPage /></DashboardLayout></RoleRoute>} />
        <Route path="/admin/audit" element={<RoleRoute roles={['admin']}><DashboardLayout><AdminAuditPage /></DashboardLayout></RoleRoute>} />

        {/* Error Pages */}
        <Route path="/403" element={<PublicLayout><ForbiddenPage /></PublicLayout>} />
        <Route path="/session-expired" element={<PublicLayout><SessionExpiredPage /></PublicLayout>} />
        <Route path="*" element={<PublicLayout><NotFoundPage /></PublicLayout>} />
      </Routes>
    </Suspense>
  );
}
