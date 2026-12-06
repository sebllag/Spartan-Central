import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { ProjectStatus } from '../../shared/types';
import {
  isSafeHttpOrRelativeUrl,
  projectApplicationSchema,
  projectRequestSchema,
  revisionRequestSchema,
} from '../../shared/validation';
import {
  canConfirmProject,
  canRequestRevision,
  canResubmitWork,
  canSubmitInitialWork,
  canViewSubmittedWork,
} from '../../shared/workflows';
import { paymentAdapter, type SimulatedPaymentMethod } from '../adapters/paymentAdapter';
import { storageAdapter } from '../adapters/storageAdapter';
import { newId } from '../db';
import {
  type AuthedRequest,
  createNotification,
  requireVerifiedUser,
} from '../middleware/auth';

export function createProjectRouter(db: DatabaseSync): Router {
  const router = Router();

  function resolveProjectAndRequest(idOrRequestId: string) {
    let project = db
      .prepare('SELECT * FROM projects WHERE id = ? OR request_id = ?')
      .get(idOrRequestId, idOrRequestId) as Record<string, unknown> | undefined;
    let request: Record<string, unknown> | undefined;
    if (project) {
      request = db
        .prepare('SELECT r.*, c.name as category_name FROM project_requests r JOIN categories c ON c.id = r.category_id WHERE r.id = ?')
        .get(String(project.request_id)) as Record<string, unknown> | undefined;
    } else {
      request = db
        .prepare('SELECT r.*, c.name as category_name FROM project_requests r JOIN categories c ON c.id = r.category_id WHERE r.id = ?')
        .get(idOrRequestId) as Record<string, unknown> | undefined;
    }
    return { project, request };
  }

  function getSubmissionCount(projectId: string): number {
    const row = db
      .prepare('SELECT COUNT(*) as cnt FROM project_submissions WHERE project_id = ?')
      .get(projectId) as { cnt: number };
    return Number(row?.cnt || 0);
  }

  router.get('/projects', requireVerifiedUser, (req: AuthedRequest, res) => {
    const uid = req.user!.id;

    const myRequests = db
      .prepare(
        `SELECT r.*, c.name as category_name, p.id as project_id, p.status as project_status, p.freelancer_id,
                u.first_name as freelancer_first, u.last_name as freelancer_last,
                (SELECT COUNT(*) FROM project_applications a WHERE a.request_id = r.id AND a.status = 'PENDING') as pending_applicants
         FROM project_requests r
         JOIN categories c ON c.id = r.category_id
         LEFT JOIN projects p ON p.request_id = r.id
         LEFT JOIN users u ON u.id = p.freelancer_id
         WHERE r.client_id = ? AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC`,
      )
      .all(uid) as Array<Record<string, unknown>>;

    const openRequests = db
      .prepare(
        `SELECT r.*, c.name as category_name, u.first_name as client_first, u.last_name as client_last,
                pr.username as client_username,
                (SELECT COUNT(*) FROM project_applications a WHERE a.request_id = r.id) as applicant_count
         FROM project_requests r
         JOIN categories c ON c.id = r.category_id
         JOIN users u ON u.id = r.client_id
         LEFT JOIN profiles pr ON pr.user_id = u.id
         WHERE r.status = 'OPEN' AND r.moderation_status = 'VISIBLE' AND u.is_active = 1
         ORDER BY r.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const freelancerProjects = db
      .prepare(
        `SELECT p.*, r.title, r.description, r.deadline, r.budget, c.name as category_name,
                u.first_name as client_first, u.last_name as client_last, pr.username as client_username
         FROM projects p
         JOIN project_requests r ON r.id = p.request_id
         JOIN categories c ON c.id = r.category_id
         JOIN users u ON u.id = p.client_id
         LEFT JOIN profiles pr ON pr.user_id = u.id
         WHERE p.freelancer_id = ? AND r.moderation_status = 'VISIBLE'
         ORDER BY p.updated_at DESC`,
      )
      .all(uid) as Array<Record<string, unknown>>;

    res.json({
      myRequests: myRequests.map(formatRequestRow),
      openRequests: openRequests.map(formatRequestRow),
      freelancerProjects: freelancerProjects.map((p) => ({
        id: String(p.id),
        requestId: String(p.request_id),
        title: String(p.title),
        description: String(p.description),
        categoryName: String(p.category_name),
        agreedPrice: Number(p.agreed_price),
        deadline: String(p.deadline),
        status: String(p.status),
        clientId: String(p.client_id),
        clientName: `${p.client_first} ${p.client_last}`,
        clientUsername: String(p.client_username || p.client_id),
        updatedAt: String(p.updated_at),
      })),
    });
  });

  router.post('/projects', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = projectRequestSchema.safeParse({
      ...req.body,
      budget:
        req.body?.isPaid === false
          ? 0
          : req.body?.budget !== undefined && req.body?.budget !== ''
            ? Number(req.body.budget)
            : -1,
      collaboratorsNeeded:
        req.body?.collaboratorsNeeded !== undefined ? Number(req.body.collaboratorsNeeded) : 1,
    });

    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid project request',
        issues: parsed.error.issues,
      });
      return;
    }

    const d = parsed.data;
    if (!isSafeHttpOrRelativeUrl(d.attachmentUrl)) {
      res.status(400).json({ error: 'Invalid attachment URL' });
      return;
    }

    const cat = db
      .prepare('SELECT id, name FROM categories WHERE id = ? AND is_active = 1')
      .get(d.categoryId) as { id: string; name: string } | undefined;
    if (!cat) {
      res.status(400).json({ error: 'Selected category was not found' });
      return;
    }

    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO project_requests (
        id, client_id, title, description, category_id, skills_needed_json, budget, is_paid,
        deadline, availability_requirements, collaborators_needed, visibility, attachment_url, status, moderation_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 'VISIBLE', ?, ?)`,
    ).run(
      id,
      req.user!.id,
      d.title,
      d.description,
      d.categoryId,
      JSON.stringify(d.skillsNeeded),
      d.isPaid ? d.budget : 0,
      d.isPaid ? 1 : 0,
      d.deadline,
      d.availabilityRequirements,
      d.collaboratorsNeeded,
      d.visibility,
      d.attachmentUrl ?? null,
      now,
      now,
    );

    const created = db
      .prepare(
        `SELECT r.*, c.name as category_name
         FROM project_requests r
         JOIN categories c ON c.id = r.category_id
         WHERE r.id = ?`,
      )
      .get(id) as Record<string, unknown>;

    res.status(201).json({ request: formatRequestRow(created) });
  });

  router.get('/projects/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { project, request } = resolveProjectAndRequest(id);
    if (!request) {
      res.status(404).json({ error: 'Project or project request not found' });
      return;
    }

    if (request.moderation_status !== 'VISIBLE' && req.user!.role !== 'ADMIN') {
      res.status(404).json({ error: 'Project not available' });
      return;
    }

    const isClient = req.user!.id === request.client_id;
    const isFreelancer = project ? req.user!.id === project.freelancer_id : false;
    const isAdmin = req.user!.role === 'ADMIN';
    const isParticipant = isClient || isFreelancer || isAdmin;

    // Applications only visible to client or admin (or applicant's own application)
    let applications: Array<Record<string, unknown>> = [];
    const rawApps = db
      .prepare(
        `SELECT a.*, u.first_name, u.last_name, u.major, u.class_standing, pr.username
         FROM project_applications a
         JOIN users u ON u.id = a.freelancer_id
         LEFT JOIN profiles pr ON pr.user_id = u.id
         WHERE a.request_id = ?
         ORDER BY a.created_at DESC`,
      )
      .all(String(request.id)) as Array<Record<string, unknown>>;

    applications = rawApps
      .filter((a) => isClient || isAdmin || a.freelancer_id === req.user!.id)
      .map((a) => ({
        id: String(a.id),
        requestId: String(a.request_id),
        freelancerId: String(a.freelancer_id),
        freelancerName: `${a.first_name} ${a.last_name}`,
        freelancerUsername: String(a.username || a.freelancer_id),
        freelancerMajor: String(a.major),
        freelancerStanding: String(a.class_standing),
        proposalMessage: String(a.proposal_message),
        proposedPrice: Number(a.proposed_price),
        estimatedTimeline: String(a.estimated_timeline),
        relevantSkills: JSON.parse(String(a.relevant_skills_json || '[]')),
        attachmentUrl: a.attachment_url ? String(a.attachment_url) : null,
        status: String(a.status),
        createdAt: String(a.created_at),
      }));

    // Private project artifacts ONLY returned to participants
    let submissions: Array<Record<string, unknown>> = [];
    let revisions: Array<Record<string, unknown>> = [];
    let history: Array<Record<string, unknown>> = [];
    let payment: Record<string, unknown> | null = null;
    let conversationId: string | null = null;
    let clientUser: Record<string, unknown> | undefined;
    let freelancerUser: Record<string, unknown> | undefined;

    clientUser = db
      .prepare(
        `SELECT u.id, u.first_name, u.last_name, u.major, u.class_standing, p.username
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`,
      )
      .get(String(request.client_id)) as Record<string, unknown> | undefined;

    if (project) {
      freelancerUser = db
        .prepare(
          `SELECT u.id, u.first_name, u.last_name, u.major, u.class_standing, p.username
           FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`,
        )
        .get(String(project.freelancer_id)) as Record<string, unknown> | undefined;

      if (isParticipant) {
        submissions = loadSubmissionsForProject(db, String(project.id));
        const revRows = db
          .prepare('SELECT * FROM revision_requests WHERE project_id = ? ORDER BY created_at DESC')
          .all(String(project.id)) as Array<Record<string, unknown>>;
        revisions = revRows.map((r) => ({
          id: String(r.id),
          projectId: String(r.project_id),
          clientId: String(r.client_id),
          details: String(r.details),
          attachmentUrl: r.attachment_url ? String(r.attachment_url) : null,
          createdAt: String(r.created_at),
          resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
        }));

        const histRows = db
          .prepare(
            `SELECT h.*, u.first_name, u.last_name
             FROM project_history h
             JOIN users u ON u.id = h.actor_id
             WHERE h.project_id = ?
             ORDER BY h.created_at DESC`,
          )
          .all(String(project.id)) as Array<Record<string, unknown>>;
        history = histRows.map((h) => ({
          id: String(h.id),
          eventType: String(h.event_type),
          summary: String(h.summary),
          actorName: `${h.first_name} ${h.last_name}`,
          createdAt: String(h.created_at),
        }));

        const payRow = db
          .prepare('SELECT * FROM payments WHERE project_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(String(project.id)) as Record<string, unknown> | undefined;
        if (payRow) {
          payment = {
            id: String(payRow.id),
            amount: Number(payRow.amount),
            currency: String(payRow.currency),
            status: String(payRow.status),
            simulatedMethod: String(payRow.simulated_method),
            providerReference: String(payRow.provider_reference),
            createdAt: String(payRow.created_at),
          };
        }

        const conv = db
          .prepare('SELECT id FROM conversations WHERE project_id = ? LIMIT 1')
          .get(String(project.id)) as { id: string } | undefined;
        conversationId = conv?.id ?? null;
      }
    }

    const existingReviews = project
      ? (db
          .prepare(
            `SELECT r.*, u.first_name, u.last_name
             FROM reviews r JOIN users u ON u.id = r.reviewer_id
             WHERE r.related_entity_id = ? AND r.moderation_status = 'VISIBLE'`,
          )
          .all(String(project.id)) as Array<Record<string, unknown>>)
      : [];

    res.json({
      request: {
        ...formatRequestRow(request),
        clientName: clientUser ? `${clientUser.first_name} ${clientUser.last_name}` : 'SJSU Client',
        clientUsername: clientUser?.username ? String(clientUser.username) : String(request.client_id),
      },
      project: project
        ? {
            id: String(project.id),
            requestId: String(project.request_id),
            clientId: String(project.client_id),
            freelancerId: String(project.freelancer_id),
            clientName: clientUser ? `${clientUser.first_name} ${clientUser.last_name}` : 'SJSU Client',
            freelancerName: freelancerUser
              ? `${freelancerUser.first_name} ${freelancerUser.last_name}`
              : 'SJSU Freelancer',
            freelancerUsername: freelancerUser?.username
              ? String(freelancerUser.username)
              : String(project.freelancer_id),
            agreedPrice: Number(project.agreed_price),
            status: String(project.status),
            startedAt: project.started_at ? String(project.started_at) : null,
            completedAt: project.completed_at ? String(project.completed_at) : null,
            createdAt: String(project.created_at),
            updatedAt: String(project.updated_at),
          }
        : null,
      isParticipant,
      applications,
      submissions,
      revisions,
      history,
      payment,
      conversationId,
      reviews: existingReviews.map((r) => ({
        id: String(r.id),
        reviewerId: String(r.reviewer_id),
        revieweeId: String(r.reviewee_id),
        reviewerName: `${r.first_name} ${r.last_name}`,
        rating: Number(r.rating),
        comment: String(r.comment),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.patch('/projects/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { project, request } = resolveProjectAndRequest(id);
    if (!request) {
      res.status(404).json({ error: 'Project request not found' });
      return;
    }
    if (request.client_id !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only the project owner can edit this request' });
      return;
    }

    const newStatus = typeof req.body?.status === 'string' ? req.body.status : undefined;
    const now = new Date().toISOString();

    if (newStatus === 'CANCELLED') {
      db.prepare("UPDATE project_requests SET status = 'CANCELLED', updated_at = ? WHERE id = ?").run(
        now,
        String(request.id),
      );
      if (project) {
        db.prepare("UPDATE projects SET status = 'CANCELLED', updated_at = ? WHERE id = ?").run(
          now,
          String(project.id),
        );
        db.prepare(
          `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
           VALUES (?, ?, ?, 'CANCELLED', 'Project cancelled by client.', ?)`,
        ).run(newId(), String(project.id), req.user!.id, now);
      }
      res.json({ ok: true, status: 'CANCELLED' });
      return;
    }

    const title = req.body?.title !== undefined ? String(req.body.title) : String(request.title);
    const description =
      req.body?.description !== undefined ? String(req.body.description) : String(request.description);
    const budget =
      req.body?.budget !== undefined ? Number(req.body.budget) : Number(request.budget);
    const deadline =
      req.body?.deadline !== undefined ? String(req.body.deadline) : String(request.deadline);

    const parsed = projectRequestSchema.safeParse({
      title,
      description,
      categoryId: String(request.category_id),
      skillsNeeded: JSON.parse(String(request.skills_needed_json || '[]')),
      budget,
      isPaid: Number(request.is_paid) === 1,
      deadline,
      availabilityRequirements: String(request.availability_requirements),
      collaboratorsNeeded: Number(request.collaborators_needed),
      visibility: String(request.visibility) as 'SJSU_ONLY' | 'PUBLIC_TO_VERIFIED',
    });

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project update' });
      return;
    }

    db.prepare(
      `UPDATE project_requests
       SET title = ?, description = ?, budget = ?, deadline = ?, updated_at = ?
       WHERE id = ?`,
    ).run(parsed.data.title, parsed.data.description, parsed.data.budget, parsed.data.deadline, now, String(request.id));

    res.json({ ok: true });
  });

  router.post('/projects/:id/apply', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { request } = resolveProjectAndRequest(id);
    if (!request || request.status !== 'OPEN') {
      res.status(404).json({ error: 'Open project request not found' });
      return;
    }
    if (request.client_id === req.user!.id) {
      res.status(400).json({ error: 'You cannot apply to your own project request' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM project_applications WHERE request_id = ? AND freelancer_id = ?')
      .get(String(request.id), req.user!.id);
    if (existing) {
      res.status(409).json({ error: 'You have already submitted an application to this project' });
      return;
    }

    const parsed = projectApplicationSchema.safeParse({
      ...req.body,
      proposedPrice: Number(req.body?.proposedPrice ?? request.budget),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid application' });
      return;
    }

    const appId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO project_applications (
        id, request_id, freelancer_id, proposal_message, proposed_price, estimated_timeline, relevant_skills_json, portfolio_item_id, attachment_url, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    ).run(
      appId,
      String(request.id),
      req.user!.id,
      parsed.data.proposalMessage,
      parsed.data.proposedPrice,
      parsed.data.estimatedTimeline,
      JSON.stringify(parsed.data.relevantSkills),
      parsed.data.portfolioItemId ?? null,
      parsed.data.attachmentUrl ?? null,
      now,
    );

    createNotification(db, {
      userId: String(request.client_id),
      type: 'APPLICATION',
      title: 'New Freelancer Proposal',
      message: `${req.user!.firstName} ${req.user!.lastName} applied to "${request.title}".`,
      relatedEntityId: String(request.id),
    });

    res.status(201).json({ applicationId: appId });
  });

  router.post('/projects/:id/accept-freelancer', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { project: existingProj, request } = resolveProjectAndRequest(id);
    if (!request) {
      res.status(404).json({ error: 'Project request not found' });
      return;
    }
    if (request.client_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the client who created this request can accept an applicant' });
      return;
    }
    if (existingProj || request.status !== 'OPEN') {
      res.status(409).json({ error: 'A freelancer has already been selected for this request' });
      return;
    }

    const applicationId = typeof req.body?.applicationId === 'string' ? req.body.applicationId : '';
    const app = db
      .prepare('SELECT * FROM project_applications WHERE id = ? AND request_id = ?')
      .get(applicationId, String(request.id)) as Record<string, unknown> | undefined;
    if (!app) {
      res.status(404).json({ error: 'Applicant proposal not found' });
      return;
    }

    const now = new Date().toISOString();
    const projectId = newId();
    const convId = newId();

    db.prepare("UPDATE project_applications SET status = 'ACCEPTED' WHERE id = ?").run(applicationId);
    db.prepare("UPDATE project_applications SET status = 'REJECTED' WHERE request_id = ? AND id != ?").run(
      String(request.id),
      applicationId,
    );
    db.prepare("UPDATE project_requests SET status = 'MATCHED', updated_at = ? WHERE id = ?").run(
      now,
      String(request.id),
    );

    db.prepare(
      `INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'IN_PROGRESS', ?, ?, ?)`,
    ).run(
      projectId,
      String(request.id),
      String(request.client_id),
      String(app.freelancer_id),
      Number(app.proposed_price),
      now,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
       VALUES (?, ?, ?, 'FREELANCER_SELECTED', 'Client selected freelancer and started project.', ?)`,
    ).run(newId(), projectId, req.user!.id, now);

    db.prepare(
      `INSERT INTO conversations (id, type, title, project_id, created_at)
       VALUES (?, 'PROJECT', ?, ?, ?)`,
    ).run(convId, String(request.title), projectId, now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      String(request.client_id),
    );
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      String(app.freelancer_id),
    );

    createNotification(db, {
      userId: String(app.freelancer_id),
      type: 'PROJECT_MATCHED',
      title: 'Proposal Accepted',
      message: `Your proposal for "${request.title}" was accepted! You can now collaborate and submit work.`,
      relatedEntityId: projectId,
    });

    res.status(201).json({ projectId, conversationId: convId, status: 'IN_PROGRESS' });
  });

  router.post('/projects/:id/reject-applicant', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { request } = resolveProjectAndRequest(id);
    if (!request) {
      res.status(404).json({ error: 'Project request not found' });
      return;
    }
    if (request.client_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the project client can reject applicants' });
      return;
    }
    const applicationId = String(req.body?.applicationId || '');
    db.prepare("UPDATE project_applications SET status = 'REJECTED' WHERE id = ? AND request_id = ?").run(
      applicationId,
      String(request.id),
    );
    res.json({ ok: true });
  });

  // Simulated Payment for a Project
  router.post('/projects/:id/pay', requireVerifiedUser, async (req: AuthedRequest, res) => {
    const { project } = resolveProjectAndRequest(String(req.params.id));
    if (!project) {
      res.status(404).json({ error: 'Active project not found' });
      return;
    }
    if (project.client_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the project client can authorize simulated payment' });
      return;
    }

    const method = (req.body?.method || 'SIMULATED_CREDIT_CARD') as SimulatedPaymentMethod;
    const result = await paymentAdapter.processPayment({
      amount: Number(project.agreed_price),
      method,
      cardNumber: req.body?.cardNumber,
      expiration: req.body?.expiration,
      cvv: req.body?.cvv,
      campusId: req.body?.campusId,
    });

    const payId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO payments (id, project_id, client_id, freelancer_id, amount, currency, status, simulated_method, provider_reference, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?)`,
    ).run(
      payId,
      String(project.id),
      String(project.client_id),
      String(project.freelancer_id),
      Number(project.agreed_price),
      result.status,
      method,
      result.providerReference,
      now,
      now,
    );

    if (result.status === 'FAILED') {
      res.status(400).json({ error: result.message, paymentStatus: result.status });
      return;
    }

    db.prepare(
      `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
       VALUES (?, ?, ?, 'PAYMENT_RECORDED', ?, ?)`,
    ).run(newId(), String(project.id), req.user!.id, result.message, now);

    createNotification(db, {
      userId: String(project.freelancer_id),
      type: 'PAYMENT',
      title: 'Simulated Payment Authorized',
      message: `${result.message} (Ref: ${result.providerReference})`,
      relatedEntityId: String(project.id),
    });

    res.json({
      payment: {
        id: payId,
        status: result.status,
        providerReference: result.providerReference,
        message: result.message,
      },
    });
  });

  // Initial Freelancer Submission
  router.post('/projects/:id/submissions', requireVerifiedUser, async (req: AuthedRequest, res) => {
    const { project } = resolveProjectAndRequest(String(req.params.id));
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const perm = canSubmitInitialWork(req.user!, {
      id: String(project.id),
      clientId: String(project.client_id),
      freelancerId: String(project.freelancer_id),
      status: String(project.status) as ProjectStatus,
      submissionCount: getSubmissionCount(String(project.id)),
    });
    if (!perm.allowed) {
      res.status(perm.code).json({ error: perm.reason });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const filesInput = Array.isArray(req.body?.files) ? req.body.files : [];
    if (!message) {
      res.status(400).json({ error: 'Submission notes cannot be blank' });
      return;
    }
    if (filesInput.length === 0) {
      res.status(400).json({ error: 'At least one deliverable file is required for submission' });
      return;
    }

    try {
      const savedFiles = await saveSubmissionFiles(filesInput);
      const subId = newId();
      const now = new Date().toISOString();
      const version = getSubmissionCount(String(project.id)) + 1;

      db.prepare(
        `INSERT INTO project_submissions (id, project_id, submitted_by, message, version_number, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(subId, String(project.id), req.user!.id, message, version, now);

      const insFile = db.prepare(
        `INSERT INTO project_files (id, submission_id, file_name, file_url, mime_type, file_size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const f of savedFiles) {
        insFile.run(newId(), subId, f.originalName, f.fileUrl, f.mimeType, f.fileSize, now);
      }

      db.prepare("UPDATE projects SET status = 'SUBMITTED', updated_at = ? WHERE id = ?").run(
        now,
        String(project.id),
      );
      db.prepare(
        `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
         VALUES (?, ?, ?, 'SUBMISSION_UPLOADED', ?, ?)`,
      ).run(
        newId(),
        String(project.id),
        req.user!.id,
        `Freelancer submitted Version ${version} (${savedFiles.length} file(s)).`,
        now,
      );

      createNotification(db, {
        userId: String(project.client_id),
        type: 'SUBMISSION',
        title: 'Project Work Submitted',
        message: `${req.user!.firstName} ${req.user!.lastName} submitted Version ${version} for your review.`,
        relatedEntityId: String(project.id),
      });

      res.status(201).json({
        submissionId: subId,
        versionNumber: version,
        status: 'SUBMITTED',
        files: savedFiles,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Invalid file attachment' });
    }
  });

  // View Submitted Work (C17 & C18)
  router.get('/projects/:id/submitted-work', requireVerifiedUser, (req: AuthedRequest, res) => {
    const { project, request } = resolveProjectAndRequest(String(req.params.id));
    if (!project || !request) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const perm = canViewSubmittedWork(req.user!, {
      id: String(project.id),
      clientId: String(project.client_id),
      freelancerId: String(project.freelancer_id),
      status: String(project.status) as ProjectStatus,
      submissionCount: getSubmissionCount(String(project.id)),
    });
    if (!perm.allowed) {
      res.status(perm.code).json({ error: perm.reason });
      return;
    }

    const submissions = loadSubmissionsForProject(db, String(project.id));
    res.json({
      project: {
        id: String(project.id),
        title: String(request.title),
        status: String(project.status),
        clientId: String(project.client_id),
        freelancerId: String(project.freelancer_id),
      },
      submissions,
    });
  });

  // Confirm Completion (C05 & C06)
  router.post('/projects/:id/confirm', requireVerifiedUser, (req: AuthedRequest, res) => {
    const { project, request } = resolveProjectAndRequest(String(req.params.id));
    if (!project || !request) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const submissionCount = getSubmissionCount(String(project.id));
    const perm = canConfirmProject(req.user!, {
      id: String(project.id),
      clientId: String(project.client_id),
      freelancerId: String(project.freelancer_id),
      status: String(project.status) as ProjectStatus,
      submissionCount,
    });

    if (!perm.allowed) {
      res.status(perm.code).json({ error: perm.reason });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      "UPDATE projects SET status = 'COMPLETED', completed_at = ?, updated_at = ? WHERE id = ?",
    ).run(now, now, String(project.id));
    db.prepare("UPDATE project_requests SET status = 'COMPLETED', updated_at = ? WHERE id = ?").run(
      now,
      String(request.id),
    );
    db.prepare(
      "UPDATE revision_requests SET resolved_at = ? WHERE project_id = ? AND resolved_at IS NULL",
    ).run(now, String(project.id));

    db.prepare(
      `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
       VALUES (?, ?, ?, 'PROJECT_CONFIRMED', 'Client confirmed completed work and closed the project.', ?)`,
    ).run(newId(), String(project.id), req.user!.id, now);

    createNotification(db, {
      userId: String(project.freelancer_id),
      type: 'PROJECT_COMPLETED',
      title: 'Work Confirmed Completed',
      message: `${req.user!.firstName} ${req.user!.lastName} confirmed your work on "${request.title}". You can now leave a review.`,
      relatedEntityId: String(project.id),
    });

    res.json({
      status: 'COMPLETED',
      completedAt: now,
      reviewsEnabled: true,
    });
  });

  // Request Revision (C07 & C08)
  router.post('/projects/:id/request-revision', requireVerifiedUser, (req: AuthedRequest, res) => {
    const { project, request } = resolveProjectAndRequest(String(req.params.id));
    if (!project || !request) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const parsed = revisionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Revision instructions cannot be blank',
      });
      return;
    }

    const perm = canRequestRevision(req.user!, {
      id: String(project.id),
      clientId: String(project.client_id),
      freelancerId: String(project.freelancer_id),
      status: String(project.status) as ProjectStatus,
      submissionCount: getSubmissionCount(String(project.id)),
    });
    if (!perm.allowed) {
      res.status(perm.code).json({ error: perm.reason });
      return;
    }

    const revId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO revision_requests (id, project_id, client_id, details, attachment_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      revId,
      String(project.id),
      req.user!.id,
      parsed.data.details,
      parsed.data.attachmentUrl ?? null,
      now,
    );

    db.prepare("UPDATE projects SET status = 'REVISION_REQUESTED', updated_at = ? WHERE id = ?").run(
      now,
      String(project.id),
    );
    db.prepare(
      `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
       VALUES (?, ?, ?, 'REVISION_REQUESTED', ?, ?)`,
    ).run(
      newId(),
      String(project.id),
      req.user!.id,
      `Revision requested: ${parsed.data.details.slice(0, 140)}`,
      now,
    );

    createNotification(db, {
      userId: String(project.freelancer_id),
      type: 'REVISION_REQUESTED',
      title: 'Revision Requested',
      message: `${req.user!.firstName} ${req.user!.lastName} requested a revision on "${request.title}".`,
      relatedEntityId: String(project.id),
    });

    res.status(201).json({
      revisionId: revId,
      status: 'REVISION_REQUESTED',
      details: parsed.data.details,
    });
  });

  // Freelancer Resubmission
  router.post('/projects/:id/resubmit', requireVerifiedUser, async (req: AuthedRequest, res) => {
    const { project, request } = resolveProjectAndRequest(String(req.params.id));
    if (!project || !request) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const perm = canResubmitWork(req.user!, {
      id: String(project.id),
      clientId: String(project.client_id),
      freelancerId: String(project.freelancer_id),
      status: String(project.status) as ProjectStatus,
      submissionCount: getSubmissionCount(String(project.id)),
    });
    if (!perm.allowed) {
      res.status(perm.code).json({ error: perm.reason });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const filesInput = Array.isArray(req.body?.files) ? req.body.files : [];
    if (!message) {
      res.status(400).json({ error: 'Resubmission notes cannot be blank' });
      return;
    }
    if (filesInput.length === 0) {
      res.status(400).json({ error: 'Please attach at least one updated file for resubmission' });
      return;
    }

    try {
      const savedFiles = await saveSubmissionFiles(filesInput);
      const subId = newId();
      const now = new Date().toISOString();
      const version = getSubmissionCount(String(project.id)) + 1;

      db.prepare(
        `INSERT INTO project_submissions (id, project_id, submitted_by, message, version_number, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(subId, String(project.id), req.user!.id, message, version, now);

      const insFile = db.prepare(
        `INSERT INTO project_files (id, submission_id, file_name, file_url, mime_type, file_size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const f of savedFiles) {
        insFile.run(newId(), subId, f.originalName, f.fileUrl, f.mimeType, f.fileSize, now);
      }

      db.prepare("UPDATE projects SET status = 'RESUBMITTED', updated_at = ? WHERE id = ?").run(
        now,
        String(project.id),
      );
      db.prepare(
        'UPDATE revision_requests SET resolved_at = ? WHERE project_id = ? AND resolved_at IS NULL',
      ).run(now, String(project.id));
      db.prepare(
        `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
         VALUES (?, ?, ?, 'RESUBMITTED', ?, ?)`,
      ).run(
        newId(),
        String(project.id),
        req.user!.id,
        `Freelancer uploaded revised Version ${version} (${savedFiles.length} file(s)).`,
        now,
      );

      createNotification(db, {
        userId: String(project.client_id),
        type: 'RESUBMISSION',
        title: 'Updated Work Resubmitted',
        message: `${req.user!.firstName} ${req.user!.lastName} uploaded Version ${version} for "${request.title}".`,
        relatedEntityId: String(project.id),
      });

      res.status(201).json({
        submissionId: subId,
        versionNumber: version,
        status: 'RESUBMITTED',
        files: savedFiles,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Invalid resubmission files' });
    }
  });

  return router;
}

async function saveSubmissionFiles(
  filesInput: Array<{
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    contentBase64?: string;
    simulateOnly?: boolean;
  }>,
) {
  const results = [];
  for (const item of filesInput) {
    const saved = await storageAdapter.saveFile({
      fileName: String(item.fileName || ''),
      mimeType: String(item.mimeType || ''),
      fileSize: Number(item.fileSize || 0),
      contentBase64: item.contentBase64,
      simulateOnly: item.simulateOnly ?? !item.contentBase64,
    });
    results.push(saved);
  }
  return results;
}

function loadSubmissionsForProject(db: DatabaseSync, projectId: string) {
  const subs = db
    .prepare(
      `SELECT s.*, u.first_name, u.last_name
       FROM project_submissions s
       JOIN users u ON u.id = s.submitted_by
       WHERE s.project_id = ?
       ORDER BY s.version_number DESC`,
    )
    .all(projectId) as Array<Record<string, unknown>>;

  return subs.map((s) => {
    const files = db
      .prepare('SELECT * FROM project_files WHERE submission_id = ? ORDER BY created_at ASC')
      .all(String(s.id)) as Array<Record<string, unknown>>;
    return {
      id: String(s.id),
      projectId: String(s.project_id),
      submittedBy: String(s.submitted_by),
      submitterName: `${s.first_name} ${s.last_name}`,
      message: String(s.message),
      versionNumber: Number(s.version_number),
      createdAt: String(s.created_at),
      files: files.map((f) => ({
        id: String(f.id),
        fileName: String(f.file_name),
        fileUrl: String(f.file_url),
        mimeType: String(f.mime_type),
        fileSize: Number(f.file_size),
        createdAt: String(f.created_at),
      })),
    };
  });
}

function formatRequestRow(r: Record<string, unknown>) {
  let skills: string[] = [];
  try {
    skills = JSON.parse(String(r.skills_needed_json || '[]'));
  } catch {
    skills = [];
  }
  return {
    id: String(r.id),
    clientId: String(r.client_id),
    clientName:
      r.client_first && r.client_last ? `${r.client_first} ${r.client_last}` : undefined,
    clientUsername: r.client_username ? String(r.client_username) : undefined,
    title: String(r.title),
    description: String(r.description),
    categoryId: String(r.category_id),
    categoryName: String(r.category_name || ''),
    skillsNeeded: skills,
    budget: Number(r.budget),
    isPaid: Number(r.is_paid) === 1,
    deadline: String(r.deadline),
    availabilityRequirements: String(r.availability_requirements || 'Flexible'),
    collaboratorsNeeded: Number(r.collaborators_needed || 1),
    visibility: String(r.visibility || 'SJSU_ONLY'),
    attachmentUrl: r.attachment_url ? String(r.attachment_url) : null,
    status: String(r.status),
    projectId: r.project_id ? String(r.project_id) : null,
    projectStatus: r.project_status ? String(r.project_status) : null,
    freelancerName:
      r.freelancer_first && r.freelancer_last
        ? `${r.freelancer_first} ${r.freelancer_last}`
        : null,
    pendingApplicants: Number(r.pending_applicants || 0),
    applicantCount: Number(r.applicant_count || 0),
    createdAt: String(r.created_at),
  };
}
