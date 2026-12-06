# Spartan Central

Spartan Central is a San José State University (SJSU) student-exclusive platform where verified `@sjsu.edu` students offer paid or free freelance services, post project requests, exchange skills without payment, collaborate on team projects, message peers, submit and revise deliverables, and build verified portfolios.

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Backend**: Node.js + Express (`server.ts`, `src/server/*`), Zod validation (`src/shared/validation.ts`), bcrypt password hashing (`bcryptjs`)
- **Database**:
  - **Production PostgreSQL Schema**: Complete relational Prisma schema & SQL migration in `prisma/schema.prisma` and `prisma/migrations/0001_init/migration.sql`
  - **Local Development Database**: Built-in `node:sqlite` (`data/spartan-central.db`) with foreign keys enforced and automatic idempotent seeding (`src/server/seed.ts`), requiring zero external database setup in development
- **Adapters**:
  - `src/server/adapters/verificationAdapter.ts` — Simulated SJSU verification (`SPARTAN2026` in dev)
  - `src/server/adapters/paymentAdapter.ts` — Simulated credit/debit/campus/free payment processor
  - `src/server/adapters/storageAdapter.ts` — Local/simulated file upload storage with 1 GB validation & path confinement

## Local Setup & Running

1. **Install dependencies** (if not already installed):
   ```bash
   npm install
   ```
2. **Environment variables**:
   Copy `.env.example` to `.env` if desired. Default development settings work out of the box.
3. **Start the development server** (runs Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```
4. **Open the application**:
   Navigate to `http://localhost:3000`.
5. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

## Running Tests & Verification

- **Unit & API Integration Tests** (covers validation, state machines, auth gate, and C01–C18):
  ```bash
  npm test
  ```
- **TypeScript Lint Check**:
  ```bash
  npm run lint
  ```

## Development Test Accounts

> **Warning**: These seeded accounts are for **local development and testing only**. Never enable or use these credentials in production.

All seeded test accounts use the password: **`Spartan!2026`**

| Email | Role | Profile |
| --- | --- | --- |
| `client01@sjsu.edu` | `STUDENT` | Maya Lin (Business Marketing, Senior) |
| `freelancer01@sjsu.edu` | `STUDENT` | Jordan Rivera (Design Studies, Junior) |
| `client02@sjsu.edu` | `STUDENT` | Priya Patel (Computer Science, Senior) |
| `freelancer02@sjsu.edu` | `STUDENT` | Marcus Chen (Software Engineering, Graduate) |
| `admin@sjsu.edu` | `ADMIN` | Elena Vance (Platform Moderator) |

## Simulated Development Systems

- **SJSU Email Verification**: Only emails ending exactly in `@sjsu.edu` (no subdomains) are accepted. New registrations are created unverified and locked out of platform content until verified on `/verify-email` using the development code **`SPARTAN2026`**.
- **Simulated Payments**: No real payment network (Stripe/PayPal/bank) is connected. Use test card **`4242 4242 4242 4242`**, expiration **`12/30`**, CVV **`123`** (or card ending in `0002` to test simulated decline).
- **File Uploads**: Supports `.doc`, `.docx`, `.pdf`, `.txt`, `.rtf`, `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.mp4`, `.mov`, `.avi`, `.webm` up to 1 GB per file.

## API Operations Overview

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/deactivate`
- **Services & Profiles**: `GET/POST /api/services`, `GET/PATCH/DELETE /api/services/:id`, `POST /api/services/:id/hire`, `GET /api/profiles/:username`, `PATCH /api/profile`, `POST/DELETE /api/profile/portfolio`
- **Projects & Deliverables**: `GET/POST /api/projects`, `GET/PATCH /api/projects/:id`, `POST /api/projects/:id/apply`, `POST /api/projects/:id/accept-freelancer`, `POST /api/projects/:id/pay`, `POST /api/projects/:id/submissions`, `GET /api/projects/:id/submitted-work`, `POST /api/projects/:id/confirm`, `POST /api/projects/:id/request-revision`, `POST /api/projects/:id/resubmit`
- **Messaging**: `GET/POST /api/conversations`, `GET/POST /api/conversations/:id/messages`, `POST /api/conversations/:id/block`
- **Skill Exchange & Collaborations**: `GET/POST /api/skill-exchanges`, `POST /api/skill-exchanges/:id/propose`, `POST /api/skill-exchanges/:id/accept`, `POST /api/skill-exchanges/:id/complete`, `GET/POST /api/collaborations`, `POST /api/collaborations/:id/apply`, `POST /api/collaborations/:id/accept`, `POST /api/collaborations/:id/complete`, `POST /api/collaborations/:id/messages`
- **Reviews, Reports, Support & Admin**: `POST /api/reviews`, `POST /api/reports`, `GET/POST /api/support-tickets`, `GET /api/notifications`, `POST /api/uploads`, `GET /api/admin/overview`, `GET/PATCH /api/admin/users`, `GET/PATCH /api/admin/reports`, `POST /api/admin/moderate`, `GET/PATCH /api/admin/support`
