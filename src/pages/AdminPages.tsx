import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../client/api';
import { ConfirmModal, StatusText, WorkspaceShell } from '../components/Layout';
import type { Category } from '../shared/types';

export function AdminOverviewPage() {
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [logs, setLogs] = useState<Array<{ id: string; adminName: string; action: string; targetType: string; targetId: string; details: string; createdAt: string }>>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const load = useCallback(async () => {
    const [ov, cats] = await Promise.all([
      apiRequest<{ stats: typeof stats; auditLogs: typeof logs }>('/api/admin/overview'),
      apiRequest<{ categories: Category[] }>('/api/categories'),
    ]);
    setStats(ov.stats);
    setLogs(ov.auditLogs);
    setCategories(cats.categories);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      body: { name: newCatName, description: newCatDesc },
    });
    setNewCatName('');
    setNewCatDesc('');
    await load();
  };

  return (
    <WorkspaceShell title="Administrator Dashboard" subtitle="Platform statistics, category management, and immutable audit logs.">
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs text-slate-500">Registered Users</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats?.users ?? '—'}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Active Services</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats?.activeServices ?? '—'}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Open Reports</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">{stats?.openReports ?? '—'}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500">Open Support Tickets</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0055A2] tabular-nums">{stats?.openTickets ?? '—'}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/admin/users" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Manage Users</Link>
        <Link to="/admin/reports" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Review Content Reports</Link>
        <Link to="/admin/support" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">Support Queue</Link>
      </div>

      <div className="mt-8 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Categories ({categories.length})</h2>
          <div className="divide-y divide-slate-100 text-sm">
            {categories.map((c) => (
              <div key={c.id} className="py-2 flex items-center justify-between">
                <span className="font-medium text-slate-900">{c.name}</span>
                <span className="font-mono text-xs text-slate-400">{c.slug}</span>
              </div>
            ))}
          </div>
          <form onSubmit={addCategory} className="pt-3 border-t border-slate-100 space-y-2">
            <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <input type="text" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} placeholder="Short description" className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-1.5 text-xs font-semibold text-white">Add Category</button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">Administrator Audit Log</h2>
          {logs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No moderation or admin actions logged yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {logs.map((l) => (
                <div key={l.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#0055A2]">{l.action} · {l.targetType}</span>
                    <span className="font-mono text-slate-400 tabular-nums">{l.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="mt-1 text-slate-700">{l.details} (by {l.adminName})</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string; username: string; role: string; major: string; classStanding: string; isActive: boolean }>>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async (query = '') => {
    const res = await apiRequest<{ users: typeof users }>(`/api/admin/users?q=${encodeURIComponent(query)}`);
    setUsers(res.users);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleActive = async (id: string, nextActive: boolean) => {
    await apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { isActive: nextActive },
    });
    await load(q);
  };

  return (
    <WorkspaceShell title="Manage Users" subtitle="Search SJSU accounts, inspect profiles, and suspend or reactivate accounts.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(q);
        }}
        className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, @sjsu.edu email, or major..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">Search</button>
      </form>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Major / Standing</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">
                  <Link to={`/profile/${u.username}`} className="text-[#0055A2] hover:underline">
                    {u.firstName} {u.lastName}
                  </Link>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.email}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.major} · {u.classStanding}</td>
                <td className="px-4 py-3 font-mono text-xs">{u.isActive ? 'ACTIVE' : 'SUSPENDED'}</td>
                <td className="px-4 py-3 text-right">
                  {u.role !== 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => toggleActive(u.id, !u.isActive)}
                      className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      {u.isActive ? 'Suspend' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </WorkspaceShell>
  );
}

export function AdminReportsPage() {
  const [reports, setReports] = useState<Array<{ id: string; contentType: string; contentId: string; reason: string; explanation: string; status: string; reporterName: string; createdAt: string }>>([]);
  const [permDeleteTarget, setPermDeleteTarget] = useState<{ reportId: string; contentType: string; contentId: string } | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ reports: typeof reports }>('/api/admin/reports');
    setReports(res.reports);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (
    reportId: string,
    contentType: string,
    contentId: string,
    action: 'HIDE' | 'ARCHIVE' | 'PERMANENT_DELETE' | 'RESTORE',
  ) => {
    await apiRequest('/api/admin/moderate', {
      method: 'POST',
      body: { reportId, contentType, contentId, action },
    });
    setPermDeleteTarget(null);
    await load();
  };

  const dismiss = async (reportId: string) => {
    await apiRequest(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      body: { status: 'DISMISSED', adminNotes: 'Reviewed and dismissed by moderator' },
    });
    await load();
  };

  return (
    <WorkspaceShell title="Content Reports & Moderation" subtitle="Hide, archive, or permanently remove reported campus content.">
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {reports.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No reports submitted.</p>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">{r.contentType}</span>
                  <span>·</span>
                  <span>Reported by {r.reporterName}</span>
                  <span>·</span>
                  <StatusText status={r.status} />
                </div>
                <p className="mt-1.5 font-semibold text-sm text-slate-900">{r.reason}</p>
                <p className="mt-1 text-sm text-slate-600">{r.explanation}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => moderate(r.id, r.contentType, r.contentId, 'HIDE')}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Hide
                </button>
                <button
                  type="button"
                  onClick={() => moderate(r.id, r.contentType, r.contentId, 'ARCHIVE')}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => setPermDeleteTarget({ reportId: r.id, contentType: r.contentType, contentId: r.contentId })}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Permanent Delete
                </button>
                <button
                  type="button"
                  onClick={() => dismiss(r.id)}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        open={Boolean(permDeleteTarget)}
        title="Permanently Delete Content"
        message="This action permanently removes the reported content from the database and cannot be undone."
        confirmLabel="Permanently Delete"
        onConfirm={() =>
          permDeleteTarget &&
          moderate(
            permDeleteTarget.reportId,
            permDeleteTarget.contentType,
            permDeleteTarget.contentId,
            'PERMANENT_DELETE',
          )
        }
        onCancel={() => setPermDeleteTarget(null)}
      />
    </WorkspaceShell>
  );
}

export function AdminSupportPage() {
  const [tickets, setTickets] = useState<Array<{ id: string; userName: string; userEmail: string; subject: string; message: string; status: string; adminResponse: string | null }>>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await apiRequest<{ tickets: typeof tickets }>('/api/admin/support');
    setTickets(res.tickets);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resolveTicket = async (id: string, status: string) => {
    await apiRequest(`/api/admin/support/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { status, adminResponse: responses[id] || 'Resolved by Spartan Central Support' },
    });
    await load();
  };

  return (
    <WorkspaceShell title="Support Tickets Queue" subtitle="Respond to SJSU student support inquiries.">
      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {tickets.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No support tickets found.</p>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm text-slate-900">{t.subject}</p>
                  <p className="text-xs text-slate-500">{t.userName} ({t.userEmail})</p>
                </div>
                <StatusText status={t.status} />
              </div>
              <p className="text-sm text-slate-700">{t.message}</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={responses[t.id] ?? t.adminResponse ?? ''}
                  onChange={(e) => setResponses({ ...responses, [t.id]: e.target.value })}
                  placeholder="Write administrator response..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => resolveTicket(t.id, 'RESOLVED')}
                  className="rounded-lg bg-[#0055A2] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Resolve Ticket
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </WorkspaceShell>
  );
}
