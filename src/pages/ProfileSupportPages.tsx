import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Flag, Star } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { ConfirmModal, ReportModal, StatusText, WorkspaceShell } from '../components/Layout';
import type { PublicUser, ServiceListingDTO } from '../shared/types';

export function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const targetUsername = username || currentUser?.username || '';
  const [profile, setProfile] = useState<PublicUser | null>(null);
  const [portfolio, setPortfolio] = useState<Array<{ id: string; title: string; description: string; fileUrl: string | null; externalUrl: string | null }>>([]);
  const [services, setServices] = useState<ServiceListingDTO[]>([]);
  const [reviews, setReviews] = useState<Array<{ id: string; rating: number; comment: string; reviewerName: string; interactionType: string; createdAt: string }>>([]);

  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [availability, setAvailability] = useState('');
  const [locationPreference, setLocationPreference] = useState('');
  const [portTitle, setPortTitle] = useState('');
  const [portDesc, setPortDesc] = useState('');
  const [portUrl, setPortUrl] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!targetUsername) return;
    try {
      const res = await apiRequest<{
        profile: PublicUser;
        portfolio: typeof portfolio;
        services: ServiceListingDTO[];
        reviews: typeof reviews;
      }>(`/api/profiles/${encodeURIComponent(targetUsername)}`);
      setProfile(res.profile);
      setPortfolio(res.portfolio);
      setServices(res.services);
      setReviews(res.reviews);
      setBio(res.profile.bio);
      setSkillsText(res.profile.skills.join(', '));
      setAvailability(res.profile.availability);
      setLocationPreference(res.profile.locationPreference);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [targetUsername]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOwn = Boolean(currentUser && profile && currentUser.id === profile.id);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    await apiRequest('/api/profile', {
      method: 'PATCH',
      body: {
        bio,
        availability,
        locationPreference,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      },
    });
    await refreshUser();
    await load();
    setMessage('Profile updated.');
  };

  const addPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/profile/portfolio', {
        method: 'POST',
        body: { title: portTitle, description: portDesc, externalUrl: portUrl || null },
      });
      setPortTitle('');
      setPortDesc('');
      setPortUrl('');
      await load();
      setMessage('Portfolio item added.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const deactivateAccount = async () => {
    await apiRequest('/api/auth/deactivate', { method: 'POST' });
    await logout();
    navigate('/');
  };

  if (!profile) {
    return (
      <WorkspaceShell title="Student Profile">
        <p className="py-12 text-center text-sm text-slate-500">{error || 'Loading profile...'}</p>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      title={`${profile.firstName} ${profile.lastName}`}
      subtitle={`@${profile.username} · ${profile.major} · ${profile.classStanding}`}
      action={
        !isOwn && (
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Report Profile</span>
          </button>
        )
      }
    >
      {message && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>}
      {error && <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">About</h2>
              <div className="flex items-center gap-1 font-mono text-sm font-semibold tabular-nums">
                <Star className="h-4 w-4 text-[#E5A823] fill-[#E5A823]" />
                <span>{profile.averageRating ? `${profile.averageRating} (${profile.reviewCount})` : 'No reviews yet'}</span>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{profile.bio || 'No bio added yet.'}</p>
            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs text-slate-600">
              <div><span className="text-slate-400 block">Availability</span>{profile.availability}</div>
              <div><span className="text-slate-400 block">Campus / Remote Preference</span>{profile.locationPreference}</div>
            </div>
            <p className="text-xs text-slate-600">
              Skills: <span className="text-slate-900">{profile.skills.join(' · ') || 'None listed'}</span>
            </p>
          </div>

          {isOwn && (
            <form onSubmit={saveProfile} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-slate-900">Edit Your Profile</h2>
              <div>
                <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700">Bio</label>
                <textarea id="prof-bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="prof-skills" className="block text-xs font-medium text-slate-700">Skills (comma separated)</label>
                <input id="prof-skills" type="text" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prof-avail" className="block text-xs font-medium text-slate-700">Availability</label>
                  <input id="prof-avail" type="text" value={availability} onChange={(e) => setAvailability(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label htmlFor="prof-loc" className="block text-xs font-medium text-slate-700">Location Preference</label>
                  <input id="prof-loc" type="text" value={locationPreference} onChange={(e) => setLocationPreference(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <button type="submit" className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white">Save Profile</button>
                <button type="button" onClick={() => setDeactivateOpen(true)} className="text-xs font-medium text-rose-700 hover:underline">
                  Deactivate Account
                </button>
              </div>
            </form>
          )}

          {/* Reviews */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Verified Peer Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No reviews yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{r.reviewerName} · {r.interactionType.replace(/_/g, ' ')}</span>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">{r.rating} / 5</span>
                    </div>
                    <p className="mt-1 text-sm text-slate-700">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900">Portfolio ({portfolio.length})</h2>
            {portfolio.length === 0 ? (
              <p className="text-sm text-slate-500">No portfolio items yet.</p>
            ) : (
              <div className="space-y-3">
                {portfolio.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-4">
                    <p className="font-semibold text-sm text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    {item.externalUrl && (
                      <p className="mt-1.5 font-mono text-xs text-[#0055A2] truncate">{item.externalUrl}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isOwn && (
              <form onSubmit={addPortfolio} className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-xs font-bold text-slate-700">Add Portfolio Example</p>
                <input
                  type="text"
                  required
                  value={portTitle}
                  onChange={(e) => setPortTitle(e.target.value)}
                  placeholder="Project title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <textarea
                  rows={2}
                  required
                  value={portDesc}
                  onChange={(e) => setPortDesc(e.target.value)}
                  placeholder="Brief description of deliverables..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <input
                  type="url"
                  value={portUrl}
                  onChange={(e) => setPortUrl(e.target.value)}
                  placeholder="https://github.com/... (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <button type="submit" className="w-full rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                  Add Portfolio Item
                </button>
              </form>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-bold text-slate-900">Active Services ({services.length})</h2>
            <div className="mt-3 divide-y divide-slate-100">
              {services.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                  <Link to={`/services/${s.id}`} className="font-medium text-[#0055A2] hover:underline truncate">
                    {s.title}
                  </Link>
                  <span className="font-mono text-xs text-slate-700 tabular-nums">
                    {s.isFree ? 'FREE' : `$${s.price}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <ReportModal
        open={reportOpen}
        contentType="PROFILE"
        contentId={profile.id}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => setMessage('Profile report submitted.')}
      />

      <ConfirmModal
        open={deactivateOpen}
        title="Deactivate SJSU Account"
        message="Deactivating your account signs you out and hides your listings until an administrator reactivates it."
        confirmLabel="Deactivate Account"
        onConfirm={deactivateAccount}
        onCancel={() => setDeactivateOpen(false)}
      />
    </WorkspaceShell>
  );
}

export function SupportPage() {
  const [tickets, setTickets] = useState<Array<{ id: string; subject: string; message: string; status: string; adminResponse: string | null; createdAt: string }>>([]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [projectId, setProjectId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ tickets: typeof tickets }>('/api/support-tickets');
      setTickets(res.tickets);
    } catch {
      // handled cleanly
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!subject.trim() || !message.trim()) {
      setError('Both subject and support message are required.');
      return;
    }
    try {
      await apiRequest('/api/support-tickets', {
        method: 'POST',
        body: { subject, message, projectId: projectId.trim() || null },
      });
      setSubject('');
      setMessage('');
      setProjectId('');
      setSuccess('Support request submitted to Spartan Central staff.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <WorkspaceShell title="Customer Support & Reporting" subtitle="Contact campus platform support or track your existing tickets.">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={submitTicket} className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Contact Support</h2>
          {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
          {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{success}</div>}
          <div>
            <label htmlFor="sup-subject" className="block text-sm font-medium text-slate-700">Subject</label>
            <input
              id="sup-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Question about project revision deadline"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="sup-proj" className="block text-sm font-medium text-slate-700">Related Project ID (optional)</label>
            <input
              id="sup-proj"
              type="text"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              placeholder="proj-..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="sup-msg" className="block text-sm font-medium text-slate-700">Message</label>
            <textarea
              id="sup-msg"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe how our team can help..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A]">
            Submit Support Request
          </button>
        </form>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">Your Support Tickets ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No support requests submitted yet.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {tickets.map((t) => (
                <div key={t.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900">{t.subject}</p>
                    <StatusText status={t.status} />
                  </div>
                  <p className="text-xs text-slate-600">{t.message}</p>
                  {t.adminResponse && (
                    <p className="mt-1.5 rounded-md bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-800">
                      <strong>Staff Response:</strong> {t.adminResponse}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}
