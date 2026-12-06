import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDeadlineInFuture,
  isExactSjsuEmail,
  normalizeEmail,
  projectRequestSchema,
  revisionRequestSchema,
  serviceSearchSchema,
  validateUploadMetadata,
} from '../src/shared/validation';
import {
  canConfirmProject,
  canRequestRevision,
  canResubmitWork,
  canReviewInteraction,
  canViewSubmittedWork,
} from '../src/shared/workflows';
import { SimulatedPaymentAdapter } from '../src/server/adapters/paymentAdapter';
import { SimulatedSjsuVerificationAdapter } from '../src/server/adapters/verificationAdapter';

test('SJSU email validation enforces exact @sjsu.edu domain', () => {
  assert.equal(normalizeEmail('  Maya.Lin@SJSU.EDU '), 'maya.lin@sjsu.edu');
  assert.equal(isExactSjsuEmail('client01@sjsu.edu'), true);
  assert.equal(isExactSjsuEmail('  STUDENT@SJSU.EDU  '), true);
  assert.equal(isExactSjsuEmail('user@cs.sjsu.edu'), false);
  assert.equal(isExactSjsuEmail('user@gmail.com'), false);
  assert.equal(isExactSjsuEmail('not-an-email'), false);
});

test('Service search validation rejects invalid ranges, ratings, and excessive query length', () => {
  assert.equal(serviceSearchSchema.safeParse({ q: '', minPrice: 0, maxPrice: 200 }).success, true);
  assert.equal(serviceSearchSchema.safeParse({ minPrice: -10 }).success, false);
  assert.equal(serviceSearchSchema.safeParse({ minPrice: 200, maxPrice: 50 }).success, false);
  assert.equal(serviceSearchSchema.safeParse({ minRating: 6 }).success, false);
  assert.equal(serviceSearchSchema.safeParse({ minRating: 0 }).success, false);
  assert.equal(serviceSearchSchema.safeParse({ q: 'a'.repeat(201) }).success, false);
});

test('Project request validation rejects blank title, negative budget, and past deadline', () => {
  const valid = projectRequestSchema.safeParse({
    title: 'Need a Logo for a Student Club',
    description: 'Create a clean Spartan-themed logo for our organization.',
    categoryId: 'cat-design',
    budget: 75,
    isPaid: true,
    deadline: '2027-02-01',
  });
  assert.equal(valid.success, true);

  assert.equal(
    projectRequestSchema.safeParse({
      title: '   ',
      description: 'Valid description',
      categoryId: 'cat-design',
      budget: 50,
      isPaid: true,
      deadline: '2027-02-01',
    }).success,
    false,
  );
  assert.equal(
    projectRequestSchema.safeParse({
      title: 'Valid Title',
      description: 'Valid description',
      categoryId: 'cat-design',
      budget: -20,
      isPaid: true,
      deadline: '2027-02-01',
    }).success,
    false,
  );
  assert.equal(isDeadlineInFuture('2020-01-01', new Date('2026-12-05T12:00:00Z')), false);
});

test('Revision instructions reject blank or whitespace-only strings', () => {
  assert.equal(revisionRequestSchema.safeParse({ details: '   \n\t  ' }).success, false);
  assert.equal(
    revisionRequestSchema.safeParse({
      details: 'Replace the blue logo with the SJSU gold logo and upload final PNG and SVG files.',
    }).success,
    true,
  );
});

test('Upload validation checks extension, MIME type, path traversal, and 1 GB limit', () => {
  const ok = validateUploadMetadata({
    fileName: '../../poster_final.pdf',
    mimeType: 'application/pdf',
    fileSize: 5_000_000,
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.sanitizedName, 'poster_final.pdf');
  }

  const badExt = validateUploadMetadata({
    fileName: 'malware.exe',
    mimeType: 'application/octet-stream',
    fileSize: 1000,
  });
  assert.equal(badExt.ok, false);

  const tooBig = validateUploadMetadata({
    fileName: 'huge.mp4',
    mimeType: 'video/mp4',
    fileSize: 1024 * 1024 * 1024 + 1,
  });
  assert.equal(tooBig.ok, false);
});

test('Project confirmation, revision, resubmission, view, and review permissions enforce ownership and status', () => {
  const clientActor = { id: 'c1', role: 'STUDENT' as const, emailVerifiedAt: '2026-01-01', isActive: true };
  const otherClient = { id: 'c2', role: 'STUDENT' as const, emailVerifiedAt: '2026-01-01', isActive: true };
  const freelancer = { id: 'f1', role: 'STUDENT' as const, emailVerifiedAt: '2026-01-01', isActive: true };

  const submittedProj = { id: 'p1', clientId: 'c1', freelancerId: 'f1', status: 'SUBMITTED' as const, submissionCount: 1 };
  const noSubProj = { id: 'p2', clientId: 'c1', freelancerId: 'f1', status: 'IN_PROGRESS' as const, submissionCount: 0 };
  const revProj = { id: 'p3', clientId: 'c1', freelancerId: 'f1', status: 'REVISION_REQUESTED' as const, submissionCount: 1 };

  assert.equal(canConfirmProject(clientActor, submittedProj).allowed, true);
  assert.equal(canConfirmProject(clientActor, noSubProj).allowed, false);
  assert.equal(canConfirmProject(freelancer, submittedProj).allowed, false);

  assert.equal(canRequestRevision(clientActor, submittedProj).allowed, true);
  assert.equal(canRequestRevision(otherClient, submittedProj).allowed, false);

  assert.equal(canResubmitWork(freelancer, revProj).allowed, true);
  assert.equal(canResubmitWork(freelancer, submittedProj).allowed, false);

  assert.equal(canViewSubmittedWork(clientActor, submittedProj).allowed, true);
  assert.equal(canViewSubmittedWork(otherClient, submittedProj).allowed, false);

  assert.equal(
    canReviewInteraction({
      reviewerId: 'c1',
      revieweeId: 'c1',
      isCompleted: true,
      isParticipant: true,
      alreadyReviewed: false,
    }).allowed,
    false,
  );
  assert.equal(
    canReviewInteraction({
      reviewerId: 'c1',
      revieweeId: 'f1',
      isCompleted: false,
      isParticipant: true,
      alreadyReviewed: false,
    }).allowed,
    false,
  );
  assert.equal(
    canReviewInteraction({
      reviewerId: 'c1',
      revieweeId: 'f1',
      isCompleted: true,
      isParticipant: true,
      alreadyReviewed: false,
    }).allowed,
    true,
  );
});

test('Simulated verification and payment adapters behave deterministically', async () => {
  const verifier = new SimulatedSjsuVerificationAdapter('SPARTAN2026');
  const code = verifier.generateCode('student@sjsu.edu');
  assert.equal(code, 'SPARTAN2026');
  assert.equal(verifier.verifyCode(code, 'spartan2026'), true);
  assert.equal(verifier.verifyCode(code, 'WRONG'), false);

  const pay = new SimulatedPaymentAdapter();
  const ok = await pay.processPayment({
    amount: 150,
    method: 'SIMULATED_CREDIT_CARD',
    cardNumber: '4242 4242 4242 4242',
    expiration: '12/30',
    cvv: '123',
  });
  assert.equal(ok.status, 'PAID');

  const declined = await pay.processPayment({
    amount: 50,
    method: 'SIMULATED_CREDIT_CARD',
    cardNumber: '4242 4242 4242 0002',
    expiration: '12/30',
    cvv: '123',
  });
  assert.equal(declined.status, 'FAILED');
});
