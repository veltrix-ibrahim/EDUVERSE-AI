import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Play, XCircle } from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { ExplanationLevel, QuizQuestion, QuizSession, StudyDocument } from '../../types/eduverse';

export function QuizCenterModule({ initialDocId = '' }: { initialDocId?: string }) {
  const { user, logStudySession } = useAuth();
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [history, setHistory] = useState<QuizSession[]>([]);

  const [subject, setSubject] = useState('Computer Science');
  const [topic, setTopic] = useState('');
  const [docId, setDocId] = useState(initialDocId);
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState<ExplanationLevel>('intermediate');
  const [questionType, setQuestionType] = useState('mixed');
  const [mode, setMode] = useState<'practice' | 'assessment'>('practice');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);

  const [activeQuiz, setActiveQuiz] = useState<QuizSession | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [practiceChecked, setPracticeChecked] = useState<Record<number, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [docSnap, quizSnap] = await Promise.all([
        getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(40))),
        getDocs(query(collection(db, 'quizzes'), where('ownerId', '==', user.uid), limit(25))),
      ]);
      setDocs(docSnap.docs.map((d) => d.data() as StudyDocument));
      setHistory(quizSnap.docs.map((d) => d.data() as QuizSession));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'quizzes');
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialDocId) setDocId(initialDocId);
  }, [initialDocId]);

  const submitQuiz = useCallback(async () => {
    if (!activeQuiz || activeQuiz.status === 'completed' || submitting) return;
    setSubmitting(true);
    try {
      let correctCount = 0;
      const weakSet = new Set<string>();
      activeQuiz.questions.forEach((q, idx) => {
        const ans = (answers[idx] || '').trim().toLowerCase();
        const target = q.correctAnswer.trim().toLowerCase();
        const isCorrect =
          ans.length > 0 &&
          (ans === target || (q.options.length === 0 && (target.includes(ans) || ans.includes(target))));
        if (isCorrect) {
          correctCount += 1;
        } else if (q.topic) {
          weakSet.add(q.topic.slice(0, 80));
        }
      });

      const score = Math.round((correctCount / Math.max(1, activeQuiz.questions.length)) * 100);
      const weakTopics = Array.from(weakSet).slice(0, 15);
      const cleanAnswers = activeQuiz.questions.map((_, i) => (answers[i] || '').slice(0, 400));

      await updateDoc(doc(db, 'quizzes', activeQuiz.id), {
        userAnswers: cleanAnswers,
        score,
        status: 'completed',
        weakTopics,
        updatedAt: serverTimestamp(),
      });

      const finished: QuizSession = {
        ...activeQuiz,
        userAnswers: cleanAnswers,
        score,
        status: 'completed',
        weakTopics,
      };
      setActiveQuiz(finished);
      setHistory((prev) => [finished, ...prev.filter((h) => h.id !== finished.id)]);
      await logStudySession('Exam & Quiz Center', activeQuiz.subject, Math.max(2, activeQuiz.timeLimitMinutes || 5), `Completed quiz (${score}%): ${activeQuiz.title}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quizzes/${activeQuiz.id}`);
    } finally {
      setSubmitting(false);
    }
  }, [activeQuiz, answers, submitting, logStudySession]);

  // Countdown timer for active timed quiz
  useEffect(() => {
    if (!activeQuiz || activeQuiz.status !== 'in_progress' || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      submitQuiz();
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [activeQuiz, secondsLeft, submitQuiz]);

  const handleStartQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setCreating(true);
    try {
      const sourceDoc = docs.find((d) => d.id === docId);
      const effectiveSubject = sourceDoc?.subject || subject;
      const res = await apiPostJson<{ questions: QuizQuestion[] }>('/api/ai/quiz', {
        subject: effectiveSubject,
        topic: topic || sourceDoc?.title || effectiveSubject,
        numQuestions,
        difficulty,
        questionType,
        sourceText: sourceDoc?.extractedText || sourceDoc?.summary || '',
      });

      if (!res.questions || res.questions.length === 0) {
        throw new Error('No questions were generated. Try broadening your topic.');
      }

      const quizId = makeSafeId('quiz');
      const newQuiz: QuizSession = {
        id: quizId,
        ownerId: user.uid,
        title: `${effectiveSubject}${topic ? ` — ${topic}` : ''}`.slice(0, 200),
        subject: effectiveSubject.slice(0, 100),
        topic: (topic || sourceDoc?.title || '').slice(0, 120),
        mode,
        difficulty,
        questionType,
        timeLimitMinutes,
        questions: res.questions,
        userAnswers: res.questions.map(() => ''),
        score: 0,
        totalQuestions: res.questions.length,
        status: 'in_progress',
        weakTopics: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'quizzes', quizId), newQuiz);
      setActiveQuiz(newQuiz);
      setAnswers(res.questions.map(() => ''));
      setCurrentIdx(0);
      setPracticeChecked({});
      setSecondsLeft(timeLimitMinutes > 0 ? timeLimitMinutes * 60 : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start quiz.');
    } finally {
      setCreating(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Exam & Quiz Center</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Customize Practice mode (instant feedback) or strict Assessment mode (timed, answers sealed until submission).
        </p>
      </div>

      {!activeQuiz ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleStartQuiz}
            className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">Configure Assessment</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Topic (Optional)</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Data Structures, Thermodynamics"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Source Document</label>
                <select
                  value={docId}
                  onChange={(e) => setDocId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Any / Topic-based</option>
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>{d.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Session Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'practice' | 'assessment')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                >
                  <option value="practice">Practice Mode (immediate hints)</option>
                  <option value="assessment">Assessment Mode (answers hidden until submit)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Question Format</label>
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                >
                  <option value="mixed">Mixed Formats</option>
                  <option value="mcq">Multiple Choice (MCQs)</option>
                  <option value="true_false">True / False</option>
                  <option value="short_answer">Short Answer</option>
                  <option value="fill_blank">Fill in the Blanks</option>
                  <option value="conceptual">Conceptual</option>
                  <option value="scenario">Scenario-Based</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as ExplanationLevel)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="university">University</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Questions ({numQuestions})
                </label>
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Time Limit (minutes, 0 = untimed)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white tabular-nums"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              {creating ? 'Generating Quiz...' : 'Start Session'}
            </button>
          </form>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">Past Quiz Performance</h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Complete a quiz or assessment to see scores and weak-topic recommendations.
              </p>
            ) : (
              <div className="space-y-3 max-h-[420px] overflow-y-auto">
                {history.map((h) => (
                  <div
                    key={h.id}
                    onClick={() => {
                      setActiveQuiz(h);
                      setAnswers(h.userAnswers || []);
                      setCurrentIdx(0);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer hover:border-indigo-500/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{h.title}</p>
                      <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {h.status === 'completed' ? `${h.score}%` : 'In Progress'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {h.mode} · {h.difficulty} · {h.totalQuestions} questions
                    </p>
                    {h.weakTopics && h.weakTopics.length > 0 && (
                      <p className="text-xs text-amber-600 dark:text-amber-300 mt-1">
                        Review: {h.weakTopics.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeQuiz.status === 'completed' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeQuiz.mode === 'assessment' ? 'Assessment Completed' : 'Practice Completed'} · {activeQuiz.subject}
              </p>
              <h2 className="font-display text-2xl font-bold text-slate-950 dark:text-white mt-1">
                Final Score: <span className="tabular-nums text-indigo-600 dark:text-indigo-400">{activeQuiz.score}%</span>
              </h2>
              {activeQuiz.weakTopics?.length > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-300 mt-1">
                  Recommended Topics to Review: {activeQuiz.weakTopics.join(' · ')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
            >
              Configure New Quiz
            </button>
          </div>

          <div className="space-y-4">
            {activeQuiz.questions.map((q, idx) => {
              const userAns = (activeQuiz.userAnswers?.[idx] || answers[idx] || '').trim();
              const isCorrect =
                userAns.toLowerCase() === q.correctAnswer.trim().toLowerCase() ||
                (q.options.length === 0 &&
                  userAns.length > 0 &&
                  (q.correctAnswer.toLowerCase().includes(userAns.toLowerCase()) ||
                    userAns.toLowerCase().includes(q.correctAnswer.toLowerCase())));
              return (
                <div
                  key={q.id || idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B16] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {idx + 1}. {q.prompt}
                    </p>
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Your Answer: <span className="font-medium">{userAns || '(No answer)'}</span> · Correct Answer:{' '}
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">{q.correctAnswer}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{q.explanation}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Active Quiz Session */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeQuiz.mode === 'assessment'
                  ? 'Assessment Mode (Answers locked until final submission)'
                  : 'Practice Mode'}
              </p>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">{activeQuiz.title}</h2>
            </div>

            <div className="flex items-center gap-4">
              {secondsLeft !== null && (
                <span className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                  <Clock className="w-4 h-4" />
                  {formatTimer(secondsLeft)}
                </span>
              )}
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Question {currentIdx + 1} / {activeQuiz.questions.length}
              </span>
            </div>
          </div>

          {(() => {
            const q = activeQuiz.questions[currentIdx];
            const currentAns = answers[currentIdx] || '';
            const showPracticeFeedback = activeQuiz.mode === 'practice' && practiceChecked[currentIdx];
            const isCorrect =
              currentAns.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();

            return (
              <div className="space-y-4">
                <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                  Topic: {q.topic} · Format: {q.type.replace('_', ' ')}
                </p>
                <h3 className="text-base sm:text-lg font-medium text-slate-950 dark:text-white leading-relaxed">
                  {q.prompt}
                </h3>

                {q.options && q.options.length > 0 ? (
                  <div className="space-y-2.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const next = [...answers];
                          next[currentIdx] = opt;
                          setAnswers(next);
                        }}
                        className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors cursor-pointer ${
                          currentAns === opt
                            ? 'border-indigo-500 bg-indigo-500/15 text-slate-950 dark:text-white font-medium'
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500/50 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={currentAns}
                    onChange={(e) => {
                      const next = [...answers];
                      next[currentIdx] = e.target.value;
                      setAnswers(next);
                    }}
                    placeholder="Type your response..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] p-3 text-sm text-slate-900 dark:text-white"
                  />
                )}

                {activeQuiz.mode === 'practice' && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setPracticeChecked({ ...practiceChecked, [currentIdx]: true })}
                      className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Check Answer & Explanation
                    </button>
                    {showPracticeFeedback && (
                      <div className="mt-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] p-3 text-xs space-y-1">
                        <p className={isCorrect ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-600 dark:text-amber-300 font-semibold'}>
                          Expected Answer: {q.correctAnswer}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={currentIdx >= activeQuiz.questions.length - 1}
                      onClick={() => setCurrentIdx((i) => Math.min(activeQuiz.questions.length - 1, i + 1))}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={submitQuiz}
                    className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? 'Grading...' : 'Submit Assessment'}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
