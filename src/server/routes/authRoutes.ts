import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  loginSchema,
  normalizeEmail,
  registerSchema,
  sjsuEmailSchema,
} from '../../shared/validation';
import { verificationAdapter } from '../adapters/verificationAdapter';
import { newId } from '../db';
import {
  type AuthedRequest,
  buildPublicUser,
  checkLoginRateLimit,
  clearSessionCookie,
  createSession,
  requireAuth,
  setSessionCookie,
} from '../middleware/auth';

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid registration data',
        issues: parsed.error.issues,
      });
      return;
    }

    const { firstName, lastName, email, password, major, classStanding, username } = parsed.data;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: string }
      | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this @sjsu.edu email already exists' });
      return;
    }

    const baseHandle = (
      username ||
      `${firstName}${lastName}`
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
    ).slice(0, 24) || 'spartan';

    let finalUsername = baseHandle.toLowerCase();
    const taken = db.prepare('SELECT id FROM profiles WHERE username = ?').get(finalUsername);
    if (taken) {
      finalUsername = `${finalUsername}${crypto.randomInt(100, 999)}`;
    }

    const userId = newId();
    const now = new Date().toISOString();
    const passwordHash = bcrypt.hashSync(password, 10);
    const code = verificationAdapter.generateCode(email);

    db.prepare(
      `INSERT INTO users (id, first_name, last_name, email, password_hash, role, email_verified_at, verification_code, major, class_standing, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'STUDENT', NULL, ?, ?, ?, 1, ?, ?)`,
    ).run(userId, firstName, lastName, email, passwordHash, code, major, classStanding, now, now);

    db.prepare(
      `INSERT INTO profiles (id, user_id, username, bio, skills_json, availability, location_preference, moderation_status, created_at, updated_at)
       VALUES (?, ?, ?, '', '[]', 'Flexible', 'On-campus or Remote', 'VISIBLE', ?, ?)`,
    ).run(newId(), userId, finalUsername, now, now);

    const dispatch = await verificationAdapter.dispatchVerificationCode(email, code);
    const token = createSession(db, userId);
    setSessionCookie(req, res, token);

    const user = buildPublicUser(db, userId);
    res.status(201).json({
      user,
      token,
      verification: {
        required: true,
        devCodeVisible: dispatch.devCodeVisible,
        devCode: dispatch.devCode,
      },
    });
  });

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid login credentials',
      });
      return;
    }

    const { email, password } = parsed.data;
    const rateKey = `${req.ip}:${email}`;
    if (!checkLoginRateLimit(rateKey)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const row = db
      .prepare('SELECT id, password_hash, is_active, verification_code FROM users WHERE email = ?')
      .get(email) as
      | { id: string; password_hash: string; is_active: number; verification_code: string | null }
      | undefined;

    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid @sjsu.edu email or password' });
      return;
    }

    if (Number(row.is_active) !== 1) {
      res.status(403).json({
        error: 'This account has been deactivated or suspended. Please contact support.',
      });
      return;
    }

    const token = createSession(db, row.id);
    setSessionCookie(req, res, token);
    const user = buildPublicUser(db, row.id);

    res.json({
      user,
      token,
      verificationRequired: !user?.emailVerifiedAt,
      devCode:
        !user?.emailVerifiedAt && process.env.NODE_ENV !== 'production'
          ? row.verification_code || process.env.DEV_VERIFICATION_CODE || 'SPARTAN2026'
          : undefined,
    });
  });

  router.post('/logout', (req: AuthedRequest, res) => {
    if (req.sessionToken) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(req.sessionToken);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  router.get('/me', (req: AuthedRequest, res) => {
    if (!req.user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({
      authenticated: true,
      user: req.user,
      token: req.sessionToken,
      devCode:
        !req.user.emailVerifiedAt && process.env.NODE_ENV !== 'production'
          ? process.env.DEV_VERIFICATION_CODE || 'SPARTAN2026'
          : undefined,
    });
  });

  router.post('/verify-email', requireAuth, (req: AuthedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const row = db
      .prepare('SELECT id, verification_code, email_verified_at FROM users WHERE id = ?')
      .get(req.user!.id) as
      | { id: string; verification_code: string | null; email_verified_at: string | null }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    if (row.email_verified_at) {
      res.json({ user: buildPublicUser(db, row.id), alreadyVerified: true });
      return;
    }

    const expected = row.verification_code || process.env.DEV_VERIFICATION_CODE || 'SPARTAN2026';
    if (!verificationAdapter.verifyCode(expected, code)) {
      res.status(400).json({ error: 'Invalid verification code. Try SPARTAN2026 in development mode.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?').run(
      now,
      now,
      row.id,
    );

    res.json({
      user: buildPublicUser(db, row.id),
      verified: true,
    });
  });

  router.post('/resend-verification', requireAuth, async (req: AuthedRequest, res) => {
    const code = verificationAdapter.generateCode(req.user!.email);
    db.prepare('UPDATE users SET verification_code = ?, updated_at = ? WHERE id = ?').run(
      code,
      new Date().toISOString(),
      req.user!.id,
    );
    const dispatch = await verificationAdapter.dispatchVerificationCode(req.user!.email, code);
    res.json(dispatch);
  });

  router.post('/forgot-password', (req, res) => {
    const parsed = sjsuEmailSchema.safeParse(req.body?.email || '');
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Valid @sjsu.edu email required' });
      return;
    }
    const email = normalizeEmail(parsed.data);
    const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: string }
      | undefined;

    if (!user) {
      // Return generic acknowledgement without leaking account existence in prod
      res.json({
        ok: true,
        message: 'If an account matches that @sjsu.edu email, a simulated reset token has been issued.',
      });
      return;
    }

    const token = `RST-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    db.prepare(
      'INSERT INTO password_resets (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    ).run(token, user.id, expiresAt, now.toISOString());

    res.json({
      ok: true,
      message: 'Simulated password reset token generated.',
      devResetToken: process.env.NODE_ENV !== 'production' ? token : undefined,
    });
  });

  router.post('/reset-password', (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!token || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      res.status(400).json({
        error: 'Valid reset token and new password (8+ characters with letters and numbers) are required',
      });
      return;
    }

    const resetRow = db
      .prepare('SELECT token, user_id, expires_at, used_at FROM password_resets WHERE token = ?')
      .get(token) as
      | { token: string; user_id: string; expires_at: string; used_at: string | null }
      | undefined;

    if (!resetRow || resetRow.used_at || new Date(resetRow.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Reset token is invalid or expired' });
      return;
    }

    const now = new Date().toISOString();
    const hash = bcrypt.hashSync(newPassword, 10);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hash,
      now,
      resetRow.user_id,
    );
    db.prepare('UPDATE password_resets SET used_at = ? WHERE token = ?').run(now, token);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(resetRow.user_id);

    res.json({ ok: true, message: 'Password updated. You can now log in with your new password.' });
  });

  router.post('/deactivate', requireAuth, (req: AuthedRequest, res) => {
    const now = new Date().toISOString();
    db.prepare('UPDATE users SET is_active = 0, updated_at = ? WHERE id = ?').run(now, req.user!.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(req.user!.id);
    clearSessionCookie(req, res);
    res.json({ ok: true, message: 'Account deactivated' });
  });

  return router;
}
