-- Initial PostgreSQL schema migration for Spartan Central
-- Generated to match prisma/schema.prisma for production PostgreSQL deployment.

CREATE TABLE "User" (
  "id" TEXT PRIMARY KEY,
  "firstName" TEXT NOT NULL,
  "lastName" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'STUDENT',
  "emailVerifiedAt" TIMESTAMP,
  "profilePhotoUrl" TEXT,
  "major" TEXT NOT NULL,
  "classStanding" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Profile" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES "User"("id") ON DELETE CASCADE,
  "username" TEXT NOT NULL UNIQUE,
  "bio" TEXT NOT NULL DEFAULT '',
  "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "availability" TEXT NOT NULL DEFAULT 'Flexible',
  "locationPreference" TEXT NOT NULL DEFAULT 'On-campus or Remote',
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Category" (
  "id" TEXT PRIMARY KEY,
  "name" TEXT NOT NULL UNIQUE,
  "slug" TEXT NOT NULL UNIQUE,
  "description" TEXT NOT NULL DEFAULT '',
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ServiceListing" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL REFERENCES "Category"("id"),
  "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "pricingType" TEXT NOT NULL DEFAULT 'FIXED',
  "isFree" BOOLEAN NOT NULL DEFAULT FALSE,
  "estimatedDuration" TEXT NOT NULL,
  "deliverables" TEXT NOT NULL,
  "availability" TEXT NOT NULL DEFAULT 'Flexible',
  "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "imageUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "PortfolioItem" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "fileUrl" TEXT,
  "externalUrl" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ProjectRequest" (
  "id" TEXT PRIMARY KEY,
  "clientId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL REFERENCES "Category"("id"),
  "skillsNeeded" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "budget" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "isPaid" BOOLEAN NOT NULL DEFAULT TRUE,
  "deadline" TIMESTAMP NOT NULL,
  "availabilityRequirements" TEXT NOT NULL DEFAULT 'Flexible',
  "collaboratorsNeeded" INTEGER NOT NULL DEFAULT 1,
  "visibility" TEXT NOT NULL DEFAULT 'SJSU_ONLY',
  "attachmentUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ProjectApplication" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL REFERENCES "ProjectRequest"("id") ON DELETE CASCADE,
  "freelancerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "proposalMessage" TEXT NOT NULL,
  "proposedPrice" DOUBLE PRECISION NOT NULL,
  "estimatedTimeline" TEXT NOT NULL,
  "relevantSkills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "portfolioItemId" TEXT,
  "attachmentUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Project" (
  "id" TEXT PRIMARY KEY,
  "requestId" TEXT NOT NULL UNIQUE REFERENCES "ProjectRequest"("id") ON DELETE CASCADE,
  "clientId" TEXT NOT NULL REFERENCES "User"("id"),
  "freelancerId" TEXT NOT NULL REFERENCES "User"("id"),
  "status" TEXT NOT NULL DEFAULT 'MATCHED',
  "startedAt" TIMESTAMP,
  "completedAt" TIMESTAMP,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ProjectSubmission" (
  "id" TEXT PRIMARY KEY,
  "projectId" TEXT NOT NULL REFERENCES "Project"("id") ON DELETE CASCADE,
  "submittedBy" TEXT NOT NULL REFERENCES "User"("id"),
  "message" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ProjectFile" (
  "id" TEXT PRIMARY KEY,
  "submissionId" TEXT NOT NULL REFERENCES "ProjectSubmission"("id") ON DELETE CASCADE,
  "fileName" TEXT NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "RevisionRequest" (
  "id" TEXT PRIMARY KEY,
  "projectId" TEXT NOT NULL REFERENCES "Project"("id") ON DELETE CASCADE,
  "clientId" TEXT NOT NULL REFERENCES "User"("id"),
  "details" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP
);

CREATE TABLE "Conversation" (
  "id" TEXT PRIMARY KEY,
  "type" TEXT NOT NULL,
  "projectId" TEXT REFERENCES "Project"("id") ON DELETE CASCADE,
  "skillExchangeId" TEXT,
  "collaborationId" TEXT,
  "isBlocked" BOOLEAN NOT NULL DEFAULT FALSE,
  "blockedBy" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Message" (
  "id" TEXT PRIMARY KEY,
  "conversationId" TEXT NOT NULL REFERENCES "Conversation"("id") ON DELETE CASCADE,
  "senderId" TEXT NOT NULL REFERENCES "User"("id"),
  "body" TEXT NOT NULL,
  "attachmentUrl" TEXT,
  "attachmentName" TEXT,
  "isRead" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "SkillExchangePost" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "skillOffered" TEXT NOT NULL,
  "skillWanted" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "availability" TEXT NOT NULL,
  "meetingMethod" TEXT NOT NULL DEFAULT 'Campus or Video Call',
  "locationPref" TEXT NOT NULL DEFAULT 'MLK Library',
  "deadline" TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "SkillExchangeProposal" (
  "id" TEXT PRIMARY KEY,
  "postId" TEXT NOT NULL REFERENCES "SkillExchangePost"("id") ON DELETE CASCADE,
  "proposerId" TEXT NOT NULL REFERENCES "User"("id"),
  "message" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "CollaborationProject" (
  "id" TEXT PRIMARY KEY,
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "goals" TEXT NOT NULL,
  "skillsNeeded" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "collaboratorsNeeded" INTEGER NOT NULL DEFAULT 3,
  "deadline" TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'RECRUITING',
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "CollaborationMember" (
  "id" TEXT PRIMARY KEY,
  "projectId" TEXT NOT NULL REFERENCES "CollaborationProject"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id"),
  "role" TEXT NOT NULL DEFAULT 'MEMBER',
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "joinedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Review" (
  "id" TEXT PRIMARY KEY,
  "reviewerId" TEXT NOT NULL REFERENCES "User"("id"),
  "revieweeId" TEXT NOT NULL REFERENCES "User"("id"),
  "interactionType" TEXT NOT NULL,
  "relatedEntityId" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT NOT NULL,
  "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE',
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Report" (
  "id" TEXT PRIMARY KEY,
  "reporterId" TEXT NOT NULL REFERENCES "User"("id"),
  "contentType" TEXT NOT NULL,
  "contentId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "explanation" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "adminNotes" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Notification" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "relatedEntityId" TEXT,
  "isRead" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "SupportTicket" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "subject" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "projectId" TEXT,
  "attachmentUrl" TEXT,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "adminResponse" TEXT,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Payment" (
  "id" TEXT PRIMARY KEY,
  "projectId" TEXT NOT NULL REFERENCES "Project"("id") ON DELETE CASCADE,
  "clientId" TEXT NOT NULL REFERENCES "User"("id"),
  "freelancerId" TEXT NOT NULL REFERENCES "User"("id"),
  "amount" DOUBLE PRECISION NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "status" TEXT NOT NULL DEFAULT 'UNPAID',
  "simulatedMethod" TEXT NOT NULL,
  "providerReference" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "AdminAuditLog" (
  "id" TEXT PRIMARY KEY,
  "adminId" TEXT NOT NULL REFERENCES "User"("id"),
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "details" TEXT NOT NULL,
  "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
