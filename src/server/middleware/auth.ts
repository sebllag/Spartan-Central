import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { AccountRole, PublicUser } from '../../shared/types';
import { newId } from '../db';

export interface AuthedRequest extends Request {
  user?: PublicUser;
  sessionToken?: string;
}

const SESSION_COOKIE_NAME = 'spartan_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface RateEntry {
  timestamps: number[];
}

const loginRateStore = new Map<string, RateEntry>();
const messageRateStore = new Map<string, RateEntry>();
const lastMessageBodyStore = new Map<string, { body: string; at: number }>();

export function clearRateLimiters(): void {
  loginRateStore.clear();
  messageRateStore.clear();
  lastMessageBodyStore.clear();
}

export function checkSlidingRateLimit(
  store: Map<string, RateEntry>,
  key: string,
  maxRequests: number,
  windowMs: number,
): boolean {
  if (process.env.DISABLE_RATE_LIMIT === 'true') return true;
  const now = Date.now();
  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);
  if (entry.timestamps.length >= maxRequests) {
    store.set(key, entry);
    return false;
  }
  entry.timestamps.push(now);
  store.set(key, entry);
  return true;
}

export function checkLoginRateLimit(key: string): boolean {
  return checkSlidingRateLimit(loginRateStore, key, 20, 5 * 60 * 1000);
}

export function checkMessageRateLimit(userId: string, body: string): { ok: true } | { ok: false; reason: string } {
  if (process.env.DISABLE_RATE_LIMIT === 'true') return { ok: true };
  const allowed = checkSlidingRateLimit(messageRateStore, userId, 30, 60 * 1000);
  if (!allowed) {
    return { ok: false, reason: 'Messaging rate limit exceeded. Please wait a moment before sending more messages.' };
  }
  const normalized = body.trim();
  const prev = lastMessageBodyStore.get(userId);
  const now = Date.now();
  if (prev && prev.body === normalized && now - prev.at < 2000) {
    return { ok: false, reason: 'Duplicate message sent too quickly. Please wait a couple seconds.' };
  }
  lastMessageBodyStore.set(userId, { body: normalized, at: now });
  return { ok: true };
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
    return true;
  }
  return Boolean(req.secure);
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const https = isHttpsRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (https) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (https) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function createSession(db: DatabaseSync, userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  ).run(token, userId, expiresAt, now.toISOString());
  return token;
}

export function buildPublicUser(db: DatabaseSync, userId: string): PublicUser | null {
  const row = db
    .prepare(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.email_verified_at,
              u.profile_photo_url, u.major, u.class_standing, u.is_active, u.created_at,
              p.username, p.bio, p.skills_json, p.availability, p.location_preference
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ?`,
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;

  const stats = db
    .prepare(
      `SELECT AVG(rating) as avg_rating, COUNT(*) as cnt
       FROM reviews
       WHERE reviewee_id = ? AND moderation_status = 'VISIBLE'`,
    )
    .get(userId) as { avg_rating: number | null; cnt: number };

  let skills: string[] = [];
  try {
    skills = JSON.parse(String(row.skills_json || '[]'));
  } catch {
    skills = [];
  }

  return {
    id: String(row.id),
    firstName: String(row.first_name),
    lastName: String(row.last_name),
    email: String(row.email),
    role: row.role as AccountRole,
    emailVerifiedAt: row.email_verified_at ? String(row.email_verified_at) : null,
    profilePhotoUrl: row.profile_photo_url ? String(row.profile_photo_url) : null,
    major: String(row.major),
    classStanding: String(row.class_standing),
    isActive: Number(row.is_active) === 1,
    username: row.username ? String(row.username) : String(row.id),
    bio: row.bio ? String(row.bio) : '',
    skills,
    availability: row.availability ? String(row.availability) : 'Flexible',
    locationPreference: row.location_preference ? String(row.location_preference) : 'On-campus or Remote',
    averageRating:
      stats.cnt > 0 && stats.avg_rating !== null ? Number(Number(stats.avg_rating).toFixed(2)) : null,
    reviewCount: Number(stats.cnt || 0),
    createdAt: String(row.created_at),
  };
}

export function extractSessionToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

export function attachAuth(db: DatabaseSync) {
  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    const token = extractSessionToken(req);
    if (!token) {
      next();
      return;
    }
    const session = db
      .prepare('SELECT token, user_id, expires_at FROM sessions WHERE token = ?')
      .get(token) as { token: string; user_id: string; expires_at: string } | undefined;
    if (!session) {
      next();
      return;
    }
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      next();
      return;
    }
    const user = buildPublicUser(db, session.user_id);
    if (user) {
      req.user = user;
      req.sessionToken = token;
    }
    next();
  };
}

export function requireCsrfProtection(req: Request, res: Response, next: NextFunction): void {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (!mutating) {
    next();
    return;
  }
  // If authenticated purely via Bearer header, CSRF isn't applicable.
  const hasBearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
  const hasCookie = Boolean(parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME]);
  if (!hasCookie || hasBearer) {
    next();
    return;
  }
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'SpartanCentral') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (typeof origin === 'string' && typeof host === 'string') {
    try {
      const parsed = new URL(origin);
      if (parsed.host === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ error: 'CSRF check failed for cookie-authenticated request' });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (!req.user.isActive) {
    res.status(403).json({ error: 'Your account has been deactivated or suspended' });
    return;
  }
  next();
}

export function requireVerifiedUser(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (!req.user.isActive) {
    res.status(403).json({ error: 'Your account has been deactivated or suspended' });
    return;
  }
  if (!req.user.emailVerifiedAt) {
    res.status(403).json({
      code: 'EMAIL_NOT_VERIFIED',
      error: 'You must verify your @sjsu.edu email address before viewing or using Spartan Central content.',
    });
    return;
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (!req.user.emailVerifiedAt) {
    res.status(403).json({ error: 'Verified account required' });
    return;
  }
  if (req.user.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrator access required' });
    return;
  }
  next();
}

export function createNotification(
  db: DatabaseSync,
  params: {
    userId: string;
    type: string;
    title: string;
    message: string;
    relatedEntityId?: string | null;
  },
): void {
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, message, related_entity_id, is_read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
  ).run(
    newId(),
    params.userId,
    params.type,
    params.title,
    params.message,
    params.relatedEntityId ?? null,
    new Date().toISOString(),
  );
}

export function logAdminAction(
  db: DatabaseSync,
  adminId: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
): void {
  db.prepare(
    `INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(newId(), adminId, action, targetType, targetId, details, new Date().toISOString());
}
