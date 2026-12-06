import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, FileText, Plus, RefreshCw, Upload } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest, readFileAsBase64 } from '../client/api';
import { ConfirmModal, StatusText, WorkspaceShell } from '../components/Layout';
import type { Category } from '../shared/types';
import { isDeadlineInFuture } from '../shared/validation';

interface ProjectRequestSummary {
  id: string;
  clientId: string;
  clientName?: string;
  title: string;
  description: string;
  categoryName: string;
  budget: number;
  isPaid: boolean;
  deadline: string;
  status: string;
  projectId: string | null;
  projectStatus: string | null;
  pendingApplicants: number;
  applicantCount: number;
}

interface FreelancerProjectSummary {
  id: string;
  requestId: string;
  title: string;
  description: string;
  categoryName: string;
  agreedPrice: number;
  deadline: string;
  status: string;
  clientName: string;
}

export function ProjectsListPage() {
  const [tab, setTab] = useState<'my' | 'open' | 'freelancer'>('my');
  const [myRequests, setMyRequests] = useState<ProjectRequestSummary[]>([]);
  const [openRequests, setOpenRequests] = useState<ProjectRequestSummary[]>([]);
  const [freelancerProjects, setFreelancerProjects] = useState<FreelancerProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{
      myRequests: ProjectRequestSummary[];
      openRequests: ProjectRequestSummary[];
      freelancerProjects: FreelancerProjectSummary[];
    }>('/api/projects')
      .then((res) => {
        setMyRequests(res.myRequests);
        setOpenRequests(res.openRequests);
        setFreelancerProjects(res.freelancerProjects);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <WorkspaceShell
      title="Projects & Service Requests"
      subtitle="Manage client requests, review freelancer proposals, and track active deliverables."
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
      <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'my' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Client Requests ({myRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('open')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'open' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Open Requests ({openRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('freelancer')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            tab === 'freelancer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Freelancer Work ({freelancerProjects.length})
        </button>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading projects...</p>
        ) : tab === 'my' ? (
          myRequests.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-600">You have not created any project requests yet.</p>
              <Link to="/projects/new" className="mt-3 inline-block text-sm font-semibold text-[#0055A2] hover:underline">
                Create your first project request
              </Link>
            </div>
          ) : (
            myRequests.map((r) => (
              <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <Link to={`/projects/${r.projectId || r.id}`} className="font-display text-base font-bold text-slate-900 hover:text-[#0055A2]">
                    {r.title}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">{r.description}</p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {r.categoryName} · Budget <span className="font-mono tabular-nums">${r.budget}</span> · Due {r.deadline.slice(0, 10)}
                    {r.pendingApplicants > 0 && ` · ${r.pendingApplicants} pending applicant(s)`}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <StatusText status={r.projectStatus || r.status} />
                  <Link
                    to={`/projects/${r.projectId || r.id}`}
                    className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Open
                  </Link>
                </div>
              </div>
            ))
          )
        ) : tab === 'open' ? (
          openRequests.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">No open requests right now.</p>
          ) : (
            openRequests.map((r) => (
              <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <Link to={`/projects/${r.id}`} className="font-display text-base font-bold text-slate-900 hover:text-[#0055A2]">
                    {r.title}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">{r.description}</p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Client: {r.clientName} · {r.categoryName} · <span className="font-mono tabular-nums">${r.budget}</span> · Due {r.deadline.slice(0, 10)}
                  </p>
                </div>
                <Link
                  to={`/projects/${r.id}`}
                  className="shrink-0 rounded-lg bg-[#0055A2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003F7A]"
                >
                  View &amp; Apply
                </Link>
              </div>
            ))
          )
        ) : freelancerProjects.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">No assigned freelancer projects yet.</p>
        ) : (
          freelancerProjects.map((p) => (
            <div key={p.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <Link to={`/projects/${p.id}`} className="font-display text-base font-bold text-slate-900 hover:text-[#0055A2]">
                  {p.title}
                </Link>
                <p className="mt-1 text-xs text-slate-500">
                  Client: {p.clientName} · Agreed <span className="font-mono tabular-nums">${p.agreedPrice}</span> · Due {p.deadline.slice(0, 10)}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <StatusText status={p.status} />
                <Link
                  to={`/projects/${p.id}`}
                  className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Manage Work
                </Link>
              </div>
            </div>
          ))
        )}
      </div>
    </WorkspaceShell>
  );
}

export function NewProjectRequestPage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    categoryId: 'cat-design',
    skillsNeeded: '',
    isPaid: true,
    budget: '75',
    deadline: '2026-12-28',
    availabilityRequirements: 'Flexible',
    collaboratorsNeeded: '1',
    visibility: 'SJSU_ONLY',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/api/categories').then((r) => {
      setCategories(r.categories);
    }).catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError('Project title cannot be blank.');
      return;
    }
    if (!form.description.trim()) {
      setError('Project description cannot be blank.');
      return;
    }
    const budgetNum = form.isPaid ? Number(form.budget) : 0;
    if (Number.isNaN(budgetNum) || budgetNum < 0) {
      setError('Budget cannot be negative.');
      return;
    }
    if (!isDeadlineInFuture(form.deadline)) {
      setError('Deadline cannot be in the past.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ request: { id: string } }>('/api/projects', {
        method: 'POST',
        body: {
          title: form.title,
          description: form.description,
          categoryId: form.categoryId,
          skillsNeeded: form.skillsNeeded.split(',').map((s) => s.trim()).filter(Boolean),
          isPaid: form.isPaid,
          budget: budgetNum,
          deadline: form.deadline,
          availabilityRequirements: form.availabilityRequirements,
          collaboratorsNeeded: Number(form.collaboratorsNeeded),
          visibility: form.visibility,
        },
      });
      navigate(`/projects/${res.request.id}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell title="Create Project Request" subtitle="Post a service request for verified SJSU freelancers.">
      <form onSubmit={handleSubmit} className="max-w-2xl rounded-xl border border-slate-200 bg-white p-7 space-y-5">
        {error && (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="proj-title" className="block text-sm font-medium text-slate-700">Project Title</label>
          <input
            id="proj-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Need a Logo for a Student Club"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="proj-desc" className="block text-sm font-medium text-slate-700">Description</label>
          <textarea
            id="proj-desc"
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe deliverables, goals, and campus context..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="proj-cat" className="block text-sm font-medium text-slate-700">Category</label>
            <select
              id="proj-cat"
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="proj-deadline" className="block text-sm font-medium text-slate-700">Deadline</label>
            <input
              id="proj-deadline"
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 items-end">
          <div className="flex items-center gap-2 py-2">
            <input
              id="proj-paid"
              type="checkbox"
              checked={form.isPaid}
              onChange={(e) => setForm({ ...form, isPaid: e.target.checked })}
              className="h-4 w-4"
            />
            <label htmlFor="proj-paid" className="text-sm font-medium text-slate-700">Paid project</label>
          </div>
          <div>
            <label htmlFor="proj-budget" className="block text-sm font-medium text-slate-700">Budget (USD)</label>
            <input
              id="proj-budget"
              type="number"
              disabled={!form.isPaid}
              value={form.isPaid ? form.budget : '0'}
              onChange={(e) => setForm({ ...form, budget: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="proj-collab-count" className="block text-sm font-medium text-slate-700">Freelancers Needed</label>
            <input
              id="proj-collab-count"
              type="number"
              min="1"
              max="20"
              value={form.collaboratorsNeeded}
              onChange={(e) => setForm({ ...form, collaboratorsNeeded: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="proj-skills" className="block text-sm font-medium text-slate-700">Skills Needed (comma separated)</label>
          <input
            id="proj-skills"
            type="text"
            value={form.skillsNeeded}
            onChange={(e) => setForm({ ...form, skillsNeeded: e.target.value })}
            placeholder="Illustrator, Figma, Typography"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A] disabled:opacity-50"
          >
            {submitting ? 'Publishing...' : 'Publish Project Request'}
          </button>
          <Link to="/projects" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700">
            Cancel
          </Link>
        </div>
      </form>
    </WorkspaceShell>
  );
}

interface ProjectDetailPayload {
  request: ProjectRequestSummary & { skillsNeeded: string[]; clientUsername: string };
  project: {
    id: string;
    requestId: string;
    clientId: string;
    freelancerId: string;
    clientName: string;
    freelancerName: string;
    freelancerUsername: string;
    agreedPrice: number;
    status: string;
    completedAt: string | null;
  } | null;
  isParticipant: boolean;
  applications: Array<{
    id: string;
    freelancerId: string;
    freelancerName: string;
    freelancerMajor: string;
    freelancerStanding: string;
    proposalMessage: string;
    proposedPrice: number;
    estimatedTimeline: string;
    status: string;
  }>;
  submissions: Array<{
    id: string;
    submitterName: string;
    message: string;
    versionNumber: number;
    createdAt: string;
    files: Array<{ id: string; fileName: string; fileUrl: string; mimeType: string; fileSize: number }>;
  }>;
  revisions: Array<{
    id: string;
    details: string;
    createdAt: string;
    resolvedAt: string | null;
  }>;
  history: Array<{ id: string; eventType: string; summary: string; actorName: string; createdAt: string }>;
  payment: { id: string; amount: number; status: string; simulatedMethod: string; providerReference: string } | null;
  conversationId: string | null;
  reviews: Array<{ id: string; reviewerId: string; reviewerName: string; rating: number; comment: string }>;
}

export function ProjectDetailPage({ mode = 'overview' }: { mode?: 'overview' | 'submitted-work' | 'revisions' }) {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<ProjectDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Proposal form
  const [proposalMessage, setProposalMessage] = useState('');
  const [proposedPrice, setProposedPrice] = useState('');
  const [estimatedTimeline, setEstimatedTimeline] = useState('4 days');

  // Submission / Resubmission form
  const [subMessage, setSubMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [simFileName, setSimFileName] = useState('deliverable-final.pdf');

  // Revision request form
  const [revisionDetails, setRevisionDetails] = useState('');

  // Confirmation modal
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Review form
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Simulated Payment form
  const [payMethod, setPayMethod] = useState('SIMULATED_CREDIT_CARD');
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [cardExp, setCardExp] = useState('12/30');
  const [cardCvv, setCardCvv] = useState('123');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiRequest<ProjectDetailPayload>(`/api/projects/${encodeURIComponent(id)}`);
      setData(res);
      setProposedPrice(String(res.request.budget));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/projects/${data.request.id}/apply`, {
        method: 'POST',
        body: {
          proposalMessage,
          proposedPrice: Number(proposedPrice),
          estimatedTimeline,
          relevantSkills: data.request.skillsNeeded,
        },
      });
      setSuccess('Proposal submitted to client.');
      setProposalMessage('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const acceptApplicant = async (applicationId: string) => {
    if (!data) return;
    setError('');
    try {
      await apiRequest(`/api/projects/${data.request.id}/accept-freelancer`, {
        method: 'POST',
        body: { applicationId },
      });
      setSuccess('Freelancer accepted! Project is now in progress.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submitWork = async (isResubmit: boolean) => {
    if (!data?.project) return;
    setError('');
    setSuccess('');
    try {
      let filePayload;
      if (selectedFile) {
        const base64 = await readFileAsBase64(selectedFile);
        filePayload = {
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/pdf',
          fileSize: selectedFile.size || 1024,
          contentBase64: base64,
        };
      } else {
        filePayload = {
          fileName: simFileName,
          mimeType: simFileName.endsWith('.png') ? 'image/png' : 'application/pdf',
          fileSize: 204800,
          simulateOnly: true,
        };
      }

      const endpoint = isResubmit
        ? `/api/projects/${data.project.id}/resubmit`
        : `/api/projects/${data.project.id}/submissions`;

      await apiRequest(endpoint, {
        method: 'POST',
        body: { message: subMessage, files: [filePayload] },
      });
      setSubMessage('');
      setSelectedFile(null);
      setSuccess(isResubmit ? 'Updated revision uploaded (RESUBMITTED).' : 'Project deliverables submitted for client review.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRequestRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project) return;
    setError('');
    setSuccess('');
    if (!revisionDetails.trim()) {
      setError('Revision instructions cannot be blank or whitespace-only.');
      return;
    }
    try {
      await apiRequest(`/api/projects/${data.project.id}/request-revision`, {
        method: 'POST',
        body: { details: revisionDetails },
      });
      setRevisionDetails('');
      setSuccess('Revision request sent to freelancer.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleConfirmCompletion = async () => {
    if (!data?.project) return;
    setError('');
    setConfirmOpen(false);
    try {
      await apiRequest(`/api/projects/${data.project.id}/confirm`, { method: 'POST' });
      setSuccess('Project confirmed completed! You can now leave a peer review.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSimulatedPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project) return;
    setError('');
    try {
      const res = await apiRequest<{ payment: { providerReference: string; message: string } }>(
        `/api/projects/${data.project.id}/pay`,
        {
          method: 'POST',
          body: {
            method: payMethod,
            cardNumber,
            expiration: cardExp,
            cvv: cardCvv,
            campusId: '01234567',
          },
        },
      );
      setSuccess(`${res.payment.message} (${res.payment.providerReference})`);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.project || !user) return;
    setError('');
    const revieweeId =
      user.id === data.project.clientId ? data.project.freelancerId : data.project.clientId;
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: {
          revieweeId,
          interactionType: 'PROJECT',
          relatedEntityId: data.project.id,
          rating: Number(rating),
          comment: reviewComment,
        },
      });
      setReviewComment('');
      setSuccess('Review published to peer profile.');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) {
    return (
      <WorkspaceShell title="Project Workspace">
        <p className="py-12 text-center text-sm text-slate-500">Loading project workspace...</p>
      </WorkspaceShell>
    );
  }

  if (!data) {
    return (
      <WorkspaceShell title="Project Not Found">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-rose-700">{error || 'Project could not be loaded.'}</p>
        </div>
      </WorkspaceShell>
    );
  }

  const { request, project } = data;
  const isClient = user?.id === request.clientId;
  const isFreelancer = project ? user?.id === project.freelancerId : false;
  const currentStatus = project ? project.status : request.status;
  const alreadyReviewed = data.reviews.some((r) => r.reviewerId === user?.id);

  // Enforce strict unauthorized view on /submitted-work route
  if (mode === 'submitted-work' && !data.isParticipant) {
    return (
      <WorkspaceShell title="Access Denied">
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
          <h2 className="font-display text-lg font-bold text-rose-900">Unauthorized Access</h2>
          <p className="mt-1 text-sm text-rose-700">
            Only the project client or assigned freelancer may view submitted project files.
          </p>
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      title={request.title}
      subtitle={`${request.categoryName} · Budget $${request.budget} · Due ${request.deadline.slice(0, 10)}`}
      action={
        data.conversationId && (
          <Link
            to={`/messages?c=${data.conversationId}`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            Open Project Chat
          </Link>
        )
      }
    >
      {error && <div role="alert" className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{success}</div>}

      {/* Project Sub-Nav */}
      {project && data.isParticipant && (
        <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 text-sm">
          <Link
            to={`/projects/${project.id}`}
            className={`px-3 py-1.5 rounded-md font-medium ${mode === 'overview' ? 'bg-[#0055A2] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Workspace
          </Link>
          <Link
            to={`/projects/${project.id}/submitted-work`}
            className={`px-3 py-1.5 rounded-md font-medium ${mode === 'submitted-work' ? 'bg-[#0055A2] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Submitted Work ({data.submissions.length})
          </Link>
          <Link
            to={`/projects/${project.id}/revisions`}
            className={`px-3 py-1.5 rounded-md font-medium ${mode === 'revisions' ? 'bg-[#0055A2] text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            Revisions ({data.revisions.length})
          </Link>
          <div className="ml-auto">
            <StatusText status={currentStatus} />
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Request Brief */}
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-slate-900">Project Brief</h2>
              <StatusText status={currentStatus} />
            </div>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">{request.description}</p>
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-6 text-xs text-slate-600">
              <span>Client: <strong className="text-slate-900">{request.clientName}</strong></span>
              {project && <span>Freelancer: <strong className="text-slate-900">{project.freelancerName}</strong></span>}
              <span>Skills: {request.skillsNeeded.join(', ') || 'General'}</span>
            </div>
          </div>

          {/* Open Request: Freelancer Application Form */}
          {!project && request.status === 'OPEN' && !isClient && (
            <form onSubmit={handleApply} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">Apply as a Student Freelancer</h2>
              <div>
                <label htmlFor="prop-msg" className="block text-sm font-medium text-slate-700">Proposal Message</label>
                <textarea
                  id="prop-msg"
                  rows={3}
                  required
                  value={proposalMessage}
                  onChange={(e) => setProposalMessage(e.target.value)}
                  placeholder="Describe your relevant SJSU experience and deliverables plan..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prop-price" className="block text-sm font-medium text-slate-700">Proposed Price ($)</label>
                  <input
                    id="prop-price"
                    type="number"
                    min="0"
                    required
                    value={proposedPrice}
                    onChange={(e) => setProposedPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="prop-time" className="block text-sm font-medium text-slate-700">Estimated Timeline</label>
                  <input
                    id="prop-time"
                    type="text"
                    required
                    value={estimatedTimeline}
                    onChange={(e) => setEstimatedTimeline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button type="submit" className="rounded-lg bg-[#0055A2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#003F7A]">
                Send Application
              </button>
            </form>
          )}

          {/* Client: Review Applicants */}
          {!project && isClient && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Freelancer Applications ({data.applications.length})</h2>
              {data.applications.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No applications yet. Verified students can apply from the Open Requests tab.</p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {data.applications.map((a) => (
                    <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm text-slate-900">
                          {a.freelancerName} · <span className="text-slate-500 font-normal">{a.freelancerMajor} ({a.freelancerStanding})</span>
                        </p>
                        <p className="mt-1 text-sm text-slate-700">{a.proposalMessage}</p>
                        <p className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                          Proposed: ${a.proposedPrice} · Timeline: {a.estimatedTimeline} · {a.status}
                        </p>
                      </div>
                      {a.status === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => acceptApplicant(a.id)}
                          className="shrink-0 rounded-lg bg-[#0055A2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003F7A]"
                        >
                          Accept &amp; Start Project
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Submitted Work Section (Only participants) */}
          {project && data.isParticipant && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">Submitted Deliverables</h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">{data.submissions.length} version(s)</span>
              </div>

              {data.submissions.length === 0 ? (
                <p className="text-sm text-slate-500">No work has been submitted yet.</p>
              ) : (
                <div className="space-y-4">
                  {data.submissions.map((sub) => (
                    <div key={sub.id} className="rounded-lg border border-slate-200 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0055A2]">Version {sub.versionNumber}</span>
                        <span>{sub.submitterName} · {sub.createdAt.slice(0, 10)}</span>
                      </div>
                      <p className="text-sm text-slate-800">{sub.message}</p>
                      <div className="pt-2 space-y-1.5">
                        {sub.files.map((f) => (
                          <div key={f.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="h-4 w-4 text-[#0055A2] shrink-0" />
                              <span className="font-mono text-slate-900 truncate">{f.fileName}</span>
                            </div>
                            <span className="font-mono text-slate-500 tabular-nums shrink-0">
                              {(f.fileSize / 1024).toFixed(0)} KB
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Freelancer: Initial Submission or Resubmission */}
              {isFreelancer && (project.status === 'IN_PROGRESS' || project.status === 'MATCHED' || project.status === 'REVISION_REQUESTED') && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Upload className="h-4 w-4 text-[#0055A2]" />
                    <span>
                      {project.status === 'REVISION_REQUESTED' ? 'Submit Revised Version' : 'Submit Completed Work'}
                    </span>
                  </h3>
                  <div>
                    <label htmlFor="sub-notes" className="block text-xs font-medium text-slate-700">Submission Notes</label>
                    <textarea
                      id="sub-notes"
                      rows={2}
                      value={subMessage}
                      onChange={(e) => setSubMessage(e.target.value)}
                      placeholder="Summarize what files are included..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sub-file" className="block text-xs font-medium text-slate-700">Choose File (up to 1 GB)</label>
                      <input
                        id="sub-file"
                        type="file"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                        className="mt-1 block w-full text-xs text-slate-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-filename" className="block text-xs font-medium text-slate-700">Or Simulated Dev Filename</label>
                      <input
                        id="sim-filename"
                        type="text"
                        value={simFileName}
                        onChange={(e) => setSimFileName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => submitWork(project.status === 'REVISION_REQUESTED')}
                    className="rounded-lg bg-[#0055A2] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003F7A]"
                  >
                    {project.status === 'REVISION_REQUESTED' ? 'Upload Resubmission' : 'Submit Work for Review'}
                  </button>
                </div>
              )}

              {/* Client: Confirm Completion or Request Revision */}
              {isClient && (project.status === 'SUBMITTED' || project.status === 'RESUBMITTED') && (
                <div className="pt-4 border-t border-slate-200 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900">Client Decision Required</h3>
                      <p className="text-xs text-slate-600">Review the files above, then confirm completion or request changes.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Confirm Completed Work</span>
                    </button>
                  </div>

                  <form onSubmit={handleRequestRevision} className="pt-4 border-t border-slate-200 space-y-3">
                    <label htmlFor="rev-details" className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Request Revisions</span>
                    </label>
                    <textarea
                      id="rev-details"
                      rows={2}
                      value={revisionDetails}
                      onChange={(e) => setRevisionDetails(e.target.value)}
                      placeholder="e.g., Replace the blue logo with the SJSU gold logo and upload the final PNG and SVG files."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      Send Revision Request
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Revision History */}
          {project && data.isParticipant && data.revisions.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Revision Requests</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {data.revisions.map((r) => (
                  <div key={r.id} className="py-3">
                    <p className="text-sm text-slate-800">{r.details}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Requested {r.createdAt.slice(0, 10)} · {r.resolvedAt ? `Resolved ${r.resolvedAt.slice(0, 10)}` : 'Pending resubmission'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Post-Completion Review */}
          {project && data.isParticipant && project.status === 'COMPLETED' && !alreadyReviewed && (
            <form onSubmit={handleSubmitReview} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900">Leave a Verified Peer Review</h2>
              <div>
                <label htmlFor="rev-rating" className="block text-sm font-medium text-slate-700">Rating (1–5 stars)</label>
                <select
                  id="rev-rating"
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white font-mono"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} Stars</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rev-comment" className="block text-sm font-medium text-slate-700">Written Review</label>
                <textarea
                  id="rev-comment"
                  rows={3}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share feedback on communication, quality, and timeliness..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="rounded-lg bg-[#0055A2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#003F7A]">
                Publish Review
              </button>
            </form>
          )}
        </div>

        {/* Sidebar: Simulated Payment & Project History */}
        <aside className="lg:col-span-4 space-y-6">
          {project && data.isParticipant && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#0055A2]" />
                  <span>Simulated Payment</span>
                </h2>
                <StatusText status={data.payment?.status || 'UNPAID'} />
              </div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                ${project.agreedPrice.toFixed(2)}
              </p>
              {data.payment ? (
                <div className="text-xs text-slate-600 space-y-1">
                  <p>Method: {data.payment.simulatedMethod}</p>
                  <p className="font-mono">Ref: {data.payment.providerReference}</p>
                </div>
              ) : isClient ? (
                <form onSubmit={handleSimulatedPay} className="space-y-3 pt-2 border-t border-slate-100">
                  <p className="text-xs text-slate-500">Test mode only — no real money processed.</p>
                  <select
                    aria-label="Simulated payment method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="SIMULATED_CREDIT_CARD">Simulated Credit Card</option>
                    <option value="SIMULATED_DEBIT_CARD">Simulated Debit Card</option>
                    <option value="SIMULATED_CAMPUS_PAYMENT">Simulated Tower Card</option>
                  </select>
                  {(payMethod === 'SIMULATED_CREDIT_CARD' || payMethod === 'SIMULATED_DEBIT_CARD') && (
                    <div className="space-y-2">
                      <input
                        type="text"
                        aria-label="Test card number"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          aria-label="Expiration"
                          value={cardExp}
                          onChange={(e) => setCardExp(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                        />
                        <input
                          type="text"
                          aria-label="CVV"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                  <button type="submit" className="w-full rounded-lg bg-[#0055A2] px-4 py-2 text-xs font-semibold text-white">
                    Authorize Simulated Payment
                  </button>
                </form>
              ) : (
                <p className="text-xs text-slate-500">Awaiting client simulated payment.</p>
              )}
            </div>
          )}

          {project && data.isParticipant && data.history.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-bold text-slate-900">Project History</h2>
              <div className="mt-3 space-y-3">
                {data.history.map((h) => (
                  <div key={h.id} className="text-xs border-b border-slate-100 pb-2 last:border-0">
                    <p className="font-medium text-slate-900">{h.summary}</p>
                    <p className="text-slate-500 mt-0.5">{h.actorName} · {h.createdAt.slice(0, 10)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Completed Work"
        message="Confirming marks this project COMPLETED, locks further file submissions, and opens peer reviews for both participants."
        confirmLabel="Confirm Completion"
        onConfirm={handleConfirmCompletion}
        onCancel={() => setConfirmOpen(false)}
      />
    </WorkspaceShell>
  );
}
