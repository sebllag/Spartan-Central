import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;
let currentDbPath: string | null = null;

export function newId(): string {
  return crypto.randomUUID();
}

export function getDb(customPath?: string): DatabaseSync {
  const targetPath =
    customPath ||
    process.env.SPARTAN_DB_PATH ||
    path.resolve(process.cwd(), 'data', 'spartan-central.db');

  if (dbInstance && currentDbPath === targetPath) {
    return dbInstance;
  }

  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  initSchema(db);
  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function resetDbForTests(customPath = ':memory:'): DatabaseSync {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close errors during test resets
    }
    dbInstance = null;
    currentDbPath = null;
  }
  return getDb(customPath);
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'STUDENT',
      email_verified_at TEXT,
      verification_code TEXT,
      profile_photo_url TEXT,
      major TEXT NOT NULL,
      class_standing TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      username TEXT NOT NULL UNIQUE,
      bio TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      availability TEXT NOT NULL DEFAULT 'Flexible',
      location_preference TEXT NOT NULL DEFAULT 'On-campus or Remote',
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_listings (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(id),
      price REAL NOT NULL DEFAULT 0,
      pricing_type TEXT NOT NULL DEFAULT 'FIXED',
      is_free INTEGER NOT NULL DEFAULT 0,
      estimated_duration TEXT NOT NULL,
      deliverables TEXT NOT NULL,
      availability TEXT NOT NULL DEFAULT 'Flexible',
      skills_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portfolio_items (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      file_url TEXT,
      external_url TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_requests (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(id),
      skills_needed_json TEXT NOT NULL DEFAULT '[]',
      budget REAL NOT NULL DEFAULT 0,
      is_paid INTEGER NOT NULL DEFAULT 1,
      deadline TEXT NOT NULL,
      availability_requirements TEXT NOT NULL DEFAULT 'Flexible',
      collaborators_needed INTEGER NOT NULL DEFAULT 1,
      visibility TEXT NOT NULL DEFAULT 'SJSU_ONLY',
      attachment_url TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_applications (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES project_requests(id) ON DELETE CASCADE,
      freelancer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      proposal_message TEXT NOT NULL,
      proposed_price REAL NOT NULL,
      estimated_timeline TEXT NOT NULL,
      relevant_skills_json TEXT NOT NULL DEFAULT '[]',
      portfolio_item_id TEXT,
      attachment_url TEXT,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL UNIQUE REFERENCES project_requests(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL REFERENCES users(id),
      freelancer_id TEXT NOT NULL REFERENCES users(id),
      agreed_price REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'MATCHED',
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_history (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      actor_id TEXT NOT NULL REFERENCES users(id),
      event_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_submissions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      submitted_by TEXT NOT NULL REFERENCES users(id),
      message TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS project_files (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL REFERENCES project_submissions(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      file_url TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revision_requests (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL REFERENCES users(id),
      details TEXT NOT NULL,
      attachment_url TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
      skill_exchange_id TEXT,
      collaboration_id TEXT,
      is_blocked INTEGER NOT NULL DEFAULT 0,
      blocked_by TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conversation_participants (
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (conversation_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES users(id),
      body TEXT NOT NULL,
      attachment_url TEXT,
      attachment_name TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_exchange_posts (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_offered TEXT NOT NULL,
      skill_wanted TEXT NOT NULL,
      description TEXT NOT NULL,
      availability TEXT NOT NULL,
      meeting_method TEXT NOT NULL DEFAULT 'On-campus or Video Call',
      location_pref TEXT NOT NULL DEFAULT 'MLK Library',
      deadline TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      matched_user_id TEXT,
      owner_confirmed INTEGER NOT NULL DEFAULT 0,
      partner_confirmed INTEGER NOT NULL DEFAULT 0,
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_exchange_proposals (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL REFERENCES skill_exchange_posts(id) ON DELETE CASCADE,
      proposer_id TEXT NOT NULL REFERENCES users(id),
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collaboration_projects (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      goals TEXT NOT NULL,
      skills_needed_json TEXT NOT NULL DEFAULT '[]',
      collaborators_needed INTEGER NOT NULL DEFAULT 3,
      deadline TEXT,
      status TEXT NOT NULL DEFAULT 'RECRUITING',
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collaboration_members (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES collaboration_projects(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id),
      role TEXT NOT NULL DEFAULT 'MEMBER',
      status TEXT NOT NULL DEFAULT 'PENDING',
      message TEXT NOT NULL DEFAULT '',
      joined_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      reviewer_id TEXT NOT NULL REFERENCES users(id),
      reviewee_id TEXT NOT NULL REFERENCES users(id),
      interaction_type TEXT NOT NULL,
      related_entity_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      moderation_status TEXT NOT NULL DEFAULT 'VISIBLE',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL REFERENCES users(id),
      content_type TEXT NOT NULL,
      content_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      explanation TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      admin_notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      related_entity_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      project_id TEXT,
      attachment_url TEXT,
      status TEXT NOT NULL DEFAULT 'OPEN',
      admin_response TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      client_id TEXT NOT NULL REFERENCES users(id),
      freelancer_id TEXT NOT NULL REFERENCES users(id),
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'UNPAID',
      simulated_method TEXT NOT NULL,
      provider_reference TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL REFERENCES users(id),
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}
