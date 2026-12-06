import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  collaborationSchema,
  isSafeHttpOrRelativeUrl,
  messageSchema,
  reportSchema,
  reviewSchema,
  skillExchangeSchema,
  supportTicketSchema,
} from '../../shared/validation';
import { canReviewInteraction } from '../../shared/workflows';
import { storageAdapter } from '../adapters/storageAdapter';
import { newId } from '../db';
import {
  type AuthedRequest,
  checkMessageRateLimit,
  createNotification,
  logAdminAction,
  requireAdmin,
  requireVerifiedUser,
} from '../middleware/auth';

export function createCommunityRouter(db: DatabaseSync): Router {
  const router = Router();

  // ---------------- MESSAGING ----------------
  router.get('/conversations', requireVerifiedUser, (req: AuthedRequest, res) => {
    const uid = req.user!.id;
    const convs = db
      .prepare(
        `SELECT c.*,
                (SELECT body FROM messages m WHERE m.conversation_id = c.id AND m.moderation_status = 'VISIBLE' ORDER BY m.created_at DESC LIMIT 1) as last_message,
                (SELECT created_at FROM messages m WHERE m.conversation_id = c.id AND m.moderation_status = 'VISIBLE' ORDER BY m.created_at DESC LIMIT 1) as last_message_at,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != ? AND m.is_read = 0 AND m.moderation_status = 'VISIBLE') as unread_count
         FROM conversations c
         JOIN conversation_participants cp ON cp.conversation_id = c.id
         WHERE cp.user_id = ?
         ORDER BY COALESCE(last_message_at, c.created_at) DESC`,
      )
      .all(uid, uid) as Array<Record<string, unknown>>;

    const formatted = convs.map((c) => {
      const participants = db
        .prepare(
          `SELECT u.id, u.first_name, u.last_name, p.username
           FROM conversation_participants cp
           JOIN users u ON u.id = cp.user_id
           LEFT JOIN profiles p ON p.user_id = u.id
           WHERE cp.conversation_id = ?`,
        )
        .all(String(c.id)) as Array<Record<string, unknown>>;

      return {
        id: String(c.id),
        type: String(c.type),
        title: String(c.title || ''),
        projectId: c.project_id ? String(c.project_id) : null,
        skillExchangeId: c.skill_exchange_id ? String(c.skill_exchange_id) : null,
        collaborationId: c.collaboration_id ? String(c.collaboration_id) : null,
        isBlocked: Number(c.is_blocked) === 1,
        blockedBy: c.blocked_by ? String(c.blocked_by) : null,
        lastMessage: c.last_message ? String(c.last_message) : '',
        lastMessageAt: c.last_message_at ? String(c.last_message_at) : String(c.created_at),
        unreadCount: Number(c.unread_count || 0),
        participants: participants.map((p) => ({
          id: String(p.id),
          name: `${p.first_name} ${p.last_name}`,
          username: String(p.username || p.id),
        })),
      };
    });

    res.json({ conversations: formatted });
  });

  router.post('/conversations', requireVerifiedUser, (req: AuthedRequest, res) => {
    const recipientId = typeof req.body?.recipientId === 'string' ? req.body.recipientId : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
    const type = typeof req.body?.type === 'string' ? req.body.type : 'DIRECT';
    if (!recipientId || recipientId === req.user!.id) {
      res.status(400).json({ error: 'Valid recipient is required' });
      return;
    }

    const recipient = db
      .prepare('SELECT id, first_name, last_name, is_active FROM users WHERE id = ?')
      .get(recipientId) as { id: string; first_name: string; last_name: string; is_active: number } | undefined;
    if (!recipient || Number(recipient.is_active) !== 1) {
      res.status(404).json({ error: 'Recipient account not found' });
      return;
    }

    // Reuse existing direct conversation if one exists between these two users
    if (type === 'DIRECT') {
      const existing = db
        .prepare(
          `SELECT c.id FROM conversations c
           JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
           JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
           WHERE c.type = 'DIRECT'
           LIMIT 1`,
        )
        .get(req.user!.id, recipientId) as { id: string } | undefined;
      if (existing) {
        res.json({ conversationId: existing.id, reused: true });
        return;
      }
    }

    const convId = newId();
    const now = new Date().toISOString();
    const convTitle = title || `${req.user!.firstName} & ${recipient.first_name}`;
    db.prepare(
      `INSERT INTO conversations (id, type, title, created_at) VALUES (?, ?, ?, ?)`,
    ).run(convId, type, convTitle, now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      req.user!.id,
    );
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      recipientId,
    );

    res.status(201).json({ conversationId: convId });
  });

  router.get('/conversations/:id/messages', requireVerifiedUser, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as
      | Record<string, unknown>
      | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const isMember = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(convId, req.user!.id);
    if (!isMember && req.user!.role !== 'ADMIN') {
      res.status(403).json({ error: 'You do not have permission to access this conversation' });
      return;
    }

    // Mark incoming messages as read
    db.prepare(
      'UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND sender_id != ? AND is_read = 0',
    ).run(convId, req.user!.id);

    const rows = db
      .prepare(
        `SELECT m.*, u.first_name, u.last_name, p.username
         FROM messages m
         JOIN users u ON u.id = m.sender_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE m.conversation_id = ? AND m.moderation_status = 'VISIBLE'
         ORDER BY m.created_at ASC`,
      )
      .all(convId) as Array<Record<string, unknown>>;

    res.json({
      conversation: {
        id: String(conv.id),
        type: String(conv.type),
        title: String(conv.title || ''),
        isBlocked: Number(conv.is_blocked) === 1,
        blockedBy: conv.blocked_by ? String(conv.blocked_by) : null,
      },
      messages: rows.map((m) => ({
        id: String(m.id),
        conversationId: String(m.conversation_id),
        senderId: String(m.sender_id),
        senderName: `${m.first_name} ${m.last_name}`,
        senderUsername: String(m.username || m.sender_id),
        body: String(m.body),
        attachmentUrl: m.attachment_url ? String(m.attachment_url) : null,
        attachmentName: m.attachment_name ? String(m.attachment_name) : null,
        isRead: Number(m.is_read) === 1,
        createdAt: String(m.created_at),
      })),
    });
  });

  router.post('/conversations/:id/messages', requireVerifiedUser, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as
      | Record<string, unknown>
      | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const isMember = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(convId, req.user!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Only participants in this conversation can send messages' });
      return;
    }

    if (Number(conv.is_blocked) === 1) {
      res.status(403).json({ error: 'This conversation has been blocked' });
      return;
    }

    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty' });
      return;
    }

    if (!isSafeHttpOrRelativeUrl(parsed.data.attachmentUrl)) {
      res.status(400).json({ error: 'Invalid attachment URL' });
      return;
    }

    const rateCheck = checkMessageRateLimit(req.user!.id, parsed.data.body);
    if (!rateCheck.ok) {
      res.status(429).json({ error: rateCheck.reason });
      return;
    }

    const msgId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, body, attachment_url, attachment_name, is_read, moderation_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, 'VISIBLE', ?)`,
    ).run(
      msgId,
      convId,
      req.user!.id,
      parsed.data.body,
      parsed.data.attachmentUrl ?? null,
      parsed.data.attachmentName ?? null,
      now,
    );

    const others = db
      .prepare('SELECT user_id FROM conversation_participants WHERE conversation_id = ? AND user_id != ?')
      .all(convId, req.user!.id) as Array<{ user_id: string }>;
    for (const o of others) {
      createNotification(db, {
        userId: o.user_id,
        type: 'MESSAGE',
        title: `New message from ${req.user!.firstName}`,
        message: parsed.data.body.slice(0, 100),
        relatedEntityId: convId,
      });
    }

    res.status(201).json({
      message: {
        id: msgId,
        conversationId: convId,
        senderId: req.user!.id,
        senderName: `${req.user!.firstName} ${req.user!.lastName}`,
        body: parsed.data.body,
        attachmentUrl: parsed.data.attachmentUrl ?? null,
        attachmentName: parsed.data.attachmentName ?? null,
        isRead: false,
        createdAt: now,
      },
    });
  });

  router.post('/conversations/:id/block', requireVerifiedUser, (req: AuthedRequest, res) => {
    const convId = String(req.params.id);
    const isMember = db
      .prepare('SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ?')
      .get(convId, req.user!.id);
    if (!isMember) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const block = req.body?.block !== false;
    db.prepare('UPDATE conversations SET is_blocked = ?, blocked_by = ? WHERE id = ?').run(
      block ? 1 : 0,
      block ? req.user!.id : null,
      convId,
    );
    res.json({ isBlocked: block });
  });

  // ---------------- SKILL EXCHANGES ----------------
  router.get('/skill-exchanges', requireVerifiedUser, (req: AuthedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const rows = db
      .prepare(
        `SELECT s.*, u.first_name, u.last_name, u.major, u.class_standing, p.username
         FROM skill_exchange_posts s
         JOIN users u ON u.id = s.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.moderation_status = 'VISIBLE' AND u.is_active = 1
         ORDER BY s.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows
      .filter((r) => {
        if (!q) return true;
        return (
          String(r.skill_offered).toLowerCase().includes(q) ||
          String(r.skill_wanted).toLowerCase().includes(q) ||
          String(r.description).toLowerCase().includes(q)
        );
      })
      .map(formatSkillExchangeRow);

    res.json({ exchanges: filtered });
  });

  router.post('/skill-exchanges', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = skillExchangeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill exchange post' });
      return;
    }

    const d = parsed.data;
    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO skill_exchange_posts (
        id, owner_id, skill_offered, skill_wanted, description, availability, meeting_method, location_pref, deadline, status, moderation_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 'VISIBLE', ?, ?)`,
    ).run(
      id,
      req.user!.id,
      d.skillOffered,
      d.skillWanted,
      d.description,
      d.availability,
      d.meetingMethod,
      d.locationPref,
      d.deadline ?? null,
      now,
      now,
    );

    const row = db
      .prepare(
        `SELECT s.*, u.first_name, u.last_name, u.major, u.class_standing, p.username
         FROM skill_exchange_posts s JOIN users u ON u.id = s.owner_id LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.id = ?`,
      )
      .get(id) as Record<string, unknown>;

    res.status(201).json({ exchange: formatSkillExchangeRow(row) });
  });

  router.get('/skill-exchanges/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const row = db
      .prepare(
        `SELECT s.*, u.first_name, u.last_name, u.major, u.class_standing, p.username
         FROM skill_exchange_posts s JOIN users u ON u.id = s.owner_id LEFT JOIN profiles p ON p.user_id = u.id
         WHERE s.id = ?`,
      )
      .get(String(req.params.id)) as Record<string, unknown> | undefined;

    if (!row || (row.moderation_status !== 'VISIBLE' && req.user!.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Skill exchange post not found' });
      return;
    }

    const proposals = db
      .prepare(
        `SELECT pr.*, u.first_name, u.last_name, u.major, u.class_standing, pf.username
         FROM skill_exchange_proposals pr
         JOIN users u ON u.id = pr.proposer_id
         LEFT JOIN profiles pf ON pf.user_id = u.id
         WHERE pr.post_id = ?
         ORDER BY pr.created_at DESC`,
      )
      .all(String(row.id)) as Array<Record<string, unknown>>;

    const conv = db
      .prepare('SELECT id FROM conversations WHERE skill_exchange_id = ? LIMIT 1')
      .get(String(row.id)) as { id: string } | undefined;

    const reviews = db
      .prepare(
        `SELECT r.*, u.first_name, u.last_name
         FROM reviews r JOIN users u ON u.id = r.reviewer_id
         WHERE r.related_entity_id = ? AND r.interaction_type = 'SKILL_EXCHANGE' AND r.moderation_status = 'VISIBLE'`,
      )
      .all(String(row.id)) as Array<Record<string, unknown>>;

    res.json({
      exchange: formatSkillExchangeRow(row),
      proposals: proposals
        .filter((p) => req.user!.id === row.owner_id || p.proposer_id === req.user!.id || req.user!.role === 'ADMIN')
        .map((p) => ({
          id: String(p.id),
          postId: String(p.post_id),
          proposerId: String(p.proposer_id),
          proposerName: `${p.first_name} ${p.last_name}`,
          proposerUsername: String(p.username || p.proposer_id),
          proposerMajor: String(p.major),
          message: String(p.message),
          status: String(p.status),
          createdAt: String(p.created_at),
        })),
      conversationId: conv?.id ?? null,
      reviews: reviews.map((r) => ({
        id: String(r.id),
        reviewerId: String(r.reviewer_id),
        reviewerName: `${r.first_name} ${r.last_name}`,
        rating: Number(r.rating),
        comment: String(r.comment),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.post('/skill-exchanges/:id/propose', requireVerifiedUser, (req: AuthedRequest, res) => {
    const post = db
      .prepare('SELECT * FROM skill_exchange_posts WHERE id = ?')
      .get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!post || (post.status !== 'OPEN' && post.status !== 'PROPOSAL_SENT')) {
      res.status(404).json({ error: 'Open skill exchange post not found' });
      return;
    }
    if (post.owner_id === req.user!.id) {
      res.status(400).json({ error: 'You cannot propose a trade on your own post' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (message.length < 5) {
      res.status(400).json({ error: 'Please include a proposal message explaining your trade offer' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM skill_exchange_proposals WHERE post_id = ? AND proposer_id = ?')
      .get(String(post.id), req.user!.id);
    if (existing) {
      res.status(409).json({ error: 'You already sent a proposal for this exchange' });
      return;
    }

    const propId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO skill_exchange_proposals (id, post_id, proposer_id, message, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'PENDING', ?, ?)`,
    ).run(propId, String(post.id), req.user!.id, message, now, now);

    db.prepare("UPDATE skill_exchange_posts SET status = 'PROPOSAL_SENT', updated_at = ? WHERE id = ?").run(
      now,
      String(post.id),
    );

    createNotification(db, {
      userId: String(post.owner_id),
      type: 'SKILL_EXCHANGE_PROPOSAL',
      title: 'New Skill Exchange Proposal',
      message: `${req.user!.firstName} ${req.user!.lastName} proposed an exchange on "${post.skill_offered}".`,
      relatedEntityId: String(post.id),
    });

    res.status(201).json({ proposalId: propId, status: 'PROPOSAL_SENT' });
  });

  router.post('/skill-exchanges/:id/accept', requireVerifiedUser, (req: AuthedRequest, res) => {
    const post = db
      .prepare('SELECT * FROM skill_exchange_posts WHERE id = ?')
      .get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!post) {
      res.status(404).json({ error: 'Skill exchange post not found' });
      return;
    }
    if (post.owner_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the post owner can accept a skill exchange proposal' });
      return;
    }

    const proposalId = String(req.body?.proposalId || '');
    const proposal = db
      .prepare('SELECT * FROM skill_exchange_proposals WHERE id = ? AND post_id = ?')
      .get(proposalId, String(post.id)) as Record<string, unknown> | undefined;
    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare("UPDATE skill_exchange_proposals SET status = 'ACCEPTED', updated_at = ? WHERE id = ?").run(
      now,
      proposalId,
    );
    db.prepare("UPDATE skill_exchange_proposals SET status = 'REJECTED', updated_at = ? WHERE post_id = ? AND id != ?").run(
      now,
      String(post.id),
      proposalId,
    );
    db.prepare(
      "UPDATE skill_exchange_posts SET status = 'IN_PROGRESS', matched_user_id = ?, updated_at = ? WHERE id = ?",
    ).run(String(proposal.proposer_id), now, String(post.id));

    const convId = newId();
    db.prepare(
      `INSERT INTO conversations (id, type, title, skill_exchange_id, created_at)
       VALUES (?, 'SKILL_EXCHANGE', ?, ?, ?)`,
    ).run(convId, `Skill Exchange: ${post.skill_offered} ↔ ${post.skill_wanted}`, String(post.id), now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      String(post.owner_id),
    );
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      String(proposal.proposer_id),
    );

    createNotification(db, {
      userId: String(proposal.proposer_id),
      type: 'SKILL_EXCHANGE_MATCHED',
      title: 'Skill Exchange Accepted',
      message: `Your skill exchange proposal was accepted! Open messaging to coordinate your session.`,
      relatedEntityId: String(post.id),
    });

    res.json({ status: 'IN_PROGRESS', conversationId: convId });
  });

  router.post('/skill-exchanges/:id/complete', requireVerifiedUser, (req: AuthedRequest, res) => {
    const post = db
      .prepare('SELECT * FROM skill_exchange_posts WHERE id = ?')
      .get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!post) {
      res.status(404).json({ error: 'Skill exchange post not found' });
      return;
    }
    const isOwner = req.user!.id === post.owner_id;
    const isPartner = req.user!.id === post.matched_user_id;
    if (!isOwner && !isPartner) {
      res.status(403).json({ error: 'Only matched participants can confirm completion' });
      return;
    }
    if (post.status !== 'MATCHED' && post.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'Exchange must be active before confirming completion' });
      return;
    }

    const ownerConfirmed = isOwner ? 1 : Number(post.owner_confirmed);
    const partnerConfirmed = isPartner ? 1 : Number(post.partner_confirmed);
    const bothDone = ownerConfirmed === 1 && partnerConfirmed === 1;
    const nextStatus = bothDone ? 'COMPLETED' : 'IN_PROGRESS';
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE skill_exchange_posts
       SET owner_confirmed = ?, partner_confirmed = ?, status = ?, updated_at = ?
       WHERE id = ?`,
    ).run(ownerConfirmed, partnerConfirmed, nextStatus, now, String(post.id));

    const otherId = isOwner ? String(post.matched_user_id) : String(post.owner_id);
    if (otherId) {
      createNotification(db, {
        userId: otherId,
        type: 'SKILL_EXCHANGE_COMPLETE',
        title: bothDone ? 'Skill Exchange Completed' : 'Partner Confirmed Exchange',
        message: bothDone
          ? 'Both participants confirmed completion. You can now leave reviews.'
          : `${req.user!.firstName} confirmed completion. Please confirm on your side to finish.`,
        relatedEntityId: String(post.id),
      });
    }

    res.json({
      status: nextStatus,
      ownerConfirmed: ownerConfirmed === 1,
      partnerConfirmed: partnerConfirmed === 1,
    });
  });

  // ---------------- COLLABORATIONS ----------------
  router.get('/collaborations', requireVerifiedUser, (req: AuthedRequest, res) => {
    const skillFilter = typeof req.query.skill === 'string' ? req.query.skill.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const rows = db
      .prepare(
        `SELECT cp.*, u.first_name, u.last_name, u.major, p.username,
                (SELECT COUNT(*) FROM collaboration_members m WHERE m.project_id = cp.id AND m.status = 'ACCEPTED') as member_count
         FROM collaboration_projects cp
         JOIN users u ON u.id = cp.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE cp.moderation_status = 'VISIBLE' AND u.is_active = 1
         ORDER BY cp.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows
      .filter((r) => {
        const skills = String(r.skills_needed_json || '').toLowerCase();
        const matchesSkill = !skillFilter || skills.includes(skillFilter);
        const matchesQ =
          !q ||
          String(r.title).toLowerCase().includes(q) ||
          String(r.description).toLowerCase().includes(q) ||
          skills.includes(q);
        return matchesSkill && matchesQ;
      })
      .map(formatCollaborationRow);

    res.json({ collaborations: filtered });
  });

  router.post('/collaborations', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = collaborationSchema.safeParse({
      ...req.body,
      collaboratorsNeeded: Number(req.body?.collaboratorsNeeded ?? 3),
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid collaboration project' });
      return;
    }

    const d = parsed.data;
    const id = newId();
    const convId = newId();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO collaboration_projects (
        id, owner_id, title, description, goals, skills_needed_json, collaborators_needed, deadline, status, moderation_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'RECRUITING', 'VISIBLE', ?, ?)`,
    ).run(
      id,
      req.user!.id,
      d.title,
      d.description,
      d.goals,
      JSON.stringify(d.skillsNeeded),
      d.collaboratorsNeeded,
      d.deadline ?? null,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO collaboration_members (id, project_id, user_id, role, status, message, joined_at)
       VALUES (?, ?, ?, 'OWNER', 'ACCEPTED', 'Project founder', ?)`,
    ).run(newId(), id, req.user!.id, now);

    db.prepare(
      `INSERT INTO conversations (id, type, title, collaboration_id, created_at)
       VALUES (?, 'COLLABORATION_GROUP', ?, ?, ?)`,
    ).run(convId, `${d.title} Team Chat`, id, now);
    db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run(
      convId,
      req.user!.id,
    );

    res.status(201).json({ collaborationId: id, conversationId: convId });
  });

  router.get('/collaborations/:id', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const row = db
      .prepare(
        `SELECT cp.*, u.first_name, u.last_name, u.major, p.username
         FROM collaboration_projects cp
         JOIN users u ON u.id = cp.owner_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE cp.id = ?`,
      )
      .get(id) as Record<string, unknown> | undefined;

    if (!row || (row.moderation_status !== 'VISIBLE' && req.user!.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Collaboration project not found' });
      return;
    }

    const members = db
      .prepare(
        `SELECT m.*, u.first_name, u.last_name, u.major, u.class_standing, p.username
         FROM collaboration_members m
         JOIN users u ON u.id = m.user_id
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE m.project_id = ?
         ORDER BY m.joined_at ASC`,
      )
      .all(id) as Array<Record<string, unknown>>;

    const isOwner = req.user!.id === row.owner_id;
    const isAcceptedMember = members.some(
      (m) => m.user_id === req.user!.id && m.status === 'ACCEPTED',
    );

    const conv = db
      .prepare('SELECT id FROM conversations WHERE collaboration_id = ? LIMIT 1')
      .get(id) as { id: string } | undefined;

    let groupMessages: Array<Record<string, unknown>> = [];
    if (conv && (isAcceptedMember || req.user!.role === 'ADMIN')) {
      const msgs = db
        .prepare(
          `SELECT m.*, u.first_name, u.last_name
           FROM messages m JOIN users u ON u.id = m.sender_id
           WHERE m.conversation_id = ? AND m.moderation_status = 'VISIBLE'
           ORDER BY m.created_at ASC`,
        )
        .all(conv.id) as Array<Record<string, unknown>>;
      groupMessages = msgs.map((m) => ({
        id: String(m.id),
        senderId: String(m.sender_id),
        senderName: `${m.first_name} ${m.last_name}`,
        body: String(m.body),
        createdAt: String(m.created_at),
      }));
    }

    const reviews = db
      .prepare(
        `SELECT r.*, u.first_name, u.last_name
         FROM reviews r JOIN users u ON u.id = r.reviewer_id
         WHERE r.related_entity_id = ? AND r.interaction_type = 'COLLABORATION' AND r.moderation_status = 'VISIBLE'`,
      )
      .all(id) as Array<Record<string, unknown>>;

    res.json({
      collaboration: formatCollaborationRow(row),
      members: members
        .filter((m) => m.status === 'ACCEPTED' || isOwner || m.user_id === req.user!.id)
        .map((m) => ({
          id: String(m.id),
          userId: String(m.user_id),
          name: `${m.first_name} ${m.last_name}`,
          username: String(m.username || m.user_id),
          major: String(m.major),
          classStanding: String(m.class_standing),
          role: String(m.role),
          status: String(m.status),
          message: String(m.message || ''),
          joinedAt: String(m.joined_at),
        })),
      isOwner,
      isAcceptedMember,
      conversationId: conv?.id ?? null,
      groupMessages,
      reviews: reviews.map((r) => ({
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

  router.post('/collaborations/:id/apply', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const collab = db
      .prepare('SELECT * FROM collaboration_projects WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!collab) {
      res.status(404).json({ error: 'Collaboration project not found' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM collaboration_members WHERE project_id = ? AND user_id = ?')
      .get(id, req.user!.id);
    if (existing) {
      res.status(409).json({ error: 'You have already applied or joined this collaboration' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const now = new Date().toISOString();
    const memId = newId();
    db.prepare(
      `INSERT INTO collaboration_members (id, project_id, user_id, role, status, message, joined_at)
       VALUES (?, ?, ?, 'MEMBER', 'PENDING', ?, ?)`,
    ).run(memId, id, req.user!.id, message.slice(0, 1000), now);

    createNotification(db, {
      userId: String(collab.owner_id),
      type: 'COLLAB_REQUEST',
      title: 'Collaboration Join Request',
      message: `${req.user!.firstName} ${req.user!.lastName} requested to join "${collab.title}".`,
      relatedEntityId: id,
    });

    res.status(201).json({ membershipId: memId, status: 'PENDING' });
  });

  router.post('/collaborations/:id/accept', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const collab = db
      .prepare('SELECT * FROM collaboration_projects WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!collab) {
      res.status(404).json({ error: 'Collaboration project not found' });
      return;
    }
    if (collab.owner_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the project owner can accept teammates' });
      return;
    }

    const memberId = String(req.body?.memberId || '');
    const member = db
      .prepare('SELECT * FROM collaboration_members WHERE id = ? AND project_id = ?')
      .get(memberId, id) as Record<string, unknown> | undefined;
    if (!member) {
      res.status(404).json({ error: 'Applicant not found' });
      return;
    }

    db.prepare("UPDATE collaboration_members SET status = 'ACCEPTED' WHERE id = ?").run(memberId);
    db.prepare("UPDATE collaboration_projects SET status = 'ACTIVE', updated_at = ? WHERE id = ? AND status = 'RECRUITING'").run(
      new Date().toISOString(),
      id,
    );

    const conv = db
      .prepare('SELECT id FROM conversations WHERE collaboration_id = ? LIMIT 1')
      .get(id) as { id: string } | undefined;
    if (conv) {
      db.prepare(
        'INSERT OR IGNORE INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)',
      ).run(conv.id, String(member.user_id));
    }

    createNotification(db, {
      userId: String(member.user_id),
      type: 'COLLAB_ACCEPTED',
      title: 'Joined Collaboration Team',
      message: `You were accepted into "${collab.title}"! Group chat is now unlocked.`,
      relatedEntityId: id,
    });

    res.json({ ok: true });
  });

  router.post('/collaborations/:id/reject', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const collab = db
      .prepare('SELECT owner_id FROM collaboration_projects WHERE id = ?')
      .get(id) as { owner_id: string } | undefined;
    if (!collab || collab.owner_id !== req.user!.id) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    db.prepare("UPDATE collaboration_members SET status = 'REJECTED' WHERE id = ? AND project_id = ?").run(
      String(req.body?.memberId || ''),
      id,
    );
    res.json({ ok: true });
  });

  router.post('/collaborations/:id/complete', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const collab = db
      .prepare('SELECT * FROM collaboration_projects WHERE id = ?')
      .get(id) as Record<string, unknown> | undefined;
    if (!collab) {
      res.status(404).json({ error: 'Collaboration project not found' });
      return;
    }
    if (collab.owner_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the project owner can mark the collaboration completed' });
      return;
    }
    db.prepare("UPDATE collaboration_projects SET status = 'COMPLETED', updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      id,
    );
    res.json({ status: 'COMPLETED' });
  });

  router.post('/collaborations/:id/messages', requireVerifiedUser, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const isAccepted = db
      .prepare("SELECT 1 FROM collaboration_members WHERE project_id = ? AND user_id = ? AND status = 'ACCEPTED'")
      .get(id, req.user!.id);
    if (!isAccepted) {
      res.status(403).json({ error: 'Only accepted team members can post in group messaging' });
      return;
    }

    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Message cannot be empty' });
      return;
    }

    const conv = db
      .prepare('SELECT id FROM conversations WHERE collaboration_id = ? LIMIT 1')
      .get(id) as { id: string } | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Collaboration group conversation not found' });
      return;
    }

    const msgId = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, body, is_read, moderation_status, created_at)
       VALUES (?, ?, ?, ?, 0, 'VISIBLE', ?)`,
    ).run(msgId, conv.id, req.user!.id, parsed.data.body, now);

    res.status(201).json({
      message: {
        id: msgId,
        senderId: req.user!.id,
        senderName: `${req.user!.firstName} ${req.user!.lastName}`,
        body: parsed.data.body,
        createdAt: now,
      },
    });
  });

  // ---------------- REVIEWS (C09 & C10) ----------------
  router.post('/reviews', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = reviewSchema.safeParse({
      ...req.body,
      rating: Number(req.body?.rating),
    });
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid review input',
        issues: parsed.error.issues,
      });
      return;
    }

    const d = parsed.data;
    let isCompleted = false;
    let isParticipant = false;

    if (
      d.interactionType === 'PROJECT' ||
      d.interactionType === 'PAID_SERVICE' ||
      d.interactionType === 'FREE_SERVICE'
    ) {
      const proj = db
        .prepare('SELECT * FROM projects WHERE id = ?')
        .get(d.relatedEntityId) as Record<string, unknown> | undefined;
      if (proj) {
        isCompleted = proj.status === 'COMPLETED';
        isParticipant =
          (proj.client_id === req.user!.id && proj.freelancer_id === d.revieweeId) ||
          (proj.freelancer_id === req.user!.id && proj.client_id === d.revieweeId);
      }
    } else if (d.interactionType === 'SKILL_EXCHANGE') {
      const sx = db
        .prepare('SELECT * FROM skill_exchange_posts WHERE id = ?')
        .get(d.relatedEntityId) as Record<string, unknown> | undefined;
      if (sx) {
        isCompleted = sx.status === 'COMPLETED';
        isParticipant =
          (sx.owner_id === req.user!.id && sx.matched_user_id === d.revieweeId) ||
          (sx.matched_user_id === req.user!.id && sx.owner_id === d.revieweeId);
      }
    } else if (d.interactionType === 'COLLABORATION') {
      const collab = db
        .prepare('SELECT * FROM collaboration_projects WHERE id = ?')
        .get(d.relatedEntityId) as Record<string, unknown> | undefined;
      if (collab) {
        isCompleted = collab.status === 'COMPLETED';
        const m1 = db
          .prepare("SELECT 1 FROM collaboration_members WHERE project_id = ? AND user_id = ? AND status = 'ACCEPTED'")
          .get(d.relatedEntityId, req.user!.id);
        const m2 = db
          .prepare("SELECT 1 FROM collaboration_members WHERE project_id = ? AND user_id = ? AND status = 'ACCEPTED'")
          .get(d.relatedEntityId, d.revieweeId);
        isParticipant = Boolean(m1 && m2);
      }
    }

    const dup = db
      .prepare(
        'SELECT id FROM reviews WHERE reviewer_id = ? AND reviewee_id = ? AND related_entity_id = ?',
      )
      .get(req.user!.id, d.revieweeId, d.relatedEntityId);

    const check = canReviewInteraction({
      reviewerId: req.user!.id,
      revieweeId: d.revieweeId,
      isCompleted,
      isParticipant,
      alreadyReviewed: Boolean(dup),
    });

    if (!check.allowed) {
      res.status(check.code).json({ error: check.reason });
      return;
    }

    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO reviews (id, reviewer_id, reviewee_id, interaction_type, related_entity_id, rating, comment, moderation_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'VISIBLE', ?)`,
    ).run(id, req.user!.id, d.revieweeId, d.interactionType, d.relatedEntityId, d.rating, d.comment, now);

    createNotification(db, {
      userId: d.revieweeId,
      type: 'REVIEW',
      title: `New ${d.rating}-Star Review`,
      message: `${req.user!.firstName} ${req.user!.lastName} left a review on your profile.`,
      relatedEntityId: d.relatedEntityId,
    });

    res.status(201).json({
      review: {
        id,
        rating: d.rating,
        comment: d.comment,
        reviewerId: req.user!.id,
        revieweeId: d.revieweeId,
        createdAt: now,
      },
    });
  });

  // ---------------- REPORTS, SUPPORT, NOTIFICATIONS, UPLOADS ----------------
  router.post('/reports', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = reportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Incomplete report' });
      return;
    }

    const d = parsed.data;
    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO reports (id, reporter_id, content_type, content_id, reason, explanation, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
    ).run(id, req.user!.id, d.contentType, d.contentId, d.reason, d.explanation, now, now);

    res.status(201).json({
      report: {
        id,
        contentType: d.contentType,
        contentId: d.contentId,
        reason: d.reason,
        explanation: d.explanation,
        status: 'PENDING',
        createdAt: now,
      },
    });
  });

  router.get('/support-tickets', requireVerifiedUser, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id) as Array<Record<string, unknown>>;

    res.json({
      tickets: rows.map((t) => ({
        id: String(t.id),
        subject: String(t.subject),
        message: String(t.message),
        projectId: t.project_id ? String(t.project_id) : null,
        attachmentUrl: t.attachment_url ? String(t.attachment_url) : null,
        status: String(t.status),
        adminResponse: t.admin_response ? String(t.admin_response) : null,
        createdAt: String(t.created_at),
        updatedAt: String(t.updated_at),
      })),
    });
  });

  router.post('/support-tickets', requireVerifiedUser, (req: AuthedRequest, res) => {
    const parsed = supportTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Support request cannot be blank' });
      return;
    }
    const d = parsed.data;
    if (!isSafeHttpOrRelativeUrl(d.attachmentUrl)) {
      res.status(400).json({ error: 'Invalid attachment URL' });
      return;
    }

    const id = newId();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO support_tickets (id, user_id, subject, message, project_id, attachment_url, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)`,
    ).run(id, req.user!.id, d.subject, d.message, d.projectId || null, d.attachmentUrl || null, now, now);

    res.status(201).json({
      ticket: {
        id,
        subject: d.subject,
        message: d.message,
        projectId: d.projectId || null,
        status: 'OPEN',
        createdAt: now,
      },
    });
  });

  router.get('/notifications', requireVerifiedUser, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user!.id) as Array<Record<string, unknown>>;
    res.json({
      notifications: rows.map((n) => ({
        id: String(n.id),
        type: String(n.type),
        title: String(n.title),
        message: String(n.message),
        relatedEntityId: n.related_entity_id ? String(n.related_entity_id) : null,
        isRead: Number(n.is_read) === 1,
        createdAt: String(n.created_at),
      })),
      unreadCount: rows.filter((n) => Number(n.is_read) === 0).length,
    });
  });

  router.post('/notifications/:id/read', requireVerifiedUser, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
      String(req.params.id),
      req.user!.id,
    );
    res.json({ ok: true });
  });

  router.post('/uploads', requireVerifiedUser, async (req: AuthedRequest, res) => {
    try {
      const saved = await storageAdapter.saveFile({
        fileName: String(req.body?.fileName || ''),
        mimeType: String(req.body?.mimeType || ''),
        fileSize: Number(req.body?.fileSize || 0),
        contentBase64: typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : undefined,
        simulateOnly: Boolean(req.body?.simulateOnly),
      });
      res.status(201).json({ file: saved });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'File upload failed validation' });
    }
  });

  router.get('/uploads/:storedName', requireVerifiedUser, (req: AuthedRequest, res) => {
    const storedName = String(req.params.storedName || '');
    const fileUrl = `/api/uploads/${encodeURIComponent(storedName)}`;

    // Enforce project file authorization if linked to a project submission
    const linked = db
      .prepare(
        `SELECT p.client_id, p.freelancer_id
         FROM project_files pf
         JOIN project_submissions ps ON ps.id = pf.submission_id
         JOIN projects p ON p.id = ps.project_id
         WHERE pf.file_url = ? LIMIT 1`,
      )
      .get(fileUrl) as { client_id: string; freelancer_id: string } | undefined;

    if (
      linked &&
      req.user!.role !== 'ADMIN' &&
      req.user!.id !== linked.client_id &&
      req.user!.id !== linked.freelancer_id
    ) {
      res.status(403).json({ error: 'You are not authorized to access this project file' });
      return;
    }

    const localPath = storageAdapter.resolveLocalPath(storedName);
    if (!localPath) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.sendFile(localPath);
  });

  // ---------------- ADMIN CONSOLE ----------------
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const stats = {
      users: (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c,
      activeServices: (db.prepare("SELECT COUNT(*) as c FROM service_listings WHERE status = 'ACTIVE' AND moderation_status = 'VISIBLE'").get() as { c: number }).c,
      projects: (db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number }).c,
      openReports: (db.prepare("SELECT COUNT(*) as c FROM reports WHERE status IN ('PENDING', 'UNDER_REVIEW')").get() as { c: number }).c,
      openTickets: (db.prepare("SELECT COUNT(*) as c FROM support_tickets WHERE status IN ('OPEN', 'IN_PROGRESS')").get() as { c: number }).c,
      skillExchanges: (db.prepare('SELECT COUNT(*) as c FROM skill_exchange_posts').get() as { c: number }).c,
      collaborations: (db.prepare('SELECT COUNT(*) as c FROM collaboration_projects').get() as { c: number }).c,
    };

    const auditLogs = db
      .prepare(
        `SELECT a.*, u.first_name, u.last_name, u.email
         FROM admin_audit_logs a
         JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC LIMIT 50`,
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      stats,
      auditLogs: auditLogs.map((l) => ({
        id: String(l.id),
        adminName: `${l.first_name} ${l.last_name}`,
        adminEmail: String(l.email),
        action: String(l.action),
        targetType: String(l.target_type),
        targetId: String(l.target_id),
        details: String(l.details),
        createdAt: String(l.created_at),
      })),
    });
  });

  router.get('/admin/users', requireAdmin, (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const rows = db
      .prepare(
        `SELECT u.*, p.username
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id
         ORDER BY u.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    const users = rows
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.email).toLowerCase().includes(q) ||
          `${u.first_name} ${u.last_name}`.toLowerCase().includes(q) ||
          String(u.major).toLowerCase().includes(q)
        );
      })
      .map((u) => ({
        id: String(u.id),
        firstName: String(u.first_name),
        lastName: String(u.last_name),
        email: String(u.email),
        username: String(u.username || u.id),
        role: String(u.role),
        major: String(u.major),
        classStanding: String(u.class_standing),
        emailVerifiedAt: u.email_verified_at ? String(u.email_verified_at) : null,
        isActive: Number(u.is_active) === 1,
        createdAt: String(u.created_at),
      }));

    res.json({ users });
  });

  router.patch('/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
    const targetId = String(req.params.id);
    if (targetId === req.user!.id) {
      res.status(400).json({ error: 'Administrators cannot suspend their own account' });
      return;
    }
    const isActive = Boolean(req.body?.isActive);
    db.prepare('UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?').run(
      isActive ? 1 : 0,
      new Date().toISOString(),
      targetId,
    );
    if (!isActive) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }
    logAdminAction(
      db,
      req.user!.id,
      isActive ? 'REACTIVATE_USER' : 'SUSPEND_USER',
      'USER',
      targetId,
      isActive ? 'Account reactivated by administrator' : 'Account suspended by administrator',
    );
    res.json({ ok: true, isActive });
  });

  router.get('/admin/reports', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT r.*, u.first_name, u.last_name, u.email
         FROM reports r JOIN users u ON u.id = r.reporter_id
         ORDER BY r.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      reports: rows.map((r) => ({
        id: String(r.id),
        contentType: String(r.content_type),
        contentId: String(r.content_id),
        reason: String(r.reason),
        explanation: String(r.explanation),
        status: String(r.status),
        adminNotes: r.admin_notes ? String(r.admin_notes) : null,
        reporterName: `${r.first_name} ${r.last_name}`,
        reporterEmail: String(r.email),
        createdAt: String(r.created_at),
      })),
    });
  });

  router.patch('/admin/reports/:id', requireAdmin, (req: AuthedRequest, res) => {
    const reportId = String(req.params.id);
    const status = String(req.body?.status || 'UNDER_REVIEW');
    const adminNotes = typeof req.body?.adminNotes === 'string' ? req.body.adminNotes.trim() : '';

    db.prepare('UPDATE reports SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?').run(
      status,
      adminNotes || null,
      new Date().toISOString(),
      reportId,
    );
    logAdminAction(db, req.user!.id, `REPORT_${status}`, 'REPORT', reportId, adminNotes || status);
    res.json({ ok: true });
  });

  router.post('/admin/moderate', requireAdmin, (req: AuthedRequest, res) => {
    const contentType = String(req.body?.contentType || '');
    const contentId = String(req.body?.contentId || '');
    const action = String(req.body?.action || ''); // HIDE | ARCHIVE | PERMANENT_DELETE | RESTORE
    const reportId = typeof req.body?.reportId === 'string' ? req.body.reportId : null;

    if (!contentType || !contentId || !['HIDE', 'ARCHIVE', 'PERMANENT_DELETE', 'RESTORE'].includes(action)) {
      res.status(400).json({ error: 'Invalid moderation action' });
      return;
    }

    const now = new Date().toISOString();
    const modStatus =
      action === 'HIDE'
        ? 'HIDDEN'
        : action === 'ARCHIVE'
          ? 'ARCHIVED'
          : action === 'RESTORE'
            ? 'VISIBLE'
            : 'DELETED';

    const tableMap: Record<string, string> = {
      SERVICE_LISTING: 'service_listings',
      PROJECT_REQUEST: 'project_requests',
      MESSAGE: 'messages',
      REVIEW: 'reviews',
      SKILL_EXCHANGE: 'skill_exchange_posts',
      COLLABORATION: 'collaboration_projects',
      PROFILE: 'profiles',
    };

    const table = tableMap[contentType];
    if (!table) {
      res.status(400).json({ error: `Unsupported content type: ${contentType}` });
      return;
    }

    if (action === 'PERMANENT_DELETE') {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(contentId);
    } else {
      db.prepare(`UPDATE ${table} SET moderation_status = ? WHERE id = ?`).run(modStatus, contentId);
      if (action === 'ARCHIVE' && contentType === 'SERVICE_LISTING') {
        db.prepare("UPDATE service_listings SET status = 'ARCHIVED' WHERE id = ?").run(contentId);
      }
    }

    if (reportId) {
      db.prepare("UPDATE reports SET status = 'RESOLVED', admin_notes = ?, updated_at = ? WHERE id = ?").run(
        `Action taken: ${action}`,
        now,
        reportId,
      );
    }

    logAdminAction(db, req.user!.id, action, contentType, contentId, `Moderation action ${action} executed`);
    res.json({ ok: true, action, moderationStatus: modStatus });
  });

  router.get('/admin/support', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT t.*, u.first_name, u.last_name, u.email
         FROM support_tickets t JOIN users u ON u.id = t.user_id
         ORDER BY t.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;

    res.json({
      tickets: rows.map((t) => ({
        id: String(t.id),
        userId: String(t.user_id),
        userName: `${t.first_name} ${t.last_name}`,
        userEmail: String(t.email),
        subject: String(t.subject),
        message: String(t.message),
        projectId: t.project_id ? String(t.project_id) : null,
        status: String(t.status),
        adminResponse: t.admin_response ? String(t.admin_response) : null,
        createdAt: String(t.created_at),
      })),
    });
  });

  router.patch('/admin/support/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const status = String(req.body?.status || 'RESOLVED');
    const adminResponse = typeof req.body?.adminResponse === 'string' ? req.body.adminResponse.trim() : '';
    const now = new Date().toISOString();

    const ticket = db.prepare('SELECT user_id, subject FROM support_tickets WHERE id = ?').get(id) as
      | { user_id: string; subject: string }
      | undefined;
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found' });
      return;
    }

    db.prepare('UPDATE support_tickets SET status = ?, admin_response = ?, updated_at = ? WHERE id = ?').run(
      status,
      adminResponse || null,
      now,
      id,
    );

    createNotification(db, {
      userId: ticket.user_id,
      type: 'SUPPORT',
      title: 'Support Ticket Updated',
      message: `Your ticket "${ticket.subject}" is now ${status}.`,
      relatedEntityId: id,
    });

    logAdminAction(db, req.user!.id, 'UPDATE_SUPPORT_TICKET', 'SUPPORT_TICKET', id, `Status: ${status}`);
    res.json({ ok: true });
  });

  router.post('/admin/categories', requireAdmin, (req: AuthedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Category name is required' });
      return;
    }
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const id = `cat-${slug}-${newId().slice(0, 4)}`;
    db.prepare(
      'INSERT INTO categories (id, name, slug, description, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
    ).run(id, name, slug, description, new Date().toISOString());

    logAdminAction(db, req.user!.id, 'CREATE_CATEGORY', 'CATEGORY', id, `Created category ${name}`);
    res.status(201).json({ category: { id, name, slug, description, isActive: true } });
  });

  router.delete('/admin/categories/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    db.prepare('UPDATE categories SET is_active = 0 WHERE id = ?').run(id);
    logAdminAction(db, req.user!.id, 'ARCHIVE_CATEGORY', 'CATEGORY', id, 'Category deactivated');
    res.json({ ok: true });
  });

  return router;
}

function formatSkillExchangeRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    ownerName: `${r.first_name} ${r.last_name}`,
    ownerUsername: String(r.username || r.owner_id),
    ownerMajor: String(r.major),
    ownerClassStanding: String(r.class_standing),
    skillOffered: String(r.skill_offered),
    skillWanted: String(r.skill_wanted),
    description: String(r.description),
    availability: String(r.availability),
    meetingMethod: String(r.meeting_method),
    locationPref: String(r.location_pref),
    deadline: r.deadline ? String(r.deadline) : null,
    status: String(r.status),
    matchedUserId: r.matched_user_id ? String(r.matched_user_id) : null,
    ownerConfirmed: Number(r.owner_confirmed) === 1,
    partnerConfirmed: Number(r.partner_confirmed) === 1,
    createdAt: String(r.created_at),
  };
}

function formatCollaborationRow(r: Record<string, unknown>) {
  let skills: string[] = [];
  try {
    skills = JSON.parse(String(r.skills_needed_json || '[]'));
  } catch {
    skills = [];
  }
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    ownerName: `${r.first_name} ${r.last_name}`,
    ownerUsername: String(r.username || r.owner_id),
    ownerMajor: String(r.major || ''),
    title: String(r.title),
    description: String(r.description),
    goals: String(r.goals),
    skillsNeeded: skills,
    collaboratorsNeeded: Number(r.collaborators_needed || 1),
    memberCount: Number(r.member_count || 1),
    deadline: r.deadline ? String(r.deadline) : null,
    status: String(r.status),
    createdAt: String(r.created_at),
  };
}
