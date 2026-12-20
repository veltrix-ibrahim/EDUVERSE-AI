import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  FileText,
  GraduationCap,
  Layers,
  MessageSquare,
  Upload,
} from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type {
  AssignmentItem,
  CareerPlan,
  ScholarshipOpportunity,
  StudyDocument,
  StudyNote,
  StudySession,
  WorkspaceSection,
} from '../../types/eduverse';

interface DashboardOverviewProps {
  onNavigate: (section: WorkspaceSection, payload?: { prompt?: string; docId?: string }) => void;
}

export function DashboardOverview({ onNavigate }: DashboardOverviewProps) {
  const { user, profile } = useAuth();
  const [quickPrompt, setQuickPrompt] = useState('');
  const [loading, setLoading] = useState(true);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [scholarships, setScholarships] = useState<ScholarshipOpportunity[]>([]);
  const [careers, setCareers] = useState<CareerPlan[]>([]);

  useEffect(() => {
    if (!user?.emailVerified) return;
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      const uid = user!.uid;
      try {
        const [docsSnap, notesSnap, assignSnap, sessSnap, scholSnap, careerSnap] = await Promise.all([
          getDocs(query(collection(db, 'documents'), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(6)))
            .catch(() => getDocs(query(collection(db, 'documents'), where('ownerId', '==', uid), limit(6)))),
          getDocs(query(collection(db, 'notes'), where('ownerId', '==', uid), limit(6))),
          getDocs(query(collection(db, 'assignments'), where('ownerId', '==', uid), limit(15))),
          getDocs(query(collection(db, 'studySessions'), where('ownerId', '==', uid), limit(15))),
          getDocs(query(collection(db, 'savedScholarships'), where('ownerId', '==', uid), limit(6))),
          getDocs(query(collection(db, 'careerPlans'), where('ownerId', '==', uid), limit(6))),
        ]);

        if (!active) return;
        setDocs(docsSnap.docs.map((d) => d.data() as StudyDocument));
        setNotes(notesSnap.docs.map((d) => d.data() as StudyNote));
        setAssignments(assignSnap.docs.map((d) => d.data() as AssignmentItem));
        setSessions(sessSnap.docs.map((d) => d.data() as StudySession));
        setScholarships(scholSnap.docs.map((d) => d.data() as ScholarshipOpportunity));
        setCareers(careerSnap.docs.map((d) => d.data() as CareerPlan));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'dashboard');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user]);

  const upcomingDeadlines = assignments
    .filter((a) => a.status !== 'completed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  const upcomingExams = upcomingDeadlines.filter((a) => a.type === 'exam');
  const completedCount = assignments.filter((a) => a.status === 'completed').length;
  const totalMinutes = sessions.reduce((acc, s) => acc + (Number(s.durationMinutes) || 0), 0);

  const handleQuickTutor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    onNavigate('tutor', { prompt: quickPrompt.trim() });
  };

  return (
    <div className="space-y-8">
      {/* Header & Quick AI Tutor */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {profile?.educationLevel || 'Student Workspace'}
              {profile?.fieldOfStudy ? ` · ${profile.fieldOfStudy}` : ''}
              {profile?.preferredLanguage ? ` · ${profile.preferredLanguage}` : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
              Welcome back, {profile?.displayName || user?.displayName || 'Scholar'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-indigo-500 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-indigo-500" />
              Upload Study Material
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quizzes')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
            >
              Start Quiz Practice
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickTutor} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder="Ask your AI Personal Tutor a question, paste an equation, or explore a concept..."
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4" />
            Ask AI Tutor
          </button>
        </form>
      </div>

      {/* Real Learning Progress Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Uploaded Materials', value: loading ? '—' : String(docs.length), sub: 'Indexed documents', nav: 'documents' as const },
          { label: 'Study Notes', value: loading ? '—' : String(notes.length), sub: 'Saved knowledge', nav: 'notes' as const },
          {
            label: 'Assignments Done',
            value: loading ? '—' : `${completedCount}/${assignments.length}`,
            sub: `${upcomingDeadlines.length} active deadlines`,
            nav: 'planner' as const,
          },
          {
            label: 'Logged Study Time',
            value: loading ? '—' : `${totalMinutes} min`,
            sub: `${sessions.length} recorded sessions`,
            nav: 'analytics' as const,
          },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.nav)}
            className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 hover:border-indigo-500/50 transition-colors cursor-pointer"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
            <p className="font-display text-2xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">{kpi.value}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{kpi.sub}</p>
          </button>
        ))}
      </div>

      {/* Deadlines, Exams & Recent Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
              Upcoming Deadlines & Examinations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Open Planner
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <div className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : upcomingDeadlines.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <Calendar className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No upcoming assignments or exams added yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Add your first assignment or exam
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingDeadlines.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.subject} · {item.type === 'exam' ? 'Exam' : item.type === 'project' ? 'Project' : 'Assignment'} · Priority: {item.priority}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                    {item.dueDate}
                  </span>
                </div>
              ))}
            </div>
          )}

          {upcomingExams.length > 0 && (
            <p className="text-xs text-amber-600 dark:text-amber-300 pt-2 border-t border-slate-200 dark:border-slate-800">
              {upcomingExams.length} upcoming {upcomingExams.length === 1 ? 'examination' : 'examinations'} scheduled — generate targeted revision notes or flashcards to prepare.
            </p>
          )}
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
              Recent Study Documents
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Manage Documents
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <div className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : docs.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <FileText className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Upload PDFs, lecture slides, Word notes, or photos to unlock document-aware tutoring.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Upload your first document
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {docs.slice(0, 5).map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{d.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {d.subject} · {d.fileType.toUpperCase()} · Extraction: {d.extractionStatus}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('tutor', { docId: d.id })}
                    className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Ask Tutor
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Sessions, Saved Scholarships & Career Roadmaps */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">Recent Study Sessions</h3>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Analytics
            </button>
          </div>
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your real study sessions across Tutor, Quizzes, and Flashcards will appear here automatically.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {sessions.slice(0, 4).map((s) => (
                <li key={s.id} className="text-xs border-b border-slate-100 dark:border-slate-800/70 pb-2 last:border-0">
                  <p className="font-medium text-slate-900 dark:text-white">{s.summary}</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {s.module} · {s.subject} · {s.durationMinutes} min
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">Scholarship Tracker</h3>
            <button
              type="button"
              onClick={() => onNavigate('scholarships')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Explore
            </button>
          </div>
          {scholarships.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Search verified international scholarships and save opportunities you plan to apply for.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('scholarships')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5" /> Find Scholarships
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {scholarships.slice(0, 4).map((sch) => (
                <li key={sch.id} className="text-xs border-b border-slate-100 dark:border-slate-800/70 pb-2 last:border-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">{sch.name}</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {sch.country} · Status: {sch.applicationStatus}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">Career & Skill Paths</h3>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Explore
            </button>
          </div>
          {careers.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Build a personalized career roadmap or technical skill learning path with milestones.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('skills')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" /> Open Skill Center
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {careers.slice(0, 4).map((c) => (
                <li key={c.id} className="text-xs border-b border-slate-100 dark:border-slate-800/70 pb-2 last:border-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">{c.title}</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {c.completedMilestones.length}/{c.milestones.length} milestones completed
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Quick Access Feature Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'STEM Lab', section: 'stem' as const, desc: 'Math & Science' },
          { label: 'Smart Notes', section: 'notes' as const, desc: 'PDF & DOCX Export' },
          { label: 'Flashcards', section: 'flashcards' as const, desc: 'Spaced Repetition' },
          { label: 'Research Hub', section: 'research' as const, desc: 'Papers & Gaps' },
          { label: 'Study Rooms', section: 'community' as const, desc: 'Peer Learning' },
          { label: 'Library', section: 'library' as const, desc: 'All Resources' },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.section)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 text-left hover:border-indigo-500/60 transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-indigo-500 mb-2" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{card.label}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{card.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
