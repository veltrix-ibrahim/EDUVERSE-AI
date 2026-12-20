import React, { useEffect, useState } from 'react';
import {
  Atom,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  FolderOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Microscope,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import type { AssignmentItem, WorkspaceSection } from '../types/eduverse';
import { AdminModule } from './workspace/AdminModule';
import { AiTutorModule } from './workspace/AiTutorModule';
import { AnalyticsModule } from './workspace/AnalyticsModule';
import { CareerSkillsModule } from './workspace/CareerSkillsModule';
import { CommunityModule } from './workspace/CommunityModule';
import { DashboardOverview } from './workspace/DashboardOverview';
import { DocumentsModule } from './workspace/DocumentsModule';
import { FlashcardsModule } from './workspace/FlashcardsModule';
import { LibraryModule } from './workspace/LibraryModule';
import { NotesModule } from './workspace/NotesModule';
import { PlannerModule } from './workspace/PlannerModule';
import { QuizCenterModule } from './workspace/QuizCenterModule';
import { ResearchModule } from './workspace/ResearchModule';
import { ScholarshipsModule } from './workspace/ScholarshipsModule';
import { SettingsModule } from './workspace/SettingsModule';

const NAV_GROUPS: Array<{
  heading: string;
  items: Array<{ id: WorkspaceSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    heading: 'Core Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'tutor', label: 'AI Personal Tutor', icon: MessageSquare },
      { id: 'documents', label: 'Document Intelligence', icon: FileText },
      { id: 'notes', label: 'Smart Notes', icon: BookOpen },
      { id: 'quizzes', label: 'Exam & Quiz Center', icon: Sparkles },
      { id: 'flashcards', label: 'Smart Flashcards', icon: Layers },
    ],
  },
  {
    heading: 'Academics & Growth',
    items: [
      { id: 'planner', label: 'Assignment Planner', icon: Calendar },
      { id: 'stem', label: 'Math & Science Lab', icon: Atom },
      { id: 'research', label: 'Research Assistant', icon: Microscope },
      { id: 'scholarships', label: 'Global Scholarships', icon: GraduationCap },
      { id: 'career', label: 'Career Guidance', icon: Compass },
      { id: 'skills', label: 'Skill Development', icon: Sparkles },
    ],
  },
  {
    heading: 'Community & Insights',
    items: [
      { id: 'community', label: 'Study Community', icon: Users },
      { id: 'analytics', label: 'Learning Analytics', icon: BarChart3 },
      { id: 'library', label: 'Personal Library', icon: FolderOpen },
      { id: 'settings', label: 'Settings & Access', icon: Settings },
    ],
  },
];

export function WorkspaceShell() {
  const { user, profile, theme, toggleTheme, logout, isAdminUser } = useAuth();
  const [section, setSection] = useState<WorkspaceSection>('dashboard');
  const [navPayload, setNavPayload] = useState<{ prompt?: string; docId?: string }>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [reminders, setReminders] = useState<AssignmentItem[]>([]);

  useEffect(() => {
    if (!user?.emailVerified) return;
    getDocs(query(collection(db, 'assignments'), where('ownerId', '==', user.uid), limit(15)))
      .then((snap) => {
        const dueSoon = snap.docs
          .map((d) => d.data() as AssignmentItem)
          .filter((a) => a.status !== 'completed' && a.reminderEnabled);
        setReminders(dueSoon.slice(0, 5));
      })
      .catch(() => {});
  }, [user, section]);

  const handleNavigate = (next: WorkspaceSection, payload?: { prompt?: string; docId?: string }) => {
    setSection(next);
    setNavPayload(payload || {});
    setMobileMenuOpen(false);
  };

  const renderSection = () => {
    switch (section) {
      case 'dashboard':
        return <DashboardOverview onNavigate={handleNavigate} />;
      case 'tutor':
        return <AiTutorModule mode="tutor" initialPrompt={navPayload.prompt} initialDocId={navPayload.docId} />;
      case 'stem':
        return <AiTutorModule mode="stem" initialPrompt={navPayload.prompt} initialDocId={navPayload.docId} />;
      case 'documents':
        return <DocumentsModule onNavigate={handleNavigate} />;
      case 'notes':
        return <NotesModule initialDocId={navPayload.docId} />;
      case 'quizzes':
        return <QuizCenterModule initialDocId={navPayload.docId} />;
      case 'flashcards':
        return <FlashcardsModule />;
      case 'planner':
        return <PlannerModule />;
      case 'research':
        return <ResearchModule />;
      case 'scholarships':
        return <ScholarshipsModule />;
      case 'career':
        return <CareerSkillsModule mode="career" />;
      case 'skills':
        return <CareerSkillsModule mode="skills" />;
      case 'community':
        return <CommunityModule />;
      case 'analytics':
        return <AnalyticsModule />;
      case 'library':
        return <LibraryModule onNavigate={handleNavigate} />;
      case 'settings':
        return <SettingsModule />;
      case 'admin':
        return <AdminModule />;
      default:
        return <DashboardOverview onNavigate={handleNavigate} />;
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 space-y-6">
      <div className="space-y-6">
        <div className="px-2 pt-1">
          <p className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white">EDUVERSE AI</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">By VELTRIX-AETHER</p>
        </div>

        <nav className="space-y-5">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.heading} className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">{grp.heading}</p>
              {grp.items.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}

          {isAdminUser && (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">Governance</p>
              <button
                type="button"
                onClick={() => handleNavigate('admin')}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  section === 'admin'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Admin Console</span>
              </button>
            </div>
          )}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="px-2">
          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {profile?.displayName || user?.displayName || 'Student'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Plan: {(profile?.plan || 'free').toUpperCase()}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070B16] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1020] sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-white dark:bg-[#0B1020] border-r border-slate-200 dark:border-slate-800 h-full overflow-y-auto">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0B1020]/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate capitalize">
              EDUVERSE AI / {section.replace('_', ' ')}
            </p>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Study reminders"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500 cursor-pointer relative"
            >
              <Bell className="w-4 h-4" />
              {reminders.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] font-mono flex items-center justify-center tabular-nums">
                  {reminders.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 shadow-lg space-y-2.5 z-50">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Study Reminders</p>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {reminders.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No active deadline reminders. Add tasks in the Assignment Planner to track them here.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {reminders.map((r) => (
                      <li key={r.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            handleNavigate('planner');
                          }}
                          className="w-full text-left text-xs hover:text-indigo-500 cursor-pointer"
                        >
                          <p className="font-medium truncate">{r.title}</p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {r.subject} · Due {r.dueDate}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
