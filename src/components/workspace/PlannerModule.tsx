import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Calendar as CalendarIcon, CheckCircle2, ListTodo, Plus, Sparkles, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { AssignmentItem, SubtaskItem } from '../../types/eduverse';

export function PlannerModule() {
  const { user } = useAuth();
  const [items, setItems] = useState<AssignmentItem[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'weekly' | 'calendar'>('list');

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [type, setType] = useState<'assignment' | 'exam' | 'project'>('assignment');
  const [instructions, setInstructions] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);

  const [selected, setSelected] = useState<AssignmentItem | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiGuidance, setAiGuidance] = useState('');
  const [error, setError] = useState('');

  const loadAssignments = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const snap = await getDocs(query(collection(db, 'assignments'), where('ownerId', '==', user.uid), limit(60)));
      const list = snap.docs
        .map((d) => d.data() as AssignmentItem)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      setItems(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'assignments');
    }
  }, [user]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !subject.trim()) return;
    setError('');
    const id = makeSafeId('asg');
    const newItem: AssignmentItem = {
      id,
      ownerId: user.uid,
      title: title.trim().slice(0, 200),
      subject: subject.trim().slice(0, 100),
      dueDate,
      priority,
      type,
      instructions: instructions.trim().slice(0, 8000),
      subtasks: [],
      attachmentName: attachmentName.trim().slice(0, 200),
      status: 'todo',
      reminderEnabled,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'assignments', id), newItem);
      setItems((prev) => [...prev, newItem].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
      setSelected(newItem);
      setTitle('');
      setInstructions('');
      setAttachmentName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `assignments/${id}`);
    }
  };

  const handleAiBreakdown = async (item: AssignmentItem) => {
    setAiLoading(true);
    setError('');
    try {
      const res = await apiPostJson<{
        guidance: string;
        subtasks: Array<{ title: string; estimatedMinutes: number }>;
      }>('/api/ai/assignment-plan', {
        title: item.title,
        subject: item.subject,
        dueDate: item.dueDate,
        instructions: item.instructions,
      });

      const generatedSubtasks: SubtaskItem[] = (res.subtasks || []).slice(0, 15).map((st, idx) => ({
        id: `st_${idx}_${Date.now()}`,
        title: String(st.title || '').slice(0, 160),
        completed: false,
        estimatedMinutes: Number(st.estimatedMinutes) || 30,
      }));

      await updateDoc(doc(db, 'assignments', item.id), {
        subtasks: generatedSubtasks,
        updatedAt: serverTimestamp(),
      });
      const updated = { ...item, subtasks: generatedSubtasks };
      setItems((prev) => prev.map((a) => (a.id === item.id ? updated : a)));
      setSelected(updated);
      setAiGuidance(res.guidance);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study breakdown.');
    } finally {
      setAiLoading(false);
    }
  };

  const toggleSubtask = async (item: AssignmentItem, subtaskId: string) => {
    const nextSubs = (item.subtasks || []).map((s) =>
      s.id === subtaskId ? { ...s, completed: !s.completed } : s,
    );
    try {
      await updateDoc(doc(db, 'assignments', item.id), {
        subtasks: nextSubs,
        updatedAt: serverTimestamp(),
      });
      const updated = { ...item, subtasks: nextSubs };
      setItems((prev) => prev.map((a) => (a.id === item.id ? updated : a)));
      if (selected?.id === item.id) setSelected(updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assignments/${item.id}`);
    }
  };

  const updateStatus = async (item: AssignmentItem, status: AssignmentItem['status']) => {
    try {
      await updateDoc(doc(db, 'assignments', item.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      const updated = { ...item, status };
      setItems((prev) => prev.map((a) => (a.id === item.id ? updated : a)));
      if (selected?.id === item.id) setSelected(updated);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `assignments/${item.id}`);
    }
  };

  const deleteAssignment = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'assignments', id));
      setItems((prev) => prev.filter((a) => a.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assignments/${id}`);
    }
  };

  const now = new Date();
  const weekAhead = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const todayIso = now.toISOString().slice(0, 10);
  const weeklyItems = items.filter((i) => i.dueDate >= todayIso && i.dueDate <= weekAhead);

  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Assignment & Academic Planner
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Organize deadlines, exams, and projects with AI milestone planning for your original academic work.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 self-start">
          {[
            { id: 'list', label: 'All Tasks', icon: ListTodo },
            { id: 'weekly', label: 'This Week', icon: Bell },
            { id: 'calendar', label: 'Month Calendar', icon: CalendarIcon },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as typeof viewMode)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === tab.id
                  ? 'bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Assignment or exam title"
            className="lg:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <input
            type="date"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white tabular-nums"
          />
          <div className="flex gap-2">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AssignmentItem['type'])}
              className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            >
              <option value="assignment">Assignment</option>
              <option value="exam">Exam</option>
              <option value="project">Project</option>
            </select>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as AssignmentItem['priority'])}
              className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <input
            type="text"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Instructions or rubric notes (optional)"
            className="lg:col-span-6 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={attachmentName}
            onChange={(e) => setAttachmentName(e.target.value)}
            placeholder="Reference file name (optional)"
            className="lg:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <label className="lg:col-span-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
            />
            Remind
          </label>
          <button
            type="submit"
            className="lg:col-span-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {viewMode === 'calendar' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
            {now.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
              const dayItems = items.filter((it) => it.dueDate === iso);
              return (
                <div
                  key={iso}
                  className="min-h-[82px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B16] p-2 space-y-1"
                >
                  <p className="font-mono text-xs text-slate-500 tabular-nums">{day}</p>
                  {dayItems.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setSelected(it)}
                      className="w-full text-left text-[11px] px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 truncate cursor-pointer"
                    >
                      {it.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              {viewMode === 'weekly' ? 'Due in Next 7 Days' : 'All Scheduled Work'}
            </h2>
            {(viewMode === 'weekly' ? weeklyItems : items).length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No tasks scheduled in this view.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(viewMode === 'weekly' ? weeklyItems : items).map((it) => (
                  <div
                    key={it.id}
                    onClick={() => setSelected(it)}
                    className={`rounded-lg border p-3.5 cursor-pointer flex items-start justify-between gap-3 ${
                      selected?.id === it.id
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${it.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {it.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {it.subject} · Due {it.dueDate} · Priority: {it.priority} · Status: {it.status.replace('_', ' ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteAssignment(it.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label="Delete assignment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-4">
            {!selected ? (
              <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                Select a task to manage subtasks, status, or run AI milestone breakdown.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selected.subject} · {selected.type} · Due {selected.dueDate}
                    </p>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                      {selected.title}
                    </h3>
                  </div>

                  <select
                    value={selected.status}
                    onChange={(e) => updateStatus(selected, e.target.value as AssignmentItem['status'])}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs font-medium text-slate-900 dark:text-white"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                {selected.instructions && (
                  <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#070B16] rounded-lg p-3 border border-slate-200 dark:border-slate-800">
                    {selected.instructions}
                  </div>
                )}

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleAiBreakdown(selected)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Creating Study Plan...' : 'Break Into Milestones & Explain'}
                </button>

                {aiGuidance && (
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {aiGuidance}
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">Actionable Milestones</h4>
                  {(selected.subtasks || []).length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Click &ldquo;Break Into Milestones &amp; Explain&rdquo; to generate step-by-step tasks.
                    </p>
                  ) : (
                    selected.subtasks.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleSubtask(selected, st.id)}
                        className="w-full text-left flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${st.completed ? 'text-emerald-500' : 'text-slate-400'}`}
                          />
                          <span className={st.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                            {st.title}
                          </span>
                        </span>
                        {st.estimatedMinutes && (
                          <span className="font-mono text-slate-400 tabular-nums shrink-0">{st.estimatedMinutes}m</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
