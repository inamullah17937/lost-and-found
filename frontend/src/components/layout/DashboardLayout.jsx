import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  FileSearch,
  FolderKanban,
  LayoutDashboard,
  MessageSquare,
  PlusCircle,
  ScrollText,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../context/NotificationContext';

export function DashboardLayout({ children }) {
  const { isStaff, isAdmin, user } = useAuth();
  const { unreadMessages, unreadNotifications } = useNotifications();

  const linkClass = ({ isActive }) =>
    `flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-primary-50 text-primary-700'
        : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <aside aria-label="Member navigation" className="hidden lg:block w-60 shrink-0">
          <div className="sticky top-20 space-y-6 rounded-2xl border border-neutral-200 bg-white p-4 shadow-card">
            {user?.mustChangePassword && (
              <div className="rounded-lg border border-warning-200 bg-warning-50 p-2.5 text-xs text-warning-700">
                Please change your default password in{' '}
                <NavLink to="/settings" className="font-semibold underline">
                  Security Settings
                </NavLink>
                .
              </div>
            )}

            <nav className="space-y-1">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Member
              </p>
              <NavLink to="/dashboard" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Dashboard
                </span>
              </NavLink>
              <NavLink to="/report/lost" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <PlusCircle className="h-4 w-4 text-lost-600" aria-hidden="true" />
                  Report Lost
                </span>
              </NavLink>
              <NavLink to="/report/found" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <PlusCircle className="h-4 w-4 text-found-600" aria-hidden="true" />
                  Report Found
                </span>
              </NavLink>
              <NavLink to="/my-listings" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <FolderKanban className="h-4 w-4" aria-hidden="true" />
                  My Listings
                </span>
              </NavLink>
              <NavLink to="/claims" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Claims & Offers
                </span>
              </NavLink>
              <NavLink to="/messages" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  Messages
                </span>
                {unreadMessages > 0 && (
                  <span className="rounded-full bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadMessages}
                  </span>
                )}
              </NavLink>
              <NavLink to="/notifications" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  Notifications
                </span>
                {unreadNotifications > 0 && (
                  <span className="rounded-full bg-danger-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {unreadNotifications}
                  </span>
                )}
              </NavLink>
              <NavLink to="/settings" className={linkClass}>
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  Profile & Privacy
                </span>
              </NavLink>
            </nav>

            {isStaff && (
              <nav className="space-y-1 border-t border-neutral-100 pt-4">
                <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-neutral-400">
                  Moderation & Admin
                </p>
                <NavLink to="/admin" end className={linkClass}>
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Admin Dashboard
                  </span>
                </NavLink>
                <NavLink to="/admin/listings" className={linkClass}>
                  <span className="flex items-center gap-2.5">
                    <FileSearch className="h-4 w-4" aria-hidden="true" />
                    Listings
                  </span>
                </NavLink>
                <NavLink to="/admin/claims" className={linkClass}>
                  <span className="flex items-center gap-2.5">
                    <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                    Disputed Claims
                  </span>
                </NavLink>
                <NavLink to="/admin/reports" className={linkClass}>
                  <span className="flex items-center gap-2.5">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    User Reports
                  </span>
                </NavLink>
                <NavLink to="/admin/users" className={linkClass}>
                  <span className="flex items-center gap-2.5">
                    <Users className="h-4 w-4" aria-hidden="true" />
                    Users
                  </span>
                </NavLink>
                {isAdmin && (
                  <>
                    <NavLink to="/admin/settings" className={linkClass}>
                      <span className="flex items-center gap-2.5">
                        <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                        Settings & Categories
                      </span>
                    </NavLink>
                    <NavLink to="/admin/audit" className={linkClass}>
                      <span className="flex items-center gap-2.5">
                        <ScrollText className="h-4 w-4" aria-hidden="true" />
                        Audit Log
                      </span>
                    </NavLink>
                  </>
                )}
              </nav>
            )}
          </div>
        </aside>

        <main id="main-content" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <Footer />
    </div>
  );
}
