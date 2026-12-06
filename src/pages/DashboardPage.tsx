import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { StatusText, WorkspaceShell } from '../components/Layout';

interface DashboardData {
  myRequests: Array<{
    id: string;
    title: string;
    categoryName: string;
    budget: number;
    status: string;
    projectId: string | null;
    projectStatus: string | null;
    pendingApplicants: number;
  }>;
  freelancerProjects: Array<{
    id: string;
    title: string;
    clientName: string;
    agreedPrice: number;
    status: string;
    deadline: string;
  }>;
  conversationsCount: number;
  servicesCount: number;
}

export function DashboardPage() {
  const { user, notifications, unreadCount } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [proj, convs, svcs] = await Promise.all([
          apiRequest<{
            myRequests: DashboardData['myRequests'];
            freelancerProjects: DashboardData['freelancerProjects'];
          }>('/api/projects'),
          apiRequest<{ conversations: unknown[] }>('/api/conversations'),
          apiRequest<{ services: unknown[] }>('/api/services?mine=true'),
        ]);
        if (active) {
          setData({
            myRequests: proj.myRequests,
            freelancerProjects: proj.freelancerProjects,
            conversationsCount: convs.conversations.length,
            servicesCount: svcs.services.length,
          });
        }
      } catch (err) {
        if (active) setError((err as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <WorkspaceShell
      title={`Welcome back, ${user?.firstName}`}
      subtitle={`${user?.major} · ${user?.classStanding} · Verified SJSU Account`}
      action={
        <Link
          to="/projects/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Project Request</span>
        </Link>
      }
    >
      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Client Requests</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : data?.myRequests.length ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Freelancer Projects</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : data?.freelancerProjects.length ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">My Service Listings</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : data?.servicesCount ?? 0}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Unread Alerts</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#0055A2] tabular-nums">
            {unreadCount}
          </p>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/services"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0055A2] transition-colors"
        >
          <p className="font-display font-bold text-slate-900">Find Student Services</p>
          <p className="mt-1 text-sm text-slate-600">Search paid &amp; free campus offerings</p>
        </Link>
        <Link
          to="/services/new"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0055A2] transition-colors"
        >
          <p className="font-display font-bold text-slate-900">Offer a Service</p>
          <p className="mt-1 text-sm text-slate-600">Publish your skills to SJSU peers</p>
        </Link>
        <Link
          to="/skill-exchange"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0055A2] transition-colors"
        >
          <p className="font-display font-bold text-slate-900">Skill Exchange</p>
          <p className="mt-1 text-sm text-slate-600">Trade skills without payment</p>
        </Link>
        <Link
          to="/collaborations"
          className="rounded-xl border border-slate-200 bg-white p-5 hover:border-[#0055A2] transition-colors"
        >
          <p className="font-display font-bold text-slate-900">Join Collaborations</p>
          <p className="mt-1 text-sm text-slate-600">Find teammates &amp; group chats</p>
        </Link>
      </section>

      {/* Two-Column Client vs Freelancer Separation */}
      <section className="mt-8 grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Client Activity</h2>
              <p className="text-xs text-slate-500">Projects you posted or commissioned</p>
            </div>
            <Link to="/projects" className="text-xs font-semibold text-[#0055A2] hover:underline">
              View all
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-sm text-slate-500">Loading client requests...</p>
          ) : data && data.myRequests.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {data.myRequests.slice(0, 5).map((r) => (
                <div key={r.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      to={`/projects/${r.projectId || r.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-[#0055A2] truncate block"
                    >
                      {r.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {r.categoryName} · <span className="font-mono tabular-nums">${r.budget}</span>
                      {r.pendingApplicants > 0 && ` · ${r.pendingApplicants} applicant(s)`}
                    </p>
                  </div>
                  <StatusText status={r.projectStatus || r.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600">No client project requests yet.</p>
              <Link
                to="/projects/new"
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#0055A2] hover:underline"
              >
                <span>Post a project request</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Freelancer Activity</h2>
              <p className="text-xs text-slate-500">Projects you are delivering for peers</p>
            </div>
            <Link to="/projects" className="text-xs font-semibold text-[#0055A2] hover:underline">
              Open queue
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-sm text-slate-500">Loading freelancer work...</p>
          ) : data && data.freelancerProjects.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {data.freelancerProjects.slice(0, 5).map((p) => (
                <div key={p.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      to={`/projects/${p.id}`}
                      className="text-sm font-semibold text-slate-900 hover:text-[#0055A2] truncate block"
                    >
                      {p.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Client: {p.clientName} · Due {p.deadline.slice(0, 10)}
                    </p>
                  </div>
                  <StatusText status={p.status} />
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600">No active freelancer assignments yet.</p>
              <Link
                to="/projects"
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#0055A2] hover:underline"
              >
                <span>Browse open student requests</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Recent Notifications */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-lg font-bold text-slate-900">Recent Notifications</h2>
        {notifications.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">You are all caught up.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {notifications.slice(0, 5).map((n) => (
              <div key={n.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                  <p className="text-xs text-slate-600">{n.message}</p>
                </div>
                <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                  {n.createdAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </WorkspaceShell>
  );
}
