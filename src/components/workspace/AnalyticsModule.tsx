import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { AssignmentItem, FlashcardDeck, QuizSession, StudyNote, StudySession } from '../../types/eduverse';

export function AnalyticsModule() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSession[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.emailVerified) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const uid = user!.uid;
        const [sSnap, qSnap, nSnap, aSnap, dSnap] = await Promise.all([
          getDocs(query(collection(db, 'studySessions'), where('ownerId', '==', uid), limit(100))),
          getDocs(query(collection(db, 'quizzes'), where('ownerId', '==', uid), limit(50))),
          getDocs(query(collection(db, 'notes'), where('ownerId', '==', uid), limit(60))),
          getDocs(query(collection(db, 'assignments'), where('ownerId', '==', uid), limit(60))),
          getDocs(query(collection(db, 'flashcardDecks'), where('ownerId', '==', uid), limit(30))),
        ]);
        if (!active) return;
        setSessions(sSnap.docs.map((d) => d.data() as StudySession));
        setQuizzes(qSnap.docs.map((d) => d.data() as QuizSession));
        setNotes(nSnap.docs.map((d) => d.data() as StudyNote));
        setAssignments(aSnap.docs.map((d) => d.data() as AssignmentItem));
        setDecks(dSnap.docs.map((d) => d.data() as FlashcardDeck));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'analytics');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const completedQuizzes = quizzes.filter((q) => q.status === 'completed');
  const avgQuizScore =
    completedQuizzes.length > 0
      ? Math.round(completedQuizzes.reduce((acc, q) => acc + q.score, 0) / completedQuizzes.length)
      : null;

  const totalMinutes = sessions.reduce((acc, s) => acc + (Number(s.durationMinutes) || 0), 0);
  const completedAssignments = assignments.filter((a) => a.status === 'completed').length;
  const totalFlashcards = decks.reduce((acc, d) => acc + (d.cardCount || 0), 0);

  // Subject breakdown from real studySessions
  const subjectTotals = new Map<string, number>();
  sessions.forEach((s) => {
    const subj = s.subject || 'General';
    subjectTotals.set(subj, (subjectTotals.get(subj) || 0) + (Number(s.durationMinutes) || 0));
  });
  const subjectEntries = Array.from(subjectTotals.entries()).sort((a, b) => b[1] - a[1]);
  const maxSubjectMinutes = Math.max(1, ...subjectEntries.map((e) => e[1]));

  const weakTopics = Array.from(
    new Set(completedQuizzes.flatMap((q) => q.weakTopics || [])),
  ).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Learning Analytics</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verified metrics computed strictly from your recorded study sessions, quizzes, notes, and assignments.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 self-start">
          {(['weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                period === p
                  ? 'bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {p} View
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Study Sessions', val: loading ? '—' : String(sessions.length) },
          { label: 'Total Study Time', val: loading ? '—' : `${totalMinutes} min` },
          { label: 'Avg Quiz Score', val: loading ? '—' : avgQuizScore !== null ? `${avgQuizScore}%` : 'No quizzes yet' },
          { label: 'Notes & Flashcards', val: loading ? '—' : `${notes.length} / ${totalFlashcards}` },
          { label: 'Assignments Done', val: loading ? '—' : `${completedAssignments}/${assignments.length}` },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{card.label}</p>
            <p className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1 tabular-nums">{card.val}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Subject-Wise Study Distribution ({period})
          </h2>
          {subjectEntries.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <BarChart3 className="w-7 h-7 mx-auto opacity-60" />
              <p className="text-sm">
                Complete tutoring sessions, document analyses, or quizzes to build your subject distribution.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {subjectEntries.map(([subj, mins]) => (
                <div key={subj} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{subj}</span>
                    <span className="font-mono text-slate-500 tabular-nums">{mins} min</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 rounded-full"
                      style={{ width: `${Math.max(6, Math.round((mins / maxSubjectMinutes) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            Revision & Learning Recommendations
          </h2>
          {weakTopics.length === 0 && assignments.filter((a) => a.status !== 'completed').length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Recommendations will appear automatically based on missed quiz topics and upcoming deadlines.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              {weakTopics.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    Topics Flagged From Recent Quizzes
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{weakTopics.join(' · ')}</p>
                </div>
              )}

              {assignments
                .filter((a) => a.status !== 'completed')
                .slice(0, 3)
                .map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs flex justify-between gap-2"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      Upcoming: {a.title} ({a.subject})
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums shrink-0">{a.dueDate}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
