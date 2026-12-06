import type {
  AccountRole,
  CollaborationStatus,
  ProjectStatus,
  SkillExchangeStatus,
} from './types';

export interface AuthActor {
  id: string;
  role: AccountRole;
  emailVerifiedAt: string | null;
  isActive: boolean;
}

export interface ProjectAuthContext {
  id: string;
  clientId: string;
  freelancerId: string;
  status: ProjectStatus;
  submissionCount: number;
}

export type PermissionCheckResult =
  | { allowed: true }
  | { allowed: false; code: number; reason: string };

export function assertVerifiedActor(actor: AuthActor | null): PermissionCheckResult {
  if (!actor) {
    return { allowed: false, code: 401, reason: 'Authentication required' };
  }
  if (!actor.isActive) {
    return { allowed: false, code: 403, reason: 'Account is deactivated' };
  }
  if (!actor.emailVerifiedAt) {
    return {
      allowed: false,
      code: 403,
      reason: 'Please verify your @sjsu.edu email before accessing Spartan Central',
    };
  }
  return { allowed: true };
}

export function canViewSubmittedWork(
  actor: AuthActor | null,
  project: ProjectAuthContext,
): PermissionCheckResult {
  const base = assertVerifiedActor(actor);
  if (!base.allowed) return base;
  if (actor!.role === 'ADMIN') return { allowed: true };
  if (actor!.id !== project.clientId && actor!.id !== project.freelancerId) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only the project client or assigned freelancer can view submitted work',
    };
  }
  return { allowed: true };
}

export function canSubmitInitialWork(
  actor: AuthActor | null,
  project: ProjectAuthContext,
): PermissionCheckResult {
  const base = assertVerifiedActor(actor);
  if (!base.allowed) return base;
  if (actor!.id !== project.freelancerId) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only the assigned freelancer can submit project work',
    };
  }
  if (project.status !== 'MATCHED' && project.status !== 'IN_PROGRESS') {
    return {
      allowed: false,
      code: 400,
      reason: `Cannot submit initial work when project status is ${project.status}`,
    };
  }
  return { allowed: true };
}

export function canConfirmProject(
  actor: AuthActor | null,
  project: ProjectAuthContext,
): PermissionCheckResult {
  const base = assertVerifiedActor(actor);
  if (!base.allowed) return base;
  if (actor!.id !== project.clientId) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only the client who owns the project can confirm completed work',
    };
  }
  if (project.status === 'COMPLETED') {
    return {
      allowed: false,
      code: 409,
      reason: 'This project has already been confirmed as completed',
    };
  }
  if (project.submissionCount <= 0) {
    return {
      allowed: false,
      code: 400,
      reason: 'Cannot confirm completion before work has been submitted',
    };
  }
  if (project.status !== 'SUBMITTED' && project.status !== 'RESUBMITTED') {
    return {
      allowed: false,
      code: 400,
      reason: `Project must be SUBMITTED or RESUBMITTED to confirm (current: ${project.status})`,
    };
  }
  return { allowed: true };
}

export function canRequestRevision(
  actor: AuthActor | null,
  project: ProjectAuthContext,
): PermissionCheckResult {
  const base = assertVerifiedActor(actor);
  if (!base.allowed) return base;
  if (actor!.id !== project.clientId) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only the project client can request revisions',
    };
  }
  if (project.submissionCount <= 0) {
    return {
      allowed: false,
      code: 400,
      reason: 'Cannot request a revision before any work has been submitted',
    };
  }
  if (project.status !== 'SUBMITTED' && project.status !== 'RESUBMITTED') {
    return {
      allowed: false,
      code: 400,
      reason: `Revisions can only be requested when status is SUBMITTED or RESUBMITTED (current: ${project.status})`,
    };
  }
  return { allowed: true };
}

export function canResubmitWork(
  actor: AuthActor | null,
  project: ProjectAuthContext,
): PermissionCheckResult {
  const base = assertVerifiedActor(actor);
  if (!base.allowed) return base;
  if (actor!.id !== project.freelancerId) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only the assigned freelancer can resubmit revised work',
    };
  }
  if (project.status !== 'REVISION_REQUESTED') {
    return {
      allowed: false,
      code: 400,
      reason: `Resubmission is only allowed when status is REVISION_REQUESTED (current: ${project.status})`,
    };
  }
  return { allowed: true };
}

const VALID_PROJECT_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  DRAFT: ['OPEN', 'CANCELLED'],
  OPEN: ['MATCHED', 'CANCELLED'],
  MATCHED: ['IN_PROGRESS', 'SUBMITTED', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'CANCELLED', 'DISPUTED'],
  SUBMITTED: ['REVISION_REQUESTED', 'COMPLETED', 'DISPUTED'],
  REVISION_REQUESTED: ['RESUBMITTED', 'CANCELLED', 'DISPUTED'],
  RESUBMITTED: ['REVISION_REQUESTED', 'COMPLETED', 'DISPUTED'],
  COMPLETED: [],
  CANCELLED: [],
  DISPUTED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
};

export function isValidProjectTransition(from: ProjectStatus, to: ProjectStatus): boolean {
  return VALID_PROJECT_TRANSITIONS[from]?.includes(to) ?? false;
}

const VALID_SKILL_EXCHANGE_TRANSITIONS: Record<SkillExchangeStatus, SkillExchangeStatus[]> = {
  OPEN: ['PROPOSAL_SENT', 'MATCHED', 'CANCELLED'],
  PROPOSAL_SENT: ['MATCHED', 'OPEN', 'CANCELLED'],
  MATCHED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function isValidSkillExchangeTransition(
  from: SkillExchangeStatus,
  to: SkillExchangeStatus,
): boolean {
  return VALID_SKILL_EXCHANGE_TRANSITIONS[from]?.includes(to) ?? false;
}

const VALID_COLLABORATION_TRANSITIONS: Record<CollaborationStatus, CollaborationStatus[]> = {
  IDEA: ['RECRUITING', 'ACTIVE', 'CANCELLED'],
  RECRUITING: ['ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ACTIVE: ['ON_HOLD', 'COMPLETED', 'CANCELLED'],
  ON_HOLD: ['ACTIVE', 'RECRUITING', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function isValidCollaborationTransition(
  from: CollaborationStatus,
  to: CollaborationStatus,
): boolean {
  return VALID_COLLABORATION_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canReviewInteraction(params: {
  reviewerId: string;
  revieweeId: string;
  isCompleted: boolean;
  isParticipant: boolean;
  alreadyReviewed: boolean;
}): PermissionCheckResult {
  if (params.reviewerId === params.revieweeId) {
    return { allowed: false, code: 400, reason: 'Users cannot review themselves' };
  }
  if (!params.isParticipant) {
    return {
      allowed: false,
      code: 403,
      reason: 'Only participants in the interaction may leave a review',
    };
  }
  if (!params.isCompleted) {
    return {
      allowed: false,
      code: 400,
      reason: 'Reviews can only be submitted after the interaction is completed',
    };
  }
  if (params.alreadyReviewed) {
    return {
      allowed: false,
      code: 409,
      reason: 'You have already submitted a review for this interaction',
    };
  }
  return { allowed: true };
}
