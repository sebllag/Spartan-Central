export type AccountRole = 'STUDENT' | 'ADMIN';
export type ModerationStatus = 'VISIBLE' | 'HIDDEN' | 'ARCHIVED' | 'DELETED';
export type PricingType = 'FIXED' | 'HOURLY';
export type ListingStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED' | 'REMOVED';
export type ProjectStatus =
  | 'DRAFT'
  | 'OPEN'
  | 'MATCHED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'REVISION_REQUESTED'
  | 'RESUBMITTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED';

export type ConversationType =
  | 'DIRECT'
  | 'PROJECT'
  | 'SKILL_EXCHANGE'
  | 'COLLABORATION_GROUP';

export type SkillExchangeStatus =
  | 'OPEN'
  | 'PROPOSAL_SENT'
  | 'MATCHED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type CollaborationStatus =
  | 'IDEA'
  | 'RECRUITING'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED';

export type InteractionType =
  | 'PAID_SERVICE'
  | 'FREE_SERVICE'
  | 'PROJECT'
  | 'SKILL_EXCHANGE'
  | 'COLLABORATION';

export type ReportStatus = 'PENDING' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type PaymentStatus = 'UNPAID' | 'PAYMENT_PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface PublicUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: AccountRole;
  emailVerifiedAt: string | null;
  profilePhotoUrl: string | null;
  major: string;
  classStanding: string;
  isActive: boolean;
  username: string;
  bio: string;
  skills: string[];
  availability: string;
  locationPreference: string;
  averageRating: number | null;
  reviewCount: number;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface ServiceListingDTO {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerUsername: string;
  ownerMajor: string;
  ownerClassStanding: string;
  ownerRating: number | null;
  ownerReviewCount: number;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  price: number;
  pricingType: PricingType;
  isFree: boolean;
  estimatedDuration: string;
  deliverables: string;
  availability: string;
  skills: string[];
  imageUrl: string | null;
  status: ListingStatus;
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
}

export const CLASS_STANDINGS = [
  'Freshman',
  'Sophomore',
  'Junior',
  'Senior',
  'Graduate',
] as const;

export const ALLOWED_UPLOAD_EXTENSIONS = [
  '.doc',
  '.docx',
  '.pdf',
  '.txt',
  '.rtf',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.mp4',
  '.mov',
  '.avi',
  '.webm',
] as const;

export const ALLOWED_MIME_TYPES = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/pdf',
  'text/plain',
  'application/rtf',
  'text/rtf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
] as const;

export const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024; // 1 GB
