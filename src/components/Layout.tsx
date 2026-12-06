import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Compass,
  Flag,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Repeat,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';

export function PublicHeader() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Spartan Central
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <Link
            to="/about"
            className="hover:text-[#0055A2] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            About
          </Link>
          <Link
            to="/services"
            className="hover:text-[#0055A2] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Services
          </Link>
          <Link
            to="/collaborations"
            className="hover:text-[#0055A2] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Collaborations
          </Link>
          <Link
            to="/support"
            className="hover:text-[#0055A2] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Support
          </Link>
        </nav>

        <div className="hidden md:flex items-center shrink-0">
          <Link
            to={user ? (user.emailVerifiedAt ? '/dashboard' : '/verify-email') : '/login'}
            className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0055A2]"
          >
            {user ? 'Open Workspace' : 'Sign in'}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <nav className="md:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-3">
          <Link
            to="/about"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 text-sm font-medium text-slate-700"
          >
            About
          </Link>
          <Link
            to="/services"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 text-sm font-medium text-slate-700"
          >
            Services
          </Link>
          <Link
            to="/collaborations"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 text-sm font-medium text-slate-700"
          >
            Collaborations
          </Link>
          <Link
            to="/support"
            onClick={() => setMobileOpen(false)}
            className="block py-1.5 text-sm font-medium text-slate-700"
          >
            Support
          </Link>
          <Link
            to={user ? '/dashboard' : '/login'}
            onClick={() => setMobileOpen(false)}
            className="block w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-center text-sm font-semibold text-white"
          >
            {user ? 'Open Workspace' : 'Sign in'}
          </Link>
        </nav>
      )}
    </header>
  );
}

export function WorkspaceShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout, notifications, unreadCount, markNotificationRead } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/services', label: 'Services', icon: Compass },
    { to: '/projects', label: 'Projects', icon: FolderKanban },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/skill-exchange', label: 'Skill Exchange', icon: Repeat },
    { to: '/collaborations', label: 'Collaborations', icon: Users },
    { to: '/profile', label: 'My Profile', icon: User },
    { to: '/support', label: 'Support & Reports', icon: HelpCircle },
  ];

  const adminItems = [
    { to: '/admin', label: 'Admin Overview', icon: ShieldCheck },
    { to: '/admin/users', label: 'Manage Users', icon: Users },
    { to: '/admin/reports', label: 'Content Reports', icon: Flag },
    { to: '/admin/support', label: 'Support Queue', icon: Briefcase },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-6 border-b border-slate-200">
          <Link
            to="/dashboard"
            className="font-display text-lg font-bold tracking-tight text-[#0055A2] whitespace-nowrap"
          >
            Spartan Central
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Main Navigation">
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to !== '/dashboard' && location.pathname.startsWith(item.to));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0055A2] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {user?.role === 'ADMIN' && (
            <div className="pt-5 mt-5 border-t border-slate-200 space-y-1">
              <p className="px-3 pb-1 text-xs font-semibold text-slate-500">Administration</p>
              {adminItems.map((item) => {
                const active = location.pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0055A2] text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white border-r border-slate-200 h-full">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <span className="font-display text-lg font-bold text-[#0055A2]">Spartan Central</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation"
                className="p-2 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#0055A2] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {user?.role === 'ADMIN' &&
                adminItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Pane */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-8 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative">
            <button
              type="button"
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="font-mono text-xs font-semibold text-[#0055A2] tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            {action}

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-lg p-4 z-40">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">No notifications yet.</p>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`text-sm ${n.isRead ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                            {n.title}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="shrink-0 text-xs font-medium text-[#0055A2] hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-8 py-8">{children}</main>
      </div>
    </div>
  );
}

export function StatusText({ status }: { status: string }) {
  const colorMap: Record<string, string> = {
    ACTIVE: 'text-emerald-700',
    OPEN: 'text-[#0055A2]',
    RECRUITING: 'text-[#0055A2]',
    MATCHED: 'text-[#0055A2]',
    IN_PROGRESS: 'text-amber-700',
    PROPOSAL_SENT: 'text-amber-700',
    SUBMITTED: 'text-[#0055A2]',
    RESUBMITTED: 'text-[#0055A2]',
    REVISION_REQUESTED: 'text-amber-700',
    COMPLETED: 'text-emerald-700',
    PAID: 'text-emerald-700',
    RESOLVED: 'text-emerald-700',
    CANCELLED: 'text-slate-500',
    PAUSED: 'text-slate-600',
    ARCHIVED: 'text-slate-500',
    DISPUTED: 'text-rose-700',
    FAILED: 'text-rose-700',
    PENDING: 'text-amber-700',
    UNDER_REVIEW: 'text-[#0055A2]',
  };
  const label = status.replace(/_/g, ' ');
  return (
    <span className={`font-mono text-xs font-semibold tabular-nums ${colorMap[status] || 'text-slate-700'}`}>
      {label}
    </span>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="confirm-modal-title" className="font-display text-lg font-bold text-slate-900">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] disabled:opacity-50"
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportModal({
  open,
  contentType,
  contentId,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  contentType: string;
  contentId: string;
  onClose: () => void;
  onSubmitted?: () => void;
}) {
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!reason.trim() || !explanation.trim()) {
      setError('Both reason and explanation are required.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/reports', {
        method: 'POST',
        body: { contentType, contentId, reason, explanation },
      });
      setReason('');
      setExplanation('');
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="report-modal-title">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h2 id="report-modal-title" className="font-display text-lg font-bold text-slate-900">
          Report Content
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Submit a moderation report for SJSU administrator review.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div>
            <label htmlFor="report-reason" className="block text-sm font-medium text-slate-700">
              Reason
            </label>
            <input
              id="report-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Misleading pricing or spam"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="report-explanation" className="block text-sm font-medium text-slate-700">
              Explanation
            </label>
            <textarea
              id="report-explanation"
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Describe why this content violates SJSU community guidelines..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
