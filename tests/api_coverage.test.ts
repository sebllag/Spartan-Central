import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApiApp } from '../src/server/createApp';
import { resetDbForTests } from '../src/server/db';
import { clearRateLimiters } from '../src/server/middleware/auth';

let baseUrl = '';
let closeServer: () => Promise<void>;

async function api(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SpartanCentral',
  };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

async function loginAs(email: string): Promise<string> {
  const res = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password: 'Spartan!2026' },
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.data)}`);
  return String(res.data.token);
}

test.before(async () => {
  process.env.DISABLE_RATE_LIMIT = 'true';
  clearRateLimiters();
  const db = resetDbForTests(':memory:');
  const { app } = createApiApp({ db, seed: true });
  await new Promise<void>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      closeServer = () => new Promise<void>((r) => server.close(() => r()));
      resolve();
    });
  });
});

test.after(async () => {
  if (closeServer) await closeServer();
});

test('Auth & SJSU verification gate enforces @sjsu.edu and blocks unverified users', async () => {
  // Reject non-SJSU and subdomain emails
  const badDomain = await api('/api/auth/register', {
    method: 'POST',
    body: {
      firstName: 'Sam',
      lastName: 'Lee',
      email: 'sam@gmail.com',
      password: 'Password123',
      passwordConfirm: 'Password123',
      major: 'CS',
      classStanding: 'Junior',
    },
  });
  assert.equal(badDomain.status, 400);

  const subDomain = await api('/api/auth/register', {
    method: 'POST',
    body: {
      firstName: 'Sam',
      lastName: 'Lee',
      email: 'sam@cs.sjsu.edu',
      password: 'Password123',
      passwordConfirm: 'Password123',
      major: 'CS',
      classStanding: 'Junior',
    },
  });
  assert.equal(subDomain.status, 400);

  // Valid @sjsu.edu registration creates unverified account
  const reg = await api('/api/auth/register', {
    method: 'POST',
    body: {
      firstName: 'Taylor',
      lastName: 'Nguyen',
      email: '  Taylor.Nguyen@SJSU.EDU ',
      password: 'Password123',
      passwordConfirm: 'Password123',
      major: 'Computer Science',
      classStanding: 'Junior',
    },
  });
  assert.equal(reg.status, 201);
  const token = String(reg.data.token);

  // Unverified user is blocked from platform content
  const blocked = await api('/api/services', { token });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'EMAIL_NOT_VERIFIED');

  // Verify with simulated dev code SPARTAN2026
  const verified = await api('/api/auth/verify-email', {
    method: 'POST',
    token,
    body: { code: 'SPARTAN2026' },
  });
  assert.equal(verified.status, 200);

  const allowed = await api('/api/services', { token });
  assert.equal(allowed.status, 200);
});

test('C01 & C02: Service search and filtering (valid, invalid price range, no-result)', async () => {
  const token = await loginAs('client01@sjsu.edu');

  // C01: Valid search & filtering
  const c01 = await api('/api/services?q=Graduation&categoryId=cat-photo&minPrice=100&maxPrice=200', { token });
  assert.equal(c01.status, 200);
  const services = c01.data.services as Array<{ title: string }>;
  assert.ok(services.some((s) => s.title.includes('Graduation Photography Package')));

  // C02: Invalid price range (min > max)
  const c02Invalid = await api('/api/services?minPrice=300&maxPrice=50', { token });
  assert.equal(c02Invalid.status, 400);

  // C02: No-result search returns empty array cleanly
  const c02Empty = await api('/api/services?q=NonExistentQuantumRocketBuilding', { token });
  assert.equal(c02Empty.status, 200);
  assert.equal((c02Empty.data.services as unknown[]).length, 0);
});

test('C03 & C04: Direct messaging valid send and blank message rejection', async () => {
  const token = await loginAs('client01@sjsu.edu');

  // C03: Valid client-to-freelancer message
  const c03 = await api('/api/conversations/conv-proj-1/messages', {
    method: 'POST',
    token,
    body: { body: 'Looks great! Checking the poster alignment now.' },
  });
  assert.equal(c03.status, 201);

  // C04: Blank message rejection
  const c04 = await api('/api/conversations/conv-proj-1/messages', {
    method: 'POST',
    token,
    body: { body: '    ' },
  });
  assert.equal(c04.status, 400);
});

test('C17 & C18: Viewing submitted work (authorized vs unauthorized client)', async () => {
  const client01Token = await loginAs('client01@sjsu.edu');

  // C17: client01 owns proj-submitted-1
  const c17 = await api('/api/projects/proj-submitted-1/submitted-work', { token: client01Token });
  assert.equal(c17.status, 200);
  assert.ok((c17.data.submissions as unknown[]).length >= 1);

  // C18: client01 tries to view client02 private project submitted work
  const c18 = await api('/api/projects/proj-client02-private/submitted-work', { token: client01Token });
  assert.equal(c18.status, 403);
});

test('C05, C06, C07, C08, C09, C10: Revision, Resubmission, Confirmation, and Review workflows', async () => {
  const client01Token = await loginAs('client01@sjsu.edu');
  const freelancer01Token = await loginAs('freelancer01@sjsu.edu');

  // C06: Attempt to confirm a project without submitted work
  const c06 = await api('/api/projects/proj-inprogress-1/confirm', {
    method: 'POST',
    token: client01Token,
  });
  assert.equal(c06.status, 400);

  // C10 (before completion): Attempt to review incomplete project
  const c10Incomplete = await api('/api/reviews', {
    method: 'POST',
    token: client01Token,
    body: {
      revieweeId: 'user-freelancer01',
      interactionType: 'PROJECT',
      relatedEntityId: 'proj-submitted-1',
      rating: 5,
      comment: 'Premature review',
    },
  });
  assert.equal(c10Incomplete.status, 400);

  // C08: Blank or whitespace-only revision request rejected
  const c08 = await api('/api/projects/proj-submitted-1/request-revision', {
    method: 'POST',
    token: client01Token,
    body: { details: '   \n  ' },
  });
  assert.equal(c08.status, 400);

  // C07: Valid revision request
  const c07 = await api('/api/projects/proj-submitted-1/request-revision', {
    method: 'POST',
    token: client01Token,
    body: {
      details: 'Replace the blue logo with the SJSU gold logo and upload the final PNG and SVG files.',
    },
  });
  assert.equal(c07.status, 201);
  assert.equal(c07.data.status, 'REVISION_REQUESTED');

  // Freelancer resubmits updated version -> RESUBMITTED
  const resub = await api('/api/projects/proj-submitted-1/resubmit', {
    method: 'POST',
    token: freelancer01Token,
    body: {
      message: 'Updated poster with SJSU gold logo and exported PNG.',
      files: [
        {
          fileName: 'spring-speaker-poster-v2.png',
          mimeType: 'image/png',
          fileSize: 125000,
          simulateOnly: true,
        },
      ],
    },
  });
  assert.equal(resub.status, 201);
  assert.equal(resub.data.status, 'RESUBMITTED');

  // C05: Client confirms completed work
  const c05 = await api('/api/projects/proj-submitted-1/confirm', {
    method: 'POST',
    token: client01Token,
  });
  assert.equal(c05.status, 200);
  assert.equal(c05.data.status, 'COMPLETED');

  // C10 (invalid rating): 6 stars rejected
  const c10Rating = await api('/api/reviews', {
    method: 'POST',
    token: client01Token,
    body: {
      revieweeId: 'user-freelancer01',
      interactionType: 'PROJECT',
      relatedEntityId: 'proj-submitted-1',
      rating: 6,
      comment: 'Six stars',
    },
  });
  assert.equal(c10Rating.status, 400);

  // C09: Valid rating and review after completion
  const c09 = await api('/api/reviews', {
    method: 'POST',
    token: client01Token,
    body: {
      revieweeId: 'user-freelancer01',
      interactionType: 'PROJECT',
      relatedEntityId: 'proj-submitted-1',
      rating: 5,
      comment: 'Fast turnaround on the gold logo revision and clean files!',
    },
  });
  assert.equal(c09.status, 201);
});

test('C11 & C12: Project request creation (valid vs blank title, negative budget, past deadline)', async () => {
  const token = await loginAs('client01@sjsu.edu');

  // C11: Valid project request
  const c11 = await api('/api/projects', {
    method: 'POST',
    token,
    body: {
      title: 'Spring Career Fair Flyer',
      description: 'Need a crisp printable flyer for the Business Career Fair.',
      categoryId: 'cat-design',
      budget: 65,
      isPaid: true,
      deadline: '2027-02-20',
    },
  });
  assert.equal(c11.status, 201);

  // C12: Blank title, negative budget, past deadline
  const blankTitle = await api('/api/projects', {
    method: 'POST',
    token,
    body: {
      title: '   ',
      description: 'Desc',
      categoryId: 'cat-design',
      budget: 65,
      isPaid: true,
      deadline: '2027-02-20',
    },
  });
  assert.equal(blankTitle.status, 400);

  const negBudget = await api('/api/projects', {
    method: 'POST',
    token,
    body: {
      title: 'Valid Title',
      description: 'Desc',
      categoryId: 'cat-design',
      budget: -10,
      isPaid: true,
      deadline: '2027-02-20',
    },
  });
  assert.equal(negBudget.status, 400);

  const pastDeadline = await api('/api/projects', {
    method: 'POST',
    token,
    body: {
      title: 'Valid Title',
      description: 'Desc',
      categoryId: 'cat-design',
      budget: 50,
      isPaid: true,
      deadline: '2020-01-15',
    },
  });
  assert.equal(pastDeadline.status, 400);
});

test('C13, C14, C15, C16: Reports, Support Tickets, and Admin Moderation', async () => {
  const clientToken = await loginAs('client01@sjsu.edu');
  const adminToken = await loginAs('admin@sjsu.edu');

  // C13: Valid report of a service listing
  const c13 = await api('/api/reports', {
    method: 'POST',
    token: clientToken,
    body: {
      contentType: 'SERVICE_LISTING',
      contentId: 'srv-3d-print',
      reason: 'Unclear pickup hours',
      explanation: 'Please confirm Engineering room pickup availability.',
    },
  });
  assert.equal(c13.status, 201);

  // C14: Incomplete report with blank reason and explanation
  const c14 = await api('/api/reports', {
    method: 'POST',
    token: clientToken,
    body: {
      contentType: 'PROFILE',
      contentId: 'prof-user-freelancer01',
      reason: ' ',
      explanation: '',
    },
  });
  assert.equal(c14.status, 400);

  // C15: Valid customer support request
  const c15 = await api('/api/support-tickets', {
    method: 'POST',
    token: clientToken,
    body: {
      subject: 'Need help adjusting project deadline',
      message: 'My club event moved by one week; how do we update the timeline?',
    },
  });
  assert.equal(c15.status, 201);

  // C16: Blank customer support request
  const c16 = await api('/api/support-tickets', {
    method: 'POST',
    token: clientToken,
    body: {
      subject: '   ',
      message: '   ',
    },
  });
  assert.equal(c16.status, 400);

  // Admin moderates reported listing (HIDE) and logs action
  const mod = await api('/api/admin/moderate', {
    method: 'POST',
    token: adminToken,
    body: {
      contentType: 'SERVICE_LISTING',
      contentId: 'srv-3d-print',
      action: 'HIDE',
    },
  });
  assert.equal(mod.status, 200);

  const searchAfterHide = await api('/api/services?q=Prototype', { token: clientToken });
  assert.equal((searchAfterHide.data.services as unknown[]).length, 0);
});

test('Skill Exchange & Collaboration end-to-end workflows', async () => {
  const client02Token = await loginAs('client02@sjsu.edu');
  const freelancer01Token = await loginAs('freelancer01@sjsu.edu');

  // Propose on sx-1, accept, and complete by both parties
  const prop = await api('/api/skill-exchanges/sx-1/propose', {
    method: 'POST',
    token: client02Token,
    body: { message: 'I can tutor CS 146 graphs and DP on Tuesdays at MLK Library.' },
  });
  assert.equal(prop.status, 201);

  const acc = await api('/api/skill-exchanges/sx-1/accept', {
    method: 'POST',
    token: freelancer01Token,
    body: { proposalId: prop.data.proposalId },
  });
  assert.equal(acc.status, 200);

  await api('/api/skill-exchanges/sx-1/complete', { method: 'POST', token: freelancer01Token });
  const done = await api('/api/skill-exchanges/sx-1/complete', { method: 'POST', token: client02Token });
  assert.equal(done.data.status, 'COMPLETED');

  // Collaboration group message by accepted member
  const msg = await api('/api/collaborations/collab-1/messages', {
    method: 'POST',
    token: client02Token,
    body: { body: 'Sprint sync at Engineering 285 tomorrow at 4 PM!' },
  });
  assert.equal(msg.status, 201);
});
