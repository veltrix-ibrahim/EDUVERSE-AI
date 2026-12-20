import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Microscope, Plus, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { ResearchProject, ResearchSource, StudyDocument } from '../../types/eduverse';

export function ResearchModule() {
  const { user, logStudySession } = useAuth();
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [selected, setSelected] = useState<ResearchProject | null>(null);

  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [docId, setDocId] = useState('');
  const [discoverExternal, setDiscoverExternal] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [projSnap, docSnap] = await Promise.all([
        getDocs(query(collection(db, 'researchProjects'), where('ownerId', '==', user.uid), limit(30))),
        getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(30))),
      ]);
      const list = projSnap.docs.map((d) => d.data() as ResearchProject);
      setProjects(list);
      setDocs(docSnap.docs.map((d) => d.data() as StudyDocument));
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'researchProjects');
    }
  }, [user, selected]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const sourceDoc = docs.find((d) => d.id === docId);
    if (!topic.trim() && !question.trim() && !sourceDoc) {
      setError('Enter a research topic, question, or select an uploaded research paper.');
      return;
    }

    setError('');
    setAnalyzing(true);
    try {
      const res = await apiPostJson<{ analysis: string; sources: ResearchSource[] }>('/api/ai/research', {
        topic: topic.trim() || sourceDoc?.title || '',
        researchQuestion: question.trim(),
        paperText: sourceDoc?.extractedText || sourceDoc?.summary || '',
        discoverExternal,
      });

      const id = makeSafeId('res');
      const proj: ResearchProject = {
        id,
        ownerId: user.uid,
        title: (topic.trim() || sourceDoc?.title || 'Research Analysis').slice(0, 200),
        researchQuestion: (question.trim() || 'Exploratory literature synthesis').slice(0, 1000),
        summary: res.analysis.slice(0, 14500),
        gaps: [],
        methodology: '',
        outline: '',
        citations: (res.sources || []).map((s) => `${s.title} (${s.url})`).slice(0, 40),
        sources: (res.sources || []).slice(0, 20),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'researchProjects', id), proj);
      await logStudySession('Research Assistant', proj.title, 6, `Analyzed research: ${proj.title}`);
      setProjects((prev) => [proj, ...prev]);
      setSelected(proj);
      setTopic('');
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Research analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'researchProjects', id));
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (selected?.id === id) setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `researchProjects/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Research Assistant</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Analyze uploaded PDFs, develop research questions, identify gaps, and discover grounded external sources without fabricated citations.
        </p>
      </div>

      <form
        onSubmit={handleAnalyze}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Research topic or paper title"
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Research question (optional)"
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          />
          <select
            value={docId}
            onChange={(e) => setDocId(e.target.value)}
            className="md:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
          >
            <option value="">Discover external academic literature</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>Analyze uploaded paper: {d.title}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={discoverExternal}
              onChange={(e) => setDiscoverExternal(e.target.checked)}
              disabled={Boolean(docId)}
            />
            Retrieve real external sources via Search Grounding (when no PDF is attached)
          </label>
          <button
            type="submit"
            disabled={analyzing}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {analyzing ? 'Synthesizing...' : 'Run Research Analysis'}
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Research Projects</h2>
          {projects.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No research projects yet.</p>
          ) : (
            projects.map((p) => (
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
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{p.researchQuestion}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  aria-label="Delete research project"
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
              <Microscope className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm">Run a literature synthesis or select a research project to review outlines and citations.</p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">{selected.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Research Question: {selected.researchQuestion}
                </p>
              </div>

              {selected.sources && selected.sources.length > 0 && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Retrieved External Sources (Verified Links)
                  </p>
                  <ul className="space-y-1.5">
                    {selected.sources.map((src, i) => (
                      <li key={i} className="text-xs">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-300 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          {src.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {selected.summary}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
