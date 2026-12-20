import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Compass, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { CareerMilestone, CareerPlan, CareerResource } from '../../types/eduverse';

const SKILL_CATEGORIES = [
  'Programming',
  'Web Development',
  'Artificial Intelligence',
  'Data Science',
  'Mathematics',
  'Communication',
  'Business',
  'Design',
  'Research',
  'Professional Development',
];

export function CareerSkillsModule({ mode }: { mode: 'career' | 'skills' }) {
  const { user, profile, logStudySession } = useAuth();
  const [plans, setPlans] = useState<CareerPlan[]>([]);
  const [selected, setSelected] = useState<CareerPlan | null>(null);

  const [target, setTarget] = useState('');
  const [category, setCategory] = useState(SKILL_CATEGORIES[0]);
  const [level, setLevel] = useState('Beginner');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const planType: CareerPlan['type'] = mode === 'skills' ? 'skill_path' : 'career_roadmap';

  const loadPlans = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const snap = await getDocs(query(collection(db, 'careerPlans'), where('ownerId', '==', user.uid), limit(30)));
      const list = snap.docs
        .map((d) => d.data() as CareerPlan)
        .filter((p) => p.type === planType);
      setPlans(list);
      if (list.length > 0) setSelected(list[0]);
      else setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'careerPlans');
    }
  }, [user, planType]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setCreating(true);
    try {
      const res = await apiPostJson<{
        title: string;
        summary: string;
        milestones: CareerMilestone[];
        resources: CareerResource[];
      }>('/api/ai/career-skill', {
        mode: planType,
        target: target.trim() || category,
        category,
        currentLevel: level,
        interests: (profile?.academicInterests || []).join(', '),
      });

      const id = makeSafeId('plan');
      const newPlan: CareerPlan = {
        id,
        ownerId: user.uid,
        type: planType,
        title: res.title.slice(0, 200),
        category: category.slice(0, 100),
        level: level.slice(0, 60),
        summary: res.summary.slice(0, 5800),
        milestones: (res.milestones || []).slice(0, 20),
        completedMilestones: [],
        resources: (res.resources || []).slice(0, 15),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'careerPlans', id), newPlan);
      await logStudySession(mode === 'skills' ? 'Skill Development' : 'Career Guidance', category, 5, `Created plan: ${newPlan.title}`);
      setPlans((prev) => [newPlan, ...prev]);
      setSelected(newPlan);
      setTarget('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate roadmap.');
    } finally {
      setCreating(false);
    }
  };

  const toggleMilestone = async (plan: CareerPlan, milestoneId: string) => {
    const exists = plan.completedMilestones.includes(milestoneId);
    const next = exists
      ? plan.completedMilestones.filter((m) => m !== milestoneId)
      : [...plan.completedMilestones, milestoneId];

    try {
      await updateDoc(doc(db, 'careerPlans', plan.id), {
        completedMilestones: next,
        updatedAt: serverTimestamp(),
      });
      const updated = { ...plan, completedMilestones: next };
      setPlans((prev) => prev.map((p) => (p.id === plan.id ? updated : p)));
      if (selected?.id === plan.id) setSelected(updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `careerPlans/${plan.id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'careerPlans', id));
      setPlans((prev) => prev.filter((p) => p.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `careerPlans/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          {mode === 'skills' ? 'Skill Development Center' : 'Career Guidance Center'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {mode === 'skills'
            ? 'Structured beginner-to-advanced learning paths with real practice projects and open educational providers.'
            : 'Explore career paths, portfolio strategies, and interview preparation. Guidance is educational and does not guarantee employment or salaries.'}
        </p>
      </div>

      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder={mode === 'skills' ? 'Target skill (e.g., Full-Stack React, Linear Algebra)' : 'Target career role (e.g., Machine Learning Engineer)'}
          className="md:col-span-5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        >
          {SKILL_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        >
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
        </select>
        <button
          type="submit"
          disabled={creating}
          className="md:col-span-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {creating ? 'Building...' : 'Build Plan'}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Saved Paths</h2>
          {plans.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No plans generated yet.</p>
          ) : (
            plans.map((p) => (
              <div
                key={p.id}
                onClick={() => setSelected(p)}
                className={`rounded-lg border p-3 cursor-pointer flex items-start justify-between gap-2 ${
                  selected?.id === p.id
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{p.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {p.category} · {p.completedMilestones.length}/{p.milestones.length} done
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  aria-label="Delete plan"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6">
          {!selected ? (
            <div className="py-20 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <Compass className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm">Generate a personalized roadmap above to track milestones and portfolio projects.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selected.category} · {selected.level}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-0.5">{selected.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{selected.summary}</p>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Progressive Milestones</h3>
                {selected.milestones.map((m) => {
                  const done = selected.completedMilestones.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      onClick={() => toggleMilestone(selected, m.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B16] p-4 cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                          <CheckCircle2 className={`w-4 h-4 shrink-0 ${done ? 'text-emerald-500' : 'text-slate-400'}`} />
                          {m.title}
                        </span>
                        <span className="text-xs text-indigo-600 dark:text-indigo-400">{m.stage}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{m.description}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Project / Practice: {m.projectIdea}
                      </p>
                    </div>
                  );
                })}
              </div>

              {selected.resources && selected.resources.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    External Educational Providers
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selected.resources.map((r, i) => (
                      <a
                        key={i}
                        href={r.url.startsWith('http') ? r.url : `https://www.google.com/search?q=${encodeURIComponent(r.title)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2 hover:border-indigo-500/60"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">{r.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.provider}</p>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
