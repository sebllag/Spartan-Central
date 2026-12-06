import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MailCheck, Shield } from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { apiRequest } from '../client/api';
import { PublicHeader } from '../components/Layout';
import { CLASS_STANDINGS } from '../shared/types';
import { isExactSjsuEmail } from '../shared/validation';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Split */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#0055A2] tracking-tight">
                San José State University Student Community
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                Student services, skill trades, and campus collaborations in one verified network.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
                Hire fellow Spartans for graduation photography, club branding, web builds, or tutoring—or trade skills directly without fees. Every account is verified with an exact <span className="font-mono text-sm text-slate-800">@sjsu.edu</span> address.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0055A2] px-5 py-3 text-sm font-semibold text-white hover:bg-[#003F7A] transition-colors whitespace-nowrap"
                >
                  <span>Join with SJSU Email</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Sign in to Workspace
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_campus_studio_1796534250337.jpg"
                  alt="San José State students collaborating around a sunlit studio table"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Capability Strip Below Hero */}
          <div className="mx-auto max-w-7xl px-6 pb-12">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-slate-50 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-5">
                <p className="font-mono text-xs font-semibold text-[#0055A2]">01. VERIFIED ACCESS</p>
                <p className="mt-1.5 font-display font-semibold text-slate-900">Exact @sjsu.edu Gate</p>
                <p className="mt-1 text-sm text-slate-600">Only verified Spartan accounts can browse listings, message, or view submissions.</p>
              </div>
              <div className="p-5">
                <p className="font-mono text-xs font-semibold text-[#0055A2]">02. DUAL ROLE</p>
                <p className="mt-1.5 font-display font-semibold text-slate-900">Hire &amp; Offer Services</p>
                <p className="mt-1 text-sm text-slate-600">Switch fluidly between client requests and paid or free student freelancing.</p>
              </div>
              <div className="p-5">
                <p className="font-mono text-xs font-semibold text-[#0055A2]">03. NO-FEE TRADES</p>
                <p className="mt-1.5 font-display font-semibold text-slate-900">Formal Skill Exchange</p>
                <p className="mt-1 text-sm text-slate-600">Trade tutoring for portraits or code for design with mutual completion sign-off.</p>
              </div>
              <div className="p-5">
                <p className="font-mono text-xs font-semibold text-[#0055A2]">04. PROJECT WORKFLOW</p>
                <p className="mt-1.5 font-display font-semibold text-slate-900">Revisions &amp; Reviews</p>
                <p className="mt-1 text-sm text-slate-600">Versioned file submissions, explicit revision cycles, and verified peer ratings.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Featured Campus Services */}
        <section className="mx-auto max-w-7xl px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Built for real student work across every major
              </h2>
              <p className="mt-2 text-slate-600 max-w-2xl">
                Explore campus-specific offerings from fellow undergraduates and graduate students. Sign in to search all active listings, view portfolios, and send project requests.
              </p>
            </div>
            <Link
              to="/services"
              className="text-sm font-semibold text-[#0055A2] hover:underline whitespace-nowrap"
            >
              Browse Marketplace
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: 'Graduation Photography Package',
                category: 'Photography',
                meta: '$150 · 2 hours',
                desc: '50 edited portraits around Tower Hall and Washington Square.',
                img: '/src/assets/images/service_photography_1796534250671.jpg',
              },
              {
                title: 'Student Club Logo & Flyer System',
                category: 'Graphic Design',
                meta: '$85 · 4 days',
                desc: 'Vector club crest, color kit, and tabling banner templates.',
                img: '/src/assets/images/service_design_1796534250458.jpg',
              },
              {
                title: 'Full-Stack Club & Portfolio Sites',
                category: 'Web Development',
                meta: '$220 · 1 week',
                desc: 'Accessible React and TypeScript builds ready for club launches.',
                img: '/src/assets/images/service_webdev_1796534251341.jpg',
              },
              {
                title: 'Club Recap & Short Film Editing',
                category: 'Video Editing',
                meta: '$95 · 3 days',
                desc: 'Color-graded 4K highlights and vertical campus reels.',
                img: '/src/assets/images/service_video_1796534251351.jpg',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={card.img}
                    alt={card.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span>{card.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-700">{card.meta}</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 flex-1">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-600">
          <div>
            <span className="font-display font-bold text-slate-900">Spartan Central</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/about" className="hover:text-[#0055A2]">About</Link>
            <Link to="/login" className="hover:text-[#0055A2]">Sign in</Link>
            <Link to="/register" className="hover:text-[#0055A2]">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-6 py-14 space-y-10">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            About Spartan Central
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Spartan Central is a dedicated San José State University student platform uniting freelance services, zero-fee skill exchanges, project collaborations, and peer portfolios behind an exclusive <span className="font-mono text-sm">@sjsu.edu</span> verification gate.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">One Unified Student Account</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Every verified Spartan can hire photographers or developers on Monday, tutor algorithms on Tuesday, trade design for video editing on Wednesday, and co-build a hackathon project over the weekend.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Development Simulation Notice</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              In this development environment, SJSU email verification uses a simulated adapter (code <span className="font-mono font-semibold text-[#0055A2]">SPARTAN2026</span>) and payments use a simulated card/campus adapter so no real money or external email servers are triggered.
            </p>
          </div>
        </div>

        <div>
          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0055A2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A]"
          >
            <span>Create Student Account</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (res.verificationRequired) {
        navigate('/verify-email');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (testEmail: string) => {
    setEmail(testEmail);
    setPassword('Spartan!2026');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-12 grid lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to Spartan Central</h1>
          <p className="mt-1 text-sm text-slate-600">
            Use your verified <span className="font-mono">@sjsu.edu</span> email address.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                SJSU Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@sjsu.edu"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0055A2] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs font-medium text-[#0055A2] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0055A2] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            New to Spartan Central?{' '}
            <Link to="/register" className="font-semibold text-[#0055A2] hover:underline">
              Create an SJSU account
            </Link>
          </p>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-7 space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <Shield className="h-4 w-4 text-[#0055A2]" />
            <h2 className="font-display text-base font-bold">Development Test Accounts</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Seeded for local evaluation and testing only (password: <span className="font-mono font-semibold text-slate-800">Spartan!2026</span>). Do not use these accounts in production.
          </p>
          <div className="space-y-2.5">
            {[
              { email: 'client01@sjsu.edu', role: 'Student (Client & Marketer — Maya Lin)' },
              { email: 'freelancer01@sjsu.edu', role: 'Student (Photographer & Designer — Jordan Rivera)' },
              { email: 'client02@sjsu.edu', role: 'Student (CS Senior & Collaborator — Priya Patel)' },
              { email: 'freelancer02@sjsu.edu', role: 'Student (Full-Stack & Video — Marcus Chen)' },
              { email: 'admin@sjsu.edu', role: 'Platform Administrator (Elena Vance)' },
            ].map((acc) => (
              <div
                key={acc.email}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-slate-900 truncate">{acc.email}</p>
                  <p className="text-xs text-slate-500 truncate">{acc.role}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Use account ${acc.email}`}
                  onClick={() => quickFill(acc.email)}
                  className="shrink-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Use account
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    passwordConfirm: '',
    major: '',
    classStanding: 'Junior',
    username: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isExactSjsuEmail(form.email)) {
      setError('Only email addresses ending exactly in @sjsu.edu are allowed (no subdomains).');
      return;
    }
    if (form.password !== form.passwordConfirm) {
      setError('Password confirmation does not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      navigate('/verify-email');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 mx-auto w-full max-w-xl px-6 py-12">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Create Your Spartan Account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Registration requires an exact <span className="font-mono">@sjsu.edu</span> email address and simulated verification before accessing platform content.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-first" className="block text-sm font-medium text-slate-700">First name</label>
                <input
                  id="reg-first"
                  type="text"
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-last" className="block text-sm font-medium text-slate-700">Last name</label>
                <input
                  id="reg-last"
                  type="text"
                  required
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">SJSU Email (@sjsu.edu only)</label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="alex.spartan@sjsu.edu"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-major" className="block text-sm font-medium text-slate-700">Major</label>
                <input
                  id="reg-major"
                  type="text"
                  required
                  value={form.major}
                  onChange={(e) => setForm({ ...form, major: e.target.value })}
                  placeholder="Computer Science"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-standing" className="block text-sm font-medium text-slate-700">Class standing</label>
                <select
                  id="reg-standing"
                  value={form.classStanding}
                  onChange={(e) => setForm({ ...form, classStanding: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#0055A2] focus:outline-none"
                >
                  {CLASS_STANDINGS.map((cs) => (
                    <option key={cs} value={cs}>{cs}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="reg-username" className="block text-sm font-medium text-slate-700">
                Username (optional)
              </label>
              <input
                id="reg-username"
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="alexspartan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">Password</label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="8+ chars, letters & numbers"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700">Confirm password</label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  value={form.passwordConfirm}
                  onChange={(e) => setForm({ ...form, passwordConfirm: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0055A2] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A] disabled:opacity-50"
            >
              {submitting ? 'Creating account...' : 'Register and Verify Email'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

export function VerifyEmailPage() {
  const { user, devVerificationCode, verifyEmail, logout } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeDevCode = devVerificationCode || 'SPARTAN2026';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await verifyEmail(code);
      navigate('/dashboard');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 mx-auto w-full max-w-lg px-6 py-14">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-3 text-[#0055A2]">
            <MailCheck className="h-6 w-6" />
            <h1 className="font-display text-2xl font-bold text-slate-900">Verify Your SJSU Email</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Account: <span className="font-mono font-medium text-slate-900">{user?.email || 'Not signed in'}</span>. Access to services, projects, messages, and profiles is locked until verification completes.
          </p>

          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold text-amber-900">Development Verification Code</p>
            <p className="mt-1 text-sm text-amber-800">
              Simulated SJSU email verification is active. Enter code{' '}
              <span className="font-mono font-bold text-slate-900">{activeDevCode}</span> below.
            </p>
            <button
              type="button"
              onClick={() => setCode(activeDevCode)}
              className="mt-2 text-xs font-semibold text-[#0055A2] hover:underline"
            >
              Fill development code
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="verify-code" className="block text-sm font-medium text-slate-700">
                Verification Code
              </label>
              <input
                id="verify-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SPARTAN2026"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#0055A2] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !user}
              className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#003F7A] disabled:opacity-50"
            >
              {submitting ? 'Verifying...' : 'Verify SJSU Account'}
            </button>
          </form>

          {user && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="mt-4 w-full text-center text-xs text-slate-500 hover:text-slate-800"
            >
              Sign out and switch account
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ message: string; devResetToken?: string }>(
        '/api/auth/forgot-password',
        { method: 'POST', body: { email } },
      );
      setMessage(res.message);
      if (res.devResetToken) {
        setDevToken(res.devResetToken);
        setToken(res.devResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      setMessage(res.message);
      setStep('done');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PublicHeader />
      <main className="flex-1 mx-auto w-full max-w-md px-6 py-14">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">Reset Password</h1>
          <p className="mt-1 text-sm text-slate-600">Simulated SJSU password recovery.</p>

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {message}
            </div>
          )}

          {step === 'request' && (
            <form onSubmit={requestReset} className="mt-6 space-y-4">
              <div>
                <label htmlFor="fp-email" className="block text-sm font-medium text-slate-700">SJSU Email</label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@sjsu.edu"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white">
                Generate Simulated Reset Token
              </button>
            </form>
          )}

          {step === 'reset' && (
            <form onSubmit={submitReset} className="mt-6 space-y-4">
              {devToken && (
                <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  Dev reset token: <span className="font-mono font-bold">{devToken}</span>
                </p>
              )}
              <div>
                <label htmlFor="fp-token" className="block text-sm font-medium text-slate-700">Reset Token</label>
                <input
                  id="fp-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="fp-newpass" className="block text-sm font-medium text-slate-700">New Password</label>
                <input
                  id="fp-newpass"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button type="submit" className="w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-sm font-semibold text-white">
                Update Password
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 text-emerald-700 text-sm font-medium">
                <CheckCircle2 className="h-5 w-5" />
                <span>Password reset complete.</span>
              </div>
              <Link to="/login" className="block w-full rounded-lg bg-[#0055A2] px-4 py-2.5 text-center text-sm font-semibold text-white">
                Return to Sign in
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
