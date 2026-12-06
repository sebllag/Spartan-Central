import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Plus, Repeat } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { StatusText, WorkspaceShell } from '../components/Layout';

interface SkillExchangeItem {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  ownerMajor: string;
  ownerClassStanding: string;
  skillOffered: string;
  skillWanted: string;
  description: string;
  availability: string;
  meetingMethod: string;
  locationPref: string;
  deadline: string | null;
  status: string;
  matchedUserId: string | null;
  ownerConfirmed: boolean;
  partnerConfirmed: boolean;
}

export function SkillExchangeListPage() {
  const [exchanges, setExchanges] = useState<SkillExchangeItem[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (query = '') => {
    setLoading(true);
    try {
      const res = await apiRequest<{ exchanges: SkillExchangeItem[] }>(
        `/api/skill-exchanges?q=${encodeURIComponent(query)}`,
      );
      setExchanges(res.exchanges);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <WorkspaceShell
      title="Skill Exchange"
      subtitle="Trade skills directly with fellow SJSU students—no payment required."
      action={
        <Link
          to="/skill-exchange/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Post Skill Exchange</span>
        </Link>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(q);
        }}
        className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <input
          type="text"
          aria-label="Search skill exchanges"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search photography, calculus tutoring, web development..."
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
          Search
        </button>
      </form>

      <div className="mt-6 grid md:grid-cols-2 gap-6">
        {loading ? (
          <p className="col-span-2 py-12 text-center text-sm text-slate-500">Loading skill exchanges...</p>
        ) : exchanges.length === 0 ? (
          <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-10 text-center">
            <p className="text-sm text-slate-600">No skill exchange posts matched your search.</p>
          </div>
        ) : (
          exchanges.map((sx) => (
            <div key={sx.id} className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">
                    {sx.ownerName} · {sx.ownerMajor}
                  </span>
                  <StatusText status={sx.status} />
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-sm">
                  <div>
                    <span className="text-xs font-medium text-slate-500">Offering: </span>
                    <span className="font-semibold text-slate-900">{sx.skillOffered}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[#0055A2]">
                    <Repeat className="h-3.5 w-3.5 shrink-0" />
                    <span className="text-xs font-medium text-slate-500">Seeking: </span>
                    <span className="font-semibold text-slate-900">{sx.skillWanted}</span>
                  </div>
                </div>

                <p className="mt-3 text-sm text-slate-600 line-clamp-2">{sx.description}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>{sx.availability} · {sx.locationPref}</span>
                <Link to={`/skill-exchange/${sx.id}`} className="font-semibold text-[#0055A2] hover:underline">
                  View &amp; Propose
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NewSkillExchangePage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    skillOffered: '',
    skillWanted: '',
    description: '',
    availability: 'Weekdays after 3 PM',
    meetingMethod: 'In-person on campus or Zoom',
    locationPref: 'MLK Library',
    deadline: '',
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ exchange: SkillExchangeItem }>('/api/skill-exchanges', {
        method: 'POST',
        body: { ...form, deadline: form.deadline || null },
      });
      navigate(`/skill-exchange/${res.exchange.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <WorkspaceShell title="Post a Skill Exchange" subtitle="Offer a skill and request a peer trade with zero payment.">
      <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-slate-200 bg-white p-7 space-y-5">
        {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="sx-offered" className="block text-sm font-medium text-slate-700">Skill Offered</label>
            <input
              id="sx-offered"
              type="text"
              required
              value={form.skillOffered}
              onChange={(e) => setForm({ ...form, skillOffered: e.target.value })}
              placeholder="e.g., Photography"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sx-wanted" className="block text-sm font-medium text-slate-700">Skill Wanted</label>
            <input
              id="sx-wanted"
              type="text"
              required
              value={form.skillWanted}
              onChange={(e) => setForm({ ...form, skillWanted: e.target.value })}
              placeholder="e.g., CS 146 Tutoring"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label htmlFor="sx-desc" className="block text-sm font-medium text-slate-700">Exchange Details</label>
          <textarea
            id="sx-desc"
            rows={4}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="sx-avail" className="block text-sm font-medium text-slate-700">Availability</label>
            <input
              id="sx-avail"
              type="text"
              required
              value={form.availability}
              onChange={(e) => setForm({ ...form, availability: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sx-method" className="block text-sm font-medium text-slate-700">Meeting Method</label>
            <input
              id="sx-method"
              type="text"
              value={form.meetingMethod}
              onChange={(e) => setForm({ ...form, meetingMethod: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sx-loc" className="block text-sm font-medium text-slate-700">Location Preference</label>
            <input
              id="sx-loc"
              type="text"
              value={form.locationPref}
              onChange={(e) => setForm({ ...form, locationPref: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <button type="submit" className="rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A]">
          Publish Skill Exchange
        </button>
      </form>
    </WorkspaceShell>
  );
}

export function SkillExchangeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [exchange, setExchange] = useState<SkillExchangeItem | null>(null);
  const [proposals, setProposals] = useState<Array<{ id: string; proposerId: string; proposerName: string; proposerMajor: string; message: string; status: string }>>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Array<{ id: string; reviewerId: string; reviewerName: string; rating: number; comment: string }>>([]);
  const [propMsg, setPropMsg] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiRequest<{
        exchange: SkillExchangeItem;
        proposals: typeof proposals;
        conversationId: string | null;
        reviews: typeof reviews;
      }>(`/api/skill-exchanges/${encodeURIComponent(id)}`);
      setExchange(res.exchange);
      setProposals(res.proposals);
      setConversationId(res.conversationId);
      setReviews(res.reviews);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchange) return;
    setError('');
    try {
      await apiRequest(`/api/skill-exchanges/${exchange.id}/propose`, {
        method: 'POST',
        body: { message: propMsg },
      });
      setPropMsg('');
      setSuccess('Formal exchange proposal sent!');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const acceptProposal = async (proposalId: string) => {
    if (!exchange) return;
    await apiRequest(`/api/skill-exchanges/${exchange.id}/accept`, {
      method: 'POST',
      body: { proposalId },
    });
    setSuccess('Proposal accepted! Exchange is now in progress.');
    await load();
  };

  const confirmComplete = async () => {
    if (!exchange) return;
    await apiRequest(`/api/skill-exchanges/${exchange.id}/complete`, { method: 'POST' });
    setSuccess('Completion confirmation recorded.');
    await load();
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchange || !user) return;
    const revieweeId = user.id === exchange.ownerId ? exchange.matchedUserId : exchange.ownerId;
    if (!revieweeId) return;
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: {
          revieweeId,
          interactionType: 'SKILL_EXCHANGE',
          relatedEntityId: exchange.id,
          rating: Number(rating),
          comment: reviewComment,
        },
      });
      setReviewComment('');
      setSuccess('Skill exchange review submitted!');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!exchange) {
    return (
      <WorkspaceShell title="Skill Exchange">
        <p className="py-10 text-center text-sm text-slate-500">{error || 'Loading exchange...'}</p>
      </WorkspaceShell>
    );
  }

  const isOwner = user?.id === exchange.ownerId;
  const isMatchedParticipant = isOwner || user?.id === exchange.matchedUserId;
  const alreadyReviewed = reviews.some((r) => r.reviewerId === user?.id);

  return (
    <WorkspaceShell
      title={`${exchange.skillOffered} ↔ ${exchange.skillWanted}`}
      subtitle={`Posted by ${exchange.ownerName} · ${exchange.ownerMajor} · No payment required`}
      action={
        conversationId && (
          <Link to={`/messages?c=${conversationId}`} className="rounded-lg bg-[#0055A2] px-4 py-2 text-xs font-semibold text-white">
            Open Exchange Chat
          </Link>
        )
      }
    >
      {error && <div role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}

      <div className="max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Exchange Terms</h2>
            <StatusText status={exchange.status} />
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{exchange.description}</p>
          <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
            <div><span className="text-slate-400 block">Availability</span>{exchange.availability}</div>
            <div><span className="text-slate-400 block">Meeting Method</span>{exchange.meetingMethod}</div>
            <div><span className="text-slate-400 block">Campus Spot</span>{exchange.locationPref}</div>
          </div>

          {isMatchedParticipant && (exchange.status === 'IN_PROGRESS' || exchange.status === 'MATCHED') && (
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                Owner confirmed: <strong>{exchange.ownerConfirmed ? 'Yes' : 'Pending'}</strong> · Partner confirmed: <strong>{exchange.partnerConfirmed ? 'Yes' : 'Pending'}</strong>
              </div>
              <button
                type="button"
                onClick={confirmComplete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Confirm Exchange Complete</span>
              </button>
            </div>
          )}
        </div>

        {!isOwner && (exchange.status === 'OPEN' || exchange.status === 'PROPOSAL_SENT') && (
          <form onSubmit={sendProposal} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">Propose a Skill Exchange</h2>
            <textarea
              rows={3}
              required
              value={propMsg}
              onChange={(e) => setPropMsg(e.target.value)}
              placeholder="Explain what you can teach/deliver and propose meeting times..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
              Submit Formal Proposal
            </button>
          </form>
        )}

        {proposals.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Proposals ({proposals.length})</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {proposals.map((p) => (
                <div key={p.id} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{p.proposerName} · {p.proposerMajor}</p>
                    <p className="mt-1 text-sm text-slate-700">{p.message}</p>
                    <p className="mt-1 font-mono text-xs text-slate-500">{p.status}</p>
                  </div>
                  {isOwner && p.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => acceptProposal(p.id)}
                      className="rounded-lg bg-[#0055A2] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Accept Exchange
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {isMatchedParticipant && exchange.status === 'COMPLETED' && !alreadyReviewed && (
          <form onSubmit={submitReview} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">Review Your Exchange Partner</h2>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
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
              placeholder="How was the skill exchange?"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">
              Submit Review
            </button>
          </form>
        )}
      </div>
    </WorkspaceShell>
  );
}
