import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNotifications } from '../../context/NotificationContext';
import { formatRelativeTime } from '../../utils/formatters';
import { COPY } from '../../content/copy';

export function Header() {
  const { user, isStaff, logout } = useAuth();
  const { unreadNotifications, unreadMessages, recentNotifications, markOneRead, markAllRead } =
    useNotifications();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const bellRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap rounded-lg px-2.5 lg:px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-primary-50 text-primary-700' : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 lg:gap-6 min-w-0">
          <Link to="/" className="flex shrink-0 items-center gap-2 font-bold text-neutral-900 whitespace-nowrap">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base lg:text-lg tracking-tight">{COPY.brand.name}</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            <NavLink to="/lost" className={navLinkClass}>
              Lost
            </NavLink>
            <NavLink to="/found" className={navLinkClass}>
              Found
            </NavLink>
            <NavLink to="/how-it-works" className={navLinkClass}>
              How It Works
            </NavLink>
            <NavLink to="/safety" className={navLinkClass}>
              Safety
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                to="/report/lost"
                className="hidden lg:inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-700"
              >
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Report Item
              </Link>

              <Link
                to="/messages"
                aria-label={`Private messages (${unreadMessages} unread)`}
                className="relative rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
                {unreadMessages > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-primary-600 px-1 text-[10px] font-bold text-white">
                    {unreadMessages > 99 ? '99+' : unreadMessages}
                  </span>
                )}
              </Link>

              <div className="relative" ref={bellRef}>
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label={`Notifications (${unreadNotifications} unread)`}
                  aria-expanded={bellOpen}
                  className="relative rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer"
                >
                  <Bell className="h-5 w-5" aria-hidden="true" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-danger-600 px-1 text-[10px] font-bold text-white">
                      {unreadNotifications > 99 ? '99+' : unreadNotifications}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-neutral-200 bg-white shadow-elevated z-50">
                    <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3">
                      <span className="text-sm font-bold text-neutral-900">Notifications</span>
                      {unreadNotifications > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-medium text-primary-600 hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                      {recentNotifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-neutral-500">No notifications yet.</p>
                      ) : (
                        recentNotifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              if (!n.readAt) await markOneRead(n.id);
                              setBellOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className={`w-full px-4 py-3 text-left transition hover:bg-neutral-50 cursor-pointer ${
                              !n.readAt ? 'bg-primary-50/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-neutral-900">{n.title}</p>
                              {!n.readAt && (
                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-600" />
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-neutral-600">{n.body}</p>
                            <p className="mt-1 text-[11px] text-neutral-400">
                              {formatRelativeTime(n.createdAt)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                    <div className="border-t border-neutral-100 px-4 py-2.5 text-center">
                      <Link
                        to="/notifications"
                        onClick={() => setBellOpen(false)}
                        className="text-xs font-semibold text-primary-600 hover:underline"
                      >
                        View all notifications
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  className="flex items-center gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                >
                  {user.profile?.avatarUrl ? (
                    <img
                      src={user.profile.avatarUrl}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">
                      {user.displayName?.charAt(0)?.toUpperCase() || 'M'}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">{user.displayName}</span>
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-neutral-200 bg-white py-1.5 shadow-elevated z-50">
                    <div className="border-b border-neutral-100 px-3.5 py-2">
                      <p className="truncate text-sm font-semibold text-neutral-900">{user.displayName}</p>
                      <p className="text-xs capitalize text-neutral-500">{user.role}</p>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                    >
                      <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                      Dashboard
                    </Link>
                    <Link
                      to="/my-listings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                    >
                      My Listings
                    </Link>
                    <Link
                      to="/claims"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                    >
                      Claims & Offers
                    </Link>
                    <Link
                      to="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-3.5 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                    >
                      <Settings className="h-4 w-4" aria-hidden="true" />
                      Profile & Privacy
                    </Link>
                    {isStaff && (
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-primary-700 hover:bg-primary-50"
                      >
                        <Shield className="h-4 w-4" aria-hidden="true" />
                        Moderation & Admin
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2 border-t border-neutral-100 px-3.5 py-2 text-left text-sm text-danger-600 hover:bg-danger-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-primary-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-700 shadow-sm"
              >
                Register
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="border-t border-neutral-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/lost" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Lost Listings
            </NavLink>
            <NavLink to="/found" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Found Listings
            </NavLink>
            <NavLink to="/how-it-works" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              How It Works
            </NavLink>
            <NavLink to="/safety" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Safety Guidance
            </NavLink>
            {!user ? (
              <div className="mt-2 flex gap-2 border-t border-neutral-100 pt-3">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-neutral-300 py-2 text-center text-sm font-semibold text-neutral-700"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg bg-primary-600 py-2 text-center text-sm font-semibold text-white"
                >
                  Register
                </Link>
              </div>
            ) : (
              <div className="mt-2 flex flex-col gap-1 border-t border-neutral-100 pt-2">
                <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  Member Dashboard
                </Link>
                <Link to="/report/lost" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-lost-700 hover:bg-lost-50">
                  Report Lost Item
                </Link>
                <Link to="/report/found" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-found-700 hover:bg-found-50">
                  Report Found Item
                </Link>
                <Link to="/my-listings" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  My Listings
                </Link>
                <Link to="/claims" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  Claims & Offers
                </Link>
                <Link to="/messages" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  Messages {unreadMessages > 0 ? `(${unreadMessages})` : ''}
                </Link>
                <Link to="/notifications" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  Notifications {unreadNotifications > 0 ? `(${unreadNotifications})` : ''}
                </Link>
                <Link to="/settings" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
                  Profile & Privacy
                </Link>
                {isStaff && (
                  <Link to="/admin" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50">
                    Moderation & Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 rounded-lg px-3 py-2 text-left text-sm font-medium text-danger-600 hover:bg-danger-50 cursor-pointer"
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
