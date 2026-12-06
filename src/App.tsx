import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './client/AuthContext';
import { AdminOverviewPage, AdminReportsPage, AdminSupportPage, AdminUsersPage } from './pages/AdminPages';
import { CollaborationDetailPage, CollaborationsListPage, NewCollaborationPage } from './pages/CollaborationsPages';
import { DashboardPage } from './pages/DashboardPage';
import { MessagesPage } from './pages/MessagesPage';
import { ProfilePage, SupportPage } from './pages/ProfileSupportPages';
import { NewProjectRequestPage, ProjectDetailPage, ProjectsListPage } from './pages/ProjectsPages';
import {
  AboutPage,
  ForgotPasswordPage,
  LandingPage,
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
} from './pages/PublicPages';
import { NewServicePage, ServiceDetailPage, ServicesListPage } from './pages/ServicesPages';
import { NewSkillExchangePage, SkillExchangeDetailPage, SkillExchangeListPage } from './pages/SkillExchangePages';

function VerifiedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading Spartan Central...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!user.emailVerifiedAt) return <Navigate to="/verify-email" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading Spartan Central...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!user.emailVerifiedAt) return <Navigate to="/verify-email" replace />;
  if (user.role !== 'ADMIN') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Verified SJSU Student Platform Routes */}
          <Route path="/dashboard" element={<VerifiedRoute><DashboardPage /></VerifiedRoute>} />
          <Route path="/profile" element={<VerifiedRoute><ProfilePage /></VerifiedRoute>} />
          <Route path="/profile/:username" element={<VerifiedRoute><ProfilePage /></VerifiedRoute>} />

          <Route path="/services" element={<VerifiedRoute><ServicesListPage /></VerifiedRoute>} />
          <Route path="/services/new" element={<VerifiedRoute><NewServicePage /></VerifiedRoute>} />
          <Route path="/services/:id" element={<VerifiedRoute><ServiceDetailPage /></VerifiedRoute>} />

          <Route path="/projects" element={<VerifiedRoute><ProjectsListPage /></VerifiedRoute>} />
          <Route path="/projects/new" element={<VerifiedRoute><NewProjectRequestPage /></VerifiedRoute>} />
          <Route path="/projects/:id" element={<VerifiedRoute><ProjectDetailPage mode="overview" /></VerifiedRoute>} />
          <Route path="/projects/:id/submitted-work" element={<VerifiedRoute><ProjectDetailPage mode="submitted-work" /></VerifiedRoute>} />
          <Route path="/projects/:id/revisions" element={<VerifiedRoute><ProjectDetailPage mode="revisions" /></VerifiedRoute>} />

          <Route path="/messages" element={<VerifiedRoute><MessagesPage /></VerifiedRoute>} />

          <Route path="/skill-exchange" element={<VerifiedRoute><SkillExchangeListPage /></VerifiedRoute>} />
          <Route path="/skill-exchange/new" element={<VerifiedRoute><NewSkillExchangePage /></VerifiedRoute>} />
          <Route path="/skill-exchange/:id" element={<VerifiedRoute><SkillExchangeDetailPage /></VerifiedRoute>} />

          <Route path="/collaborations" element={<VerifiedRoute><CollaborationsListPage /></VerifiedRoute>} />
          <Route path="/collaborations/new" element={<VerifiedRoute><NewCollaborationPage /></VerifiedRoute>} />
          <Route path="/collaborations/:id" element={<VerifiedRoute><CollaborationDetailPage /></VerifiedRoute>} />

          <Route path="/support" element={<VerifiedRoute><SupportPage /></VerifiedRoute>} />

          {/* Administrator Routes */}
          <Route path="/admin" element={<AdminRoute><AdminOverviewPage /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
          <Route path="/admin/reports" element={<AdminRoute><AdminReportsPage /></AdminRoute>} />
          <Route path="/admin/support" element={<AdminRoute><AdminSupportPage /></AdminRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
