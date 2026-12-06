import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Plus, Send, Users } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { StatusText, WorkspaceShell } from '../components/Layout';

interface CollaborationSummary {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  goals: string;
  skillsNeeded: string[];
  collaboratorsNeeded: number;
  memberCount: number;
  deadline: string | null;
  status: string;
}

export function CollaborationsListPage() {
  const [items, setItems] = useState<CollaborationSummary[]>([]);
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (query = '', skillFilter = '') => {
    setLoading(true);
    try {
      const res = await apiRequest<{ collaborations: CollaborationSummary[] }>(
        `/api/collaborations?q=${encodeURIComponent(query)}&skill=${encodeURIComponent(skillFilter)}`,
      );
      setItems(res.collaborations);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <WorkspaceShell
      title="Student Collaborations"
      subtitle="Find SJSU teammates for apps, short films, club sites, and portfolio projects."
      action={
        <Link
          to="/collaborations/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Collaboration</span>
        </Link>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(q, skill);
        }}
        className="grid sm:grid-cols-12 gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <input
          type="text"
          aria-label="Search collaborations"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search project title or description..."
          className="sm:col-span-6 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
        />
        <input
          type="text"
          aria-label="Filter by needed skill"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          placeholder="Skill needed (e.g., React, Video)"
          className="sm:col-span-4 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
        />
        <button type="submit" className="sm:col-span-2 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
          Filter
        </button>
      </form>

      <div className="mt-6 grid md:grid-cols-2 gap-6">
        {loading ? (
          <p className="col-span-2 py-12 text-center text-sm text-slate-500">Loading collaborations...</p>
        ) : items.length === 0 ? (
          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-600">No collaboration projects matched your search.</p>
          </div>
        ) : (
          items.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">Lead: {c.ownerName}</span>
                  <StatusText status={c.status} />
                </div>
                <Link to={`/collaborations/${c.id}`} className="mt-2 block font-display text-lg font-bold text-slate-900 hover:text-[#0055A2]">
                  {c.title}
                </Link>
                <p className="mt-2 text-sm text-slate-600 line-clamp-2">{c.description}</p>
                <p className="mt-3 text-xs text-slate-500">
                  Needed: <span className="text-slate-800">{c.skillsNeeded.join(' · ')}</span>
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1.5 font-mono tabular-nums">
                  <Users className="h-3.5 w-3.5" />
                  {c.memberCount} / {c.collaboratorsNeeded + 1} members
                </span>
                <Link to={`/collaborations/${c.id}`} className="font-semibold text-[#0055A2] hover:underline">
                  Open Team
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NewCollaborationPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    goals: '',
    skillsNeeded: '',
    collaboratorsNeeded: '3',
    deadline: '',
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ collaborationId: string }>('/api/collaborations', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description,
          goals: form.goals,
          skillsNeeded: form.skillsNeeded.split(',').map((s) => s.trim()).filter(Boolean),
          collaboratorsNeeded: Number(form.collaboratorsNeeded),
          deadline: form.deadline || null,
        },
      });
      navigate(`/collaborations/${res.collaborationId}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <WorkspaceShell title="Start a Collaboration Project" subtitle="Recruit SJSU teammates and collaborate through group messaging.">
      <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-slate-200 bg-white p-7 space-y-5">
        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        <div>
          <label htmlFor="col-title" className="block text-sm font-medium text-slate-700">Project Title</label>
          <input id="col-title" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="col-desc" className="block text-sm font-medium text-slate-700">Description</label>
          <textarea id="col-desc" rows={3} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label htmlFor="col-goals" className="block text-sm font-medium text-slate-700">Project Goals</label>
          <input id="col-goals" type="text" required value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="col-skills" className="block text-sm font-medium text-slate-700">Skills Needed (comma separated)</label>
            <input id="col-skills" type="text" required value={form.skillsNeeded} onChange={(e) => setForm({ ...form, skillsNeeded: e.target.value })} placeholder="React, Figma, Marketing" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="col-count" className="block text-sm font-medium text-slate-700">Teammates Needed</label>
            <input id="col-count" type="number" min="1" max="25" value={form.collaboratorsNeeded} onChange={(e) => setForm({ ...form, collaboratorsNeeded: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" />
          </div>
        </div>
        <button type="submit" className="rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A]">
          Create Collaboration Post
        </button>
      </form>
    </WorkspaceShell>
  );
}

export function CollaborationDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [collab, setCollab] = useState<CollaborationSummary | null>(null);
  const [members, setMembers] = useState<Array<{ id: string; userId: string; name: string; major: string; role: string; status: string; message: string }>>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [isAcceptedMember, setIsAcceptedMember] = useState(false);
  const [groupMessages, setGroupMessages] = useState<Array<{ id: string; senderId: string; senderName: string; body: string; createdAt: string }>>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; reviewerId: string; revieweeId: string }>>([]);

  const [joinMsg, setJoinMsg] = useState('');
  const [chatMsg, setChatMsg] = useState('');
  const [revieweeId, setRevieweeId] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiRequest<{
        collaboration: CollaborationSummary;
        members: typeof members;
        isOwner: boolean;
        isAcceptedMember: boolean;
        groupMessages: typeof groupMessages;
        reviews: typeof reviews;
      }>(`/api/collaborations/${encodeURIComponent(id)}`);
      setCollab(res.collaboration);
      setMembers(res.members);
      setIsOwner(res.isOwner);
      setIsAcceptedMember(res.isAcceptedMember);
      setGroupMessages(res.groupMessages);
      setReviews(res.reviews);
      const otherMember = res.members.find((m) => m.status === 'ACCEPTED' && m.userId !== user?.id);
      if (otherMember) setRevieweeId(otherMember.userId);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id, user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const requestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collab) return;
    setError('');
    try {
      await apiRequest(`/api/collaborations/${collab.id}/apply`, {
        method: 'POST',
        body: { message: joinMsg },
      });
      setJoinMsg('');
      setSuccess('Join request sent to project lead.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const acceptMember = async (memberId: string) => {
    if (!collab) return;
    await apiRequest(`/api/collaborations/${collab.id}/accept`, {
      method: 'POST',
      body: { memberId },
    });
    setSuccess('Teammate accepted into group chat!');
    await load();
  };

  const sendGroupMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collab) return;
    setError('');
    if (!chatMsg.trim()) {
      setError('Group message cannot be empty.');
      return;
    }
    try {
      await apiRequest(`/api/collaborations/${collab.id}/messages`, {
        method: 'POST',
        body: { body: chatMsg },
      });
      setChatMsg('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const markCompleted = async () => {
    if (!collab) return;
    await apiRequest(`/api/collaborations/${collab.id}/complete`, { method: 'POST' });
    setSuccess('Collaboration marked completed.');
    await load();
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collab || !revieweeId) return;
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: {
          revieweeId,
          interactionType: 'COLLABORATION',
          relatedEntityId: collab.id,
          rating: Number(rating),
          comment: reviewComment,
        },
      });
      setReviewComment('');
      setSuccess('Collaborator review submitted!');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!collab) {
    return (
      <WorkspaceShell title="Collaboration Project">
        <p className="py-12 text-center text-sm text-slate-500">{error || 'Loading collaboration...'}</p>
      </WorkspaceShell>
    );
  }

  const acceptedTeam = members.filter((m) => m.status === 'ACCEPTED');
  const pendingApplicants = members.filter((m) => m.status === 'PENDING');
  const alreadyRequested = members.some((m) => m.userId === user?.id);

  return (
    <WorkspaceShell
      title={collab.title}
      subtitle={`Lead: ${collab.ownerName} · Collaboration & Group Messaging`}
      action={
        isOwner && collab.status !== 'COMPLETED' && (
          <button
            type="button"
            onClick={markCompleted}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Mark Completed</span>
          </button>
        )
      }
    >
      {error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Project Overview</h2>
              <StatusText status={collab.status} />
            </div>
            <p className="text-sm text-slate-700">{collab.description}</p>
            <p className="text-sm text-slate-800 pt-2 border-t border-slate-100">
              <strong>Goal:</strong> {collab.goals}
            </p>
            <p className="text-xs text-slate-500">Skills needed: {collab.skillsNeeded.join(' · ')}</p>
          </div>

          {/* Group Messaging (for accepted members only) */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">Team Group Messaging</h2>
            {!isAcceptedMember ? (
              <p className="text-sm text-slate-500">Group messaging unlocks once your request to join is accepted.</p>
            ) : (
              <>
                <div className="max-h-72 overflow-y-auto space-y-2.5 border border-slate-100 rounded-lg p-3 bg-slate-50">
                  {groupMessages.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No messages yet.</p>
                  ) : (
                    groupMessages.map((m) => (
                      <div key={m.id} className="rounded-lg bg-white border border-slate-200 px-3.5 py-2 text-sm">
                        <p className="text-xs font-semibold text-[#0055A2]">{m.senderName}</p>
                        <p className="mt-0.5 text-slate-800">{m.body}</p>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={sendGroupMessage} className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Group message"
                    value={chatMsg}
                    onChange={(e) => setChatMsg(e.target.value)}
                    placeholder="Message your collaboration team..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
                    <Send className="h-4 w-4" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Team Members ({acceptedTeam.length})</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {acceptedTeam.map((m) => (
                <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{m.name}</p>
                    <p className="text-xs text-slate-500">{m.major}</p>
                  </div>
                  <span className="font-mono text-xs text-slate-500">{m.role}</span>
                </div>
              ))}
            </div>
          </div>

          {!alreadyRequested && collab.status !== 'COMPLETED' && (
            <form onSubmit={requestJoin} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900">Request to Join</h2>
              <textarea
                rows={3}
                value={joinMsg}
                onChange={(e) => setJoinMsg(e.target.value)}
                placeholder="Share your skills and how you'd like to contribute..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="w-full rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
                Send Join Request
              </button>
            </form>
          )}

          {isOwner && pendingApplicants.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">Pending Join Requests</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {pendingApplicants.map((a) => (
                  <div key={a.id} className="py-3 space-y-2">
                    <p className="text-sm font-semibold text-slate-900">{a.name} · {a.major}</p>
                    <p className="text-xs text-slate-600">{a.message}</p>
                    <button
                      type="button"
                      onClick={() => acceptMember(a.id)}
                      className="rounded-lg bg-[#0055A2] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Accept Teammate
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isAcceptedMember && collab.status === 'COMPLETED' && acceptedTeam.length > 1 && (
            <form onSubmit={submitReview} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <h2 className="font-display text-base font-bold text-slate-900">Review a Collaborator</h2>
              <select
                value={revieweeId}
                onChange={(e) => setRevieweeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {acceptedTeam
                  .filter((m) => m.userId !== user?.id)
                  .map((m) => (
                    <option key={m.userId} value={m.userId}>{m.name}</option>
                  ))}
              </select>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Stars</option>
                ))}
              </select>
              <textarea
                rows={2}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Write a review for your teammate..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button type="submit" className="w-full rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
                Submit Collaborator Review
              </button>
            </form>
          )}
        </aside>
      </div>
    </WorkspaceShell>
  );
}
