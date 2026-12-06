import { z } from 'zod';
import {
  ALLOWED_MIME_TYPES,
  ALLOWED_UPLOAD_EXTENSIONS,
  CLASS_STANDINGS,
  MAX_UPLOAD_BYTES,
} from './types';

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isExactSjsuEmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  if (!normalized || normalized.includes(' ')) return false;
  const parts = normalized.split('@');
  if (parts.length !== 2) return false;
  const [localPart, domain] = parts;
  if (!localPart || localPart.length > 64) return false;
  if (!/^[a-z0-9._+-]+$/.test(localPart)) return false;
  return domain === 'sjsu.edu';
}

export const sjsuEmailSchema = z
  .string()
  .transform((val) => normalizeEmail(val))
  .refine((val) => isExactSjsuEmail(val), {
    message: 'Only email addresses ending exactly in @sjsu.edu are allowed.',
  });

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(60),
    lastName: z.string().trim().min(1, 'Last name is required').max(60),
    email: sjsuEmailSchema,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .refine((p) => /[A-Za-z]/.test(p) && /[0-9]/.test(p), {
        message: 'Password must contain both letters and numbers',
      }),
    passwordConfirm: z.string(),
    major: z.string().trim().min(2, 'Major is required').max(100),
    classStanding: z.enum(CLASS_STANDINGS, {
      error: 'Please select a valid class standing',
    }),
    username: z
      .string()
      .trim()
      .max(32)
      .regex(/^[a-zA-Z0-9_-]*$/, 'Username may only contain letters, numbers, hyphens, and underscores')
      .optional()
      .default(''),
  })
  .refine((data) => data.password === data.passwordConfirm, {
    message: 'Password confirmation does not match',
    path: ['passwordConfirm'],
  });

export const loginSchema = z.object({
  email: sjsuEmailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const serviceSearchSchema = z
  .object({
    q: z
      .string()
      .max(200, 'Search query must be 200 characters or fewer')
      .optional()
      .default(''),
    categoryId: z.string().optional().default(''),
    minPrice: z
      .number()
      .min(0, 'Minimum price cannot be negative')
      .optional(),
    maxPrice: z
      .number()
      .min(0, 'Maximum price cannot be negative')
      .optional(),
    minRating: z
      .number()
      .min(1, 'Minimum rating must be between 1 and 5')
      .max(5, 'Minimum rating must be between 1 and 5')
      .optional(),
    paidFilter: z.enum(['ALL', 'PAID', 'FREE']).optional().default('ALL'),
    classStanding: z.string().optional().default(''),
    major: z.string().max(100).optional().default(''),
    availability: z.string().max(100).optional().default(''),
  })
  .refine(
    (d) =>
      d.minPrice === undefined ||
      d.maxPrice === undefined ||
      d.minPrice <= d.maxPrice,
    {
      message: 'Minimum price cannot be greater than maximum price',
      path: ['minPrice'],
    },
  );

export const serviceListingSchema = z
  .object({
    title: z.string().trim().min(3, 'Service title must be at least 3 characters').max(120),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(4000),
    categoryId: z.string().trim().min(1, 'Category is required'),
    isFree: z.boolean().default(false),
    price: z.number().min(0, 'Price cannot be negative').max(100000),
    pricingType: z.enum(['FIXED', 'HOURLY']).default('FIXED'),
    estimatedDuration: z.string().trim().min(1, 'Estimated completion time is required').max(100),
    deliverables: z.string().trim().min(3, 'Deliverables are required').max(1000),
    availability: z.string().trim().min(1, 'Availability is required').max(120),
    skills: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    imageUrl: z.string().max(500).optional().nullable(),
    status: z.enum(['DRAFT', 'ACTIVE', 'PAUSED', 'ARCHIVED', 'REMOVED']).default('ACTIVE'),
  })
  .refine((d) => (d.isFree ? d.price === 0 : d.price >= 0), {
    message: 'Free services must have a price of $0',
    path: ['price'],
  });

export function isDeadlineInFuture(deadlineStr: string, now = new Date()): boolean {
  const parsed = new Date(deadlineStr);
  if (Number.isNaN(parsed.getTime())) return false;
  // Compare date at end-of-day UTC or start of today local date
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return parsed.getTime() >= todayStart.getTime();
}

export const projectRequestSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Project title cannot be blank')
      .max(140, 'Project title must be 140 characters or fewer'),
    description: z
      .string()
      .trim()
      .min(1, 'Project description cannot be blank')
      .max(5000, 'Project description is too long'),
    categoryId: z.string().trim().min(1, 'Category is required'),
    skillsNeeded: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
    budget: z
      .number({ error: 'Budget must be a valid number' })
      .min(0, 'Budget cannot be negative')
      .max(100000, 'Budget exceeds maximum allowed'),
    isPaid: z.boolean().default(true),
    deadline: z
      .string()
      .trim()
      .min(1, 'Deadline is required')
      .refine((d) => !Number.isNaN(new Date(d).getTime()), 'Deadline must be a valid date')
      .refine((d) => isDeadlineInFuture(d), 'Deadline cannot be in the past'),
    availabilityRequirements: z.string().trim().max(120).default('Flexible'),
    collaboratorsNeeded: z.number().int().min(1).max(20).default(1),
    visibility: z.enum(['SJSU_ONLY', 'PUBLIC_TO_VERIFIED']).default('SJSU_ONLY'),
    attachmentUrl: z.string().max(500).optional().nullable(),
  })
  .refine((d) => (!d.isPaid ? d.budget === 0 : true), {
    message: 'Unpaid requests must have a $0 budget',
    path: ['budget'],
  });

export const projectApplicationSchema = z.object({
  proposalMessage: z.string().trim().min(10, 'Proposal message must be at least 10 characters').max(2000),
  proposedPrice: z.number().min(0, 'Proposed price cannot be negative').max(100000),
  estimatedTimeline: z.string().trim().min(1, 'Estimated timeline is required').max(120),
  relevantSkills: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  portfolioItemId: z.string().optional().nullable(),
  attachmentUrl: z.string().max(500).optional().nullable(),
});

export const revisionRequestSchema = z.object({
  details: z
    .string()
    .trim()
    .min(1, 'Revision instructions cannot be blank or whitespace-only')
    .max(3000, 'Revision instructions are too long'),
  attachmentUrl: z.string().max(500).optional().nullable(),
});

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message cannot exceed 4000 characters'),
  attachmentUrl: z.string().max(500).optional().nullable(),
  attachmentName: z.string().max(200).optional().nullable(),
});

export const reviewSchema = z.object({
  revieweeId: z.string().trim().min(1, 'Reviewee is required'),
  interactionType: z.enum([
    'PAID_SERVICE',
    'FREE_SERVICE',
    'PROJECT',
    'SKILL_EXCHANGE',
    'COLLABORATION',
  ]),
  relatedEntityId: z.string().trim().min(1, 'Related interaction is required'),
  rating: z
    .number({ error: 'Rating must be a whole number from 1 to 5' })
    .int('Rating must be a whole number from 1 to 5')
    .min(1, 'Rating must be between 1 and 5')
    .max(5, 'Rating must be between 1 and 5'),
  comment: z
    .string()
    .trim()
    .min(3, 'Written review comment is required')
    .max(2000, 'Review comment is too long'),
});

export const reportSchema = z.object({
  contentType: z.enum([
    'PROFILE',
    'SERVICE_LISTING',
    'PROJECT_REQUEST',
    'MESSAGE',
    'REVIEW',
    'FILE',
    'SKILL_EXCHANGE',
    'COLLABORATION',
  ]),
  contentId: z.string().trim().min(1, 'Content ID is required'),
  reason: z.string().trim().min(1, 'Report reason cannot be blank').max(120),
  explanation: z
    .string()
    .trim()
    .min(1, 'Report explanation cannot be blank')
    .max(2000),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(1, 'Subject cannot be blank').max(160),
  message: z.string().trim().min(1, 'Support message cannot be blank').max(4000),
  projectId: z.string().trim().optional().nullable(),
  attachmentUrl: z.string().max(500).optional().nullable(),
});

export const skillExchangeSchema = z.object({
  skillOffered: z.string().trim().min(2, 'Skill offered is required').max(120),
  skillWanted: z.string().trim().min(2, 'Skill wanted is required').max(120),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(3000),
  availability: z.string().trim().min(1, 'Availability is required').max(120),
  meetingMethod: z.string().trim().min(1).max(120).default('On-campus or Video Call'),
  locationPref: z.string().trim().min(1).max(120).default('MLK Library'),
  deadline: z
    .string()
    .optional()
    .nullable()
    .refine((d) => !d || isDeadlineInFuture(d), 'Deadline cannot be in the past'),
});

export const collaborationSchema = z.object({
  title: z.string().trim().min(3, 'Collaboration title is required').max(140),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  goals: z.string().trim().min(5, 'Goals are required').max(2000),
  skillsNeeded: z.array(z.string().trim().min(1).max(40)).min(1, 'Specify at least one needed skill').max(15),
  collaboratorsNeeded: z.number().int().min(1).max(25).default(3),
  deadline: z
    .string()
    .optional()
    .nullable()
    .refine((d) => !d || isDeadlineInFuture(d), 'Deadline cannot be in the past'),
});

export interface FileValidationInput {
  fileName: string;
  mimeType: string;
  fileSize: number;
  maxBytes?: number;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[/\\]/g, '').replace(/\.\./g, '').trim();
  return base.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function validateUploadMetadata(
  input: FileValidationInput,
): { ok: true; sanitizedName: string } | { ok: false; error: string } {
  const sanitized = sanitizeFileName(input.fileName);
  if (!sanitized || sanitized.length > 180) {
    return { ok: false, error: 'Invalid file name' };
  }
  const lower = sanitized.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext as (typeof ALLOWED_UPLOAD_EXTENSIONS)[number])) {
    return {
      ok: false,
      error: `Unsupported file extension "${ext || 'none'}". Allowed: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ')}`,
    };
  }
  if (!ALLOWED_MIME_TYPES.includes(input.mimeType as (typeof ALLOWED_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: `Unsupported MIME type "${input.mimeType}"`,
    };
  }
  const limit = input.maxBytes ?? MAX_UPLOAD_BYTES;
  if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) {
    return { ok: false, error: 'File cannot be empty' };
  }
  if (input.fileSize > limit) {
    return { ok: false, error: 'File exceeds the 1 GB maximum file size limit' };
  }
  return { ok: true, sanitizedName: sanitized };
}

export function isSafeHttpOrRelativeUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
