import { useState } from 'react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { OnboardingView } from './components/OnboardingView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { AuthProvider, useAuth } from './context/AuthContext';

function AppRouter() {
  const { user, profile, authReady, profileLoading } = useAuth();
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#070B16] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-slate-950 dark:text-white">EDUVERSE AI</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Preparing your academic workspace...</p>
        </div>
      </div>
    );
  }

  // Signed-in but unverified email -> stay on AuthView email verification screen
  if (user && !user.emailVerified) {
    return <AuthView onBack={() => setAuthModalMode(null)} />;
  }

  // Verified user -> Onboarding if incomplete, otherwise Workspace
  if (user && user.emailVerified && profile) {
    if (!profile.onboardingCompleted) {
      return <OnboardingView />;
    }
    return <WorkspaceShell />;
  }

  // Unauthenticated -> Auth screen or Marketing Landing Page
  if (authModalMode) {
    return <AuthView initialMode={authModalMode} onBack={() => setAuthModalMode(null)} />;
  }

  return <LandingPage onOpenAuth={(mode = 'register') => setAuthModalMode(mode)} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
