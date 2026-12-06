import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  isSafeHttpOrRelativeUrl,
  serviceListingSchema,
  serviceSearchSchema,
} from '../../shared/validation';
import { newId } from '../db';
import {
  type AuthedRequest,
  buildPublicUser,
  createNotification,
  requireVerifiedUser,
} from '../middleware/auth';

export function createMarketplaceRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/categories', (_req, res) => {
    const rows = db
      .prepare('SELECT id, name, slug, description, is_active FROM categories WHERE is_active = 1 ORDER BY name ASC')
      .all() as Array<Record<string, unknown>>;
    res.json({
      categories: rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        slug: String(r.slug),
        description: String(r.description || ''),
        isActive: Number(r.is_active) === 1,
      })),
    });
  });

  // Profile & Portfolio endpoints (verified required)
  router.get('/profiles/:username', requireVerifiedUser, (req: AuthedRequest, res) => {
    const username = String(req.params.username || '').trim().toLowerCase();
    const prof = db
      .prepare('SELECT user_id, moderation_status FROM profiles WHERE LOWER(username) = ?')
      .get(username) as { user_id: string; moderation_status: string } | undefined;

    if (!prof || (prof.moderation_status !== 'VISIBLE' && req.user!.role !== 'ADMIN' && req.user!.id !== prof.user_id)) {
      res.status(404).json({ error: 'Student profile not found' });
      return;
    }

    const user = buildPublicUser(db, prof.user_id);
    if (!user || (!user.isActive && req.user!.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Student profile not found' });
      return;
    }

    const portfolio = db
      .prepare('SELECT id, title, description, file_url, external_url, created_at FROM portfolio_items WHERE owner_id = ? ORDER BY created_at DESC')
      .all(user.id) as Array<Record<string, unknown>>;

    const services = db
      .prepare(
        `SELECT s.*, c.name as category_name
         FROM service_listings s
         JOIN categories c ON c.id = s.category_id
         WHERE s.owner_id = ? AND s.status = 'ACTIVE' AND s.moderation_status = 'VISIBLE'
         ORDER BY s.created_at DESC`,
      )
      .all(user.id) as Array<Record<string, unknown>>;

    const reviews = db
      .prepare(
        `SELECT r.*, u.first_name, u.last_name, p.username as reviewer_username
         FROM reviews r
         JOIN users u ON u.id = r.reviewer_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE r.reviewee_id = ? AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC`,
      )
      .all(user.id) as Array<Record<string, unknown>>;

    res.json({
      profile: user,
      portfolio: portfolio.map((p) => ({
        id: String(p.id),
        title: String(p.title),
        description: String(p.description),
        fileUrl: p.file_url ? String(p.file_url) : null,
        externalUrl: p.external_url ? String(p.external_url) : null,
        createdAt: String(p.created_at),
      })),
      services: services.map((s) => formatServiceRow(db, s)),
      reviews: reviews.map((r) => ({
        id: String(r.id),
        rating: Number(r.rating),
        comment: String(r.comment),
        interactionType: String(r.interaction_type),
        reviewerName: `${r.first_name} ${r.last_name}`,
        reviewerUsername: String(r.reviewer_username || r.reviewer_id),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.patch('/profile', requireVerifiedUser, (req: AuthedRequest, res) => {
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim().slice(0, 1200) : undefined;
    const availability =
      typeof req.body?.availability === 'string'
        ? req.body.availability.trim().slice(0, 120)
        : undefined;
    const locationPreference =
      typeof req.body?.locationPreference === 'string'
        ? req.body.locationPreference.trim().slice(0, 120)
        : undefined;
    const major =
      typeof req.body?.major === 'string' && req.body.major.trim().length >= 2
        ? req.body.major.trim().slice(0, 100)
        : undefined;
    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 20)
      : undefined;

    const now = new Date().toISOString();
    const current = buildPublicUser(db, req.user!.id)!;

    db.prepare(
      `UPDATE profiles
       SET bio = ?, availability = ?, location_preference = ?, skills_json = ?, updated_at = ?
       WHERE user_id = ?`,
    ).run(
      bio ?? current.bio,
      availability ?? current.availability,
      locationPreference ?? current.locationPreference,
      JSON.stringify(skills ?? current.skills),
      now,
      req.user!.id,
    );

    if (major) {
      db.prepare('UPDATE users SET major = ?, updated_at = ? WHERE id = ?').run(
        major,
        now,
        req.user!.id,
      );
    }

    res.json({ user: buildPublicUser(db, req.user!.id) });
  });

  router.post('/profile/portfolio', requireVerifiedUser, (req: AuthedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const fileUrl = typeof req.body?.fileUrl === 'string' ? req.body.fileUrl.trim() : null;
    const externalUrl = typeof req.body?.externalUrl === 'string' ? req.body.externalUrl.trim() : null;

    if (!title || !description) {
      res.status(400).json({ error: 'Portfolio title and description are required' });
      return;
    }
    if (!isSafeHttpOrRelativeUrl(fileUrl) || !isSafeHttpOrRelativeUrl(externalUrl)) {
      res.status(400).json({ error: 'Invalid portfolio URL scheme' });
      return;
    }

    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO portfolio_items (id, owner_id, title, description, file_url, external_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, req.user!.id, title.slice(0, 120), description.slice(0, 1500), fileUrl, externalUrl, now);

    res.status(201).json({
      item: { id, title, description, fileUrl, externalUrl, createdAt: now },
    });
  });

  router.delete('/profile/portfolio/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const item = db
      .prepare('SELECT id, owner_id FROM portfolio_items WHERE id = ?')
      .get(String(req.params.id)) as { id: string; owner_id: string } | undefined;
    if (!item) {
      res.status(404).json({ error: 'Portfolio item not found' });
      return;
    }
    if (item.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You can only delete your own portfolio items' });
      return;
    }
    db.prepare('DELETE FROM portfolio_items WHERE id = ?').run(item.id);
    res.json({ ok: true });
  });

  // Service Search & Filtering (Verified required per platform rules)
  router.get('/services', requireVerifiedUser, (req: AuthedRequest, res) => {
    const rawMinPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : undefined;
    const rawMaxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : undefined;
    const rawMinRating = req.query.minRating !== undefined && req.query.minRating !== '' ? Number(req.query.minRating) : undefined;

    if (
      (rawMinPrice !== undefined && Number.isNaN(rawMinPrice)) ||
      (rawMaxPrice !== undefined && Number.isNaN(rawMaxPrice)) ||
      (rawMinRating !== undefined && Number.isNaN(rawMinRating))
    ) {
      res.status(400).json({ error: 'Price and rating filters must be valid numbers' });
      return;
    }

    const parsed = serviceSearchSchema.safeParse({
      q: typeof req.query.q === 'string' ? req.query.q : '',
      categoryId: typeof req.query.categoryId === 'string' ? req.query.categoryId : '',
      minPrice: rawMinPrice,
      maxPrice: rawMaxPrice,
      minRating: rawMinRating,
      paidFilter:
        req.query.paidFilter === 'PAID' || req.query.paidFilter === 'FREE'
          ? req.query.paidFilter
          : 'ALL',
      classStanding: typeof req.query.classStanding === 'string' ? req.query.classStanding : '',
      major: typeof req.query.major === 'string' ? req.query.major : '',
      availability: typeof req.query.availability === 'string' ? req.query.availability : '',
    });

    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid search filters',
        issues: parsed.error.issues,
      });
      return;
    }

    const filters = parsed.data;
    const includeMine = req.query.mine === 'true';

    const whereClauses: string[] = ['u.is_active = 1'];
    const params: Array<string | number> = [];

    if (includeMine) {
      whereClauses.push('s.owner_id = ?');
      whereClauses.push("s.status != 'REMOVED'");
      params.push(req.user!.id);
    } else {
      whereClauses.push("s.status = 'ACTIVE'");
      whereClauses.push("s.moderation_status = 'VISIBLE'");
    }

    if (filters.categoryId) {
      whereClauses.push('s.category_id = ?');
      params.push(filters.categoryId);
    }
    if (filters.minPrice !== undefined) {
      whereClauses.push('s.price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      whereClauses.push('s.price <= ?');
      params.push(filters.maxPrice);
    }
    if (filters.paidFilter === 'FREE') {
      whereClauses.push('s.is_free = 1');
    } else if (filters.paidFilter === 'PAID') {
      whereClauses.push('s.is_free = 0');
    }
    if (filters.classStanding) {
      whereClauses.push('u.class_standing = ?');
      params.push(filters.classStanding);
    }
    if (filters.major) {
      whereClauses.push('LOWER(u.major) LIKE ?');
      params.push(`%${filters.major.trim().toLowerCase()}%`);
    }
    if (filters.availability) {
      whereClauses.push('LOWER(s.availability) LIKE ?');
      params.push(`%${filters.availability.trim().toLowerCase()}%`);
    }

    const keyword = filters.q.trim().toLowerCase();
    if (keyword) {
      whereClauses.push(
        "(LOWER(s.title) LIKE ? OR LOWER(s.description) LIKE ? OR LOWER(s.deliverables) LIKE ? OR LOWER(s.skills_json) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(u.first_name || ' ' || u.last_name) LIKE ?)",
      );
      const pattern = `%${keyword}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const sql = `
      SELECT s.*, c.name as category_name,
             u.first_name, u.last_name, u.major, u.class_standing,
             p.username as owner_username
      FROM service_listings s
      JOIN categories c ON c.id = s.category_id
      JOIN users u ON u.id = s.owner_id
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY s.created_at DESC
    `;

    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    let services = rows.map((r) => formatServiceRow(db, r));

    if (filters.minRating !== undefined) {
      services = services.filter(
        (svc) => svc.ownerRating !== null && svc.ownerRating >= filters.minRating!,
      );
    }

    res.json({
      services,
      total: services.length,
    });
  });

  router.get('/services/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const row = db
      .prepare(
        `SELECT s.*, c.name as category_name,
                u.first_name, u.last_name, u.major, u.class_standing,
                p.username as owner_username
         FROM service_listings s
         JOIN categories c ON c.id = s.category_id
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.id = ?`,
      )
      .get(String(req.params.id)) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Service listing not found' });
      return;
    }

    const isOwnerOrAdmin = req.user!.id === row.owner_id || req.user!.role === 'ADMIN';
    if ((row.moderation_status !== 'VISIBLE' || row.status === 'REMOVED') && !isOwnerOrAdmin) {
      res.status(404).json({ error: 'Service listing is not available' });
      return;
    }

    const service = formatServiceRow(db, row);
    const portfolio = db
      .prepare('SELECT id, title, description, file_url, external_url, created_at FROM portfolio_items WHERE owner_id = ?')
      .all(service.ownerId) as Array<Record<string, unknown>>;

    const reviews = db
      .prepare(
        `SELECT r.*, u.first_name, u.last_name, p.username as reviewer_username
         FROM reviews r
         JOIN users u ON u.id = r.reviewer_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE r.reviewee_id = ? AND r.moderation_status = 'VISIBLE'
         ORDER BY r.created_at DESC`,
      )
      .all(service.ownerId) as Array<Record<string, unknown>>;

    res.json({
      service,
      portfolio: portfolio.map((p) => ({
        id: String(p.id),
        title: String(p.title),
        description: String(p.description),
        fileUrl: p.file_url ? String(p.file_url) : null,
        externalUrl: p.external_url ? String(p.external_url) : null,
      })),
      reviews: reviews.map((r) => ({
        id: String(r.id),
        rating: Number(r.rating),
        comment: String(r.comment),
        reviewerName: `${r.first_name} ${r.last_name}`,
        reviewerUsername: String(r.reviewer_username || r.reviewer_id),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.post('/services', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = serviceListingSchema.safeParse({
      ...req.body,
      price: req.body?.isFree ? 0 : Number(req.body?.price ?? 0),
    });
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid service listing data',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;
    if (!isSafeHttpOrRelativeUrl(data.imageUrl)) {
      res.status(400).json({ error: 'Invalid service image URL' });
      return;
    }
    const category = db
      .prepare('SELECT id FROM categories WHERE id = ? AND is_active = 1')
      .get(data.categoryId);
    if (!category) {
      res.status(400).json({ error: 'Selected category does not exist' });
      return;
    }

    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO service_listings (
        id, owner_id, title, description, category_id, price, pricing_type, is_free,
        estimated_duration, deliverables, availability, skills_json, image_url, status, moderation_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'VISIBLE', ?, ?)`,
    ).run(
      id,
      req.user!.id,
      data.title,
      data.description,
      data.categoryId,
      data.isFree ? 0 : data.price,
      data.pricingType,
      data.isFree ? 1 : 0,
      data.estimatedDuration,
      data.deliverables,
      data.availability,
      JSON.stringify(data.skills),
      data.imageUrl ?? null,
      data.status,
      now,
      now,
    );

    const created = db
      .prepare(
        `SELECT s.*, c.name as category_name, u.first_name, u.last_name, u.major, u.class_standing, p.username as owner_username
         FROM service_listings s
         JOIN categories c ON c.id = s.category_id
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.id = ?`,
      )
      .get(id) as Record<string, unknown>;

    res.status(201).json({ service: formatServiceRow(db, created) });
  });

  router.patch('/services/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const existing = db
      .prepare('SELECT * FROM service_listings WHERE id = ?')
      .get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Service listing not found' });
      return;
    }
    if (existing.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only the service owner can update this listing' });
      return;
    }

    const merged = {
      title: req.body?.title ?? existing.title,
      description: req.body?.description ?? existing.description,
      categoryId: req.body?.categoryId ?? existing.category_id,
      isFree: req.body?.isFree ?? Number(existing.is_free) === 1,
      price:
        req.body?.isFree === true
          ? 0
          : req.body?.price !== undefined
            ? Number(req.body.price)
            : Number(existing.price),
      pricingType: req.body?.pricingType ?? existing.pricing_type,
      estimatedDuration: req.body?.estimatedDuration ?? existing.estimated_duration,
      deliverables: req.body?.deliverables ?? existing.deliverables,
      availability: req.body?.availability ?? existing.availability,
      skills: req.body?.skills ?? JSON.parse(String(existing.skills_json || '[]')),
      imageUrl: req.body?.imageUrl !== undefined ? req.body.imageUrl : existing.image_url,
      status: req.body?.status ?? existing.status,
    };

    const parsed = serviceListingSchema.safeParse(merged);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid service update' });
      return;
    }

    const d = parsed.data;
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE service_listings
       SET title = ?, description = ?, category_id = ?, price = ?, pricing_type = ?, is_free = ?,
           estimated_duration = ?, deliverables = ?, availability = ?, skills_json = ?, image_url = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      d.title,
      d.description,
      d.categoryId,
      d.isFree ? 0 : d.price,
      d.pricingType,
      d.isFree ? 1 : 0,
      d.estimatedDuration,
      d.deliverables,
      d.availability,
      JSON.stringify(d.skills),
      d.imageUrl ?? null,
      d.status,
      now,
      existing.id as string,
    );

    const updated = db
      .prepare(
        `SELECT s.*, c.name as category_name, u.first_name, u.last_name, u.major, u.class_standing, p.username as owner_username
         FROM service_listings s
         JOIN categories c ON c.id = s.category_id
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.id = ?`,
      )
      .get(existing.id as string) as Record<string, unknown>;

    res.json({ service: formatServiceRow(db, updated) });
  });

  router.delete('/services/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const existing = db
      .prepare('SELECT id, owner_id FROM service_listings WHERE id = ?')
      .get(String(req.params.id)) as { id: string; owner_id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Service listing not found' });
      return;
    }
    if (existing.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Only the listing owner can delete this service' });
      return;
    }
    db.prepare('DELETE FROM service_listings WHERE id = ?').run(existing.id);
    res.json({ ok: true });
  });

  // Hire directly from a Service Listing -> creates ProjectRequest + Project + Conversation
  router.post('/services/:id/hire', requireVerifiedUser, (req: AuthedRequest, res) => {
    const svc = db
      .prepare('SELECT * FROM service_listings WHERE id = ? AND status = ? AND moderation_status = ?')
      .get(String(req.params.id), 'ACTIVE', 'VISIBLE') as Record<string, unknown> | undefined;
    if (!svc) {
      res.status(404).json({ error: 'Active service listing not found' });
      return;
    }
    if (svc.owner_id === req.user!.id) {
      res.status(400).json({ error: 'You cannot hire yourself for your own service listing' });
      return;
    }

    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
    const deadlineRaw =
      typeof req.body?.deadline === 'string' && req.body.deadline.trim()
        ? req.body.deadline.trim()
        : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const requestId = newId();
    const projectId = newId();
    const convId = newId();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO project_requests (
        id, client_id, title, description, category_id, skills_needed_json, budget, is_paid,
        deadline, availability_requirements, collaborators_needed, visibility, status, moderation_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'SJSU_ONLY', 'MATCHED', 'VISIBLE', ?, ?)`,
    ).run(
      requestId,
      req.user!.id,
      String(svc.title),
      notes || String(svc.description),
      String(svc.category_id),
      String(svc.skills_json || '[]'),
      Number(svc.price),
      Number(svc.is_free) === 1 ? 0 : 1,
      deadlineRaw,
      String(svc.availability),
      now,
      now,
    );

    db.prepare(
      `INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'IN_PROGRESS', ?, ?, ?)`,
    ).run(projectId, requestId, req.user!.id, String(svc.owner_id), Number(svc.price), now, now, now);

    db.prepare(
      `INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
       VALUES (?, ?, ?, 'PROJECT_STARTED', ?, ?)`,
    ).run(newId(), projectId, req.user!.id, `Service booked directly: ${svc.title}`, now);

    db.prepare(
      `INSERT INTO conversations (id, type, title, project_id, created_at)
       VALUES (?, 'PROJECT', ?, ?, ?)`,
    ).run(convId, `${svc.title}`, projectId, now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      req.user!.id,
    );
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      String(svc.owner_id),
    );

    createNotification(db, {
      userId: String(svc.owner_id),
      type: 'PROJECT_BOOKED',
      title: 'New Service Booking',
      message: `${req.user!.firstName} ${req.user!.lastName} booked your service "${svc.title}".`,
      relatedEntityId: projectId,
    });

    res.status(201).json({ projectId, requestId, conversationId: convId });
  });

  return router;
}

export function formatServiceRow(db: DatabaseSync, r: Record<string, unknown>) {
  const ownerId = String(r.owner_id);
  const stats = db
    .prepare(
      `SELECT AVG(rating) as avg_rating, COUNT(*) as cnt
       FROM reviews
       WHERE reviewee_id = ? AND moderation_status = 'VISIBLE'`,
    )
    .get(ownerId) as { avg_rating: number | null; cnt: number };

  let skills: string[] = [];
  try {
    skills = JSON.parse(String(r.skills_json || '[]'));
  } catch {
    skills = [];
  }

  let ownerName = 'SJSU Student';
  if (r.first_name || r.last_name) {
    ownerName = `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim();
  } else {
    const u = buildPublicUser(db, ownerId);
    if (u) ownerName = `${u.firstName} ${u.lastName}`;
  }

  return {
    id: String(r.id),
    ownerId,
    ownerName,
    ownerUsername: String(r.owner_username || ownerId),
    ownerMajor: String(r.major || ''),
    ownerClassStanding: String(r.class_standing || ''),
    ownerRating:
      stats.cnt > 0 && stats.avg_rating !== null ? Number(Number(stats.avg_rating).toFixed(2)) : null,
    ownerReviewCount: Number(stats.cnt || 0),
    title: String(r.title),
    description: String(r.description),
    categoryId: String(r.category_id),
    categoryName: String(r.category_name || ''),
    price: Number(r.price),
    pricingType: String(r.pricing_type),
    isFree: Number(r.is_free) === 1,
    estimatedDuration: String(r.estimated_duration),
    deliverables: String(r.deliverables),
    availability: String(r.availability),
    skills,
    imageUrl: r.image_url ? String(r.image_url) : null,
    status: String(r.status),
    moderationStatus: String(r.moderation_status),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}
