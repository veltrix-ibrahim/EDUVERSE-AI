import React, { useCallback, useEffect, useState } from 'react';
import { Download, Heart, Plus, RefreshCw, Save, Search, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiDownloadNoteExport, apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import { BLUEPRINT_LIMITS, type StudyDocument, type StudyNote } from '../../types/eduverse';

const NOTE_TYPES: { id: StudyNote['noteType']; label: string }[] = [
  { id: 'detailed', label: 'Detailed Notes' },
  { id: 'revision', label: 'Short Revision' },
  { id: 'summary', label: 'Chapter Summary' },
  { id: 'formula_sheet', label: 'Formula Sheet' },
  { id: 'comparison', label: 'Comparison Notes' },
];

export function NotesModule({ initialDocId = '' }: { initialDocId?: string }) {
  const { user, profile, logStudySession } = useAuth();
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [selected, setSelected] = useState<StudyNote | null>(null);
  const [search, setSearch] = useState('');

  const [genTitle, setGenTitle] = useState('');
  const [genSubject, setGenSubject] = useState('General Studies');
  const [genType, setGenType] = useState<StudyNote['noteType']>('detailed');
  const [genDocId, setGenDocId] = useState(initialDocId);
  const [genFolder, setGenFolder] = useState('General');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [notesSnap, docsSnap] = await Promise.all([
        getDocs(query(collection(db, 'notes'), where('ownerId', '==', user.uid), limit(50))),
        getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(40))),
      ]);
      const list = notesSnap.docs.map((d) => d.data() as StudyNote);
      setNotes(list);
      setDocs(docsSnap.docs.map((d) => d.data() as StudyDocument));
      if (list.length > 0 && !selected) setSelected(list[0]);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'notes');
    }
  }, [user, selected]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (initialDocId) setGenDocId(initialDocId);
  }, [initialDocId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const sourceDoc = docs.find((d) => d.id === genDocId);
    const topicTitle = genTitle.trim() || sourceDoc?.title || '';
    if (!topicTitle) {
      setError('Enter a topic/title or select a source document.');
      return;
    }

    setError('');
    setGenerating(true);
    try {
      const res = await apiPostJson<{ content: string }>('/api/ai/notes', {
        topicOrTitle: topicTitle,
        subject: sourceDoc?.subject || genSubject,
        noteType: genType,
        sourceText: sourceDoc?.extractedText || sourceDoc?.summary || '',
        language: profile?.preferredLanguage || 'English',
      });

      const noteId = makeSafeId('note');
      const newNote: StudyNote = {
        id: noteId,
        ownerId: user.uid,
        documentId: sourceDoc?.id || '',
        title: topicTitle.slice(0, 200),
        noteType: genType,
        subject: (sourceDoc?.subject || genSubject).slice(0, 100),
        folder: (genFolder.trim() || 'General').slice(0, 80),
        favorite: false,
        content: res.content.slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'notes', noteId), newNote);
      await logStudySession('Smart Notes', newNote.subject, 5, `Generated ${newNote.noteType} notes: ${newNote.title}`);
      setNotes((prev) => [newNote, ...prev]);
      setSelected(newNote);
      setGenTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'notes', selected.id), {
        title: selected.title.slice(0, 200),
        subject: selected.subject.slice(0, 100),
        folder: selected.folder.slice(0, 80),
        favorite: selected.favorite,
        content: selected.content.slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX),
        updatedAt: serverTimestamp(),
      });
      setNotes((prev) => prev.map((n) => (n.id === selected.id ? selected : n)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notes/${selected.id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerate = async () => {
    if (!selected) return;
    setGenerating(true);
    setError('');
    try {
      const sourceDoc = docs.find((d) => d.id === selected.documentId);
      const res = await apiPostJson<{ content: string }>('/api/ai/notes', {
        topicOrTitle: selected.title,
        subject: selected.subject,
        noteType: selected.noteType,
        sourceText: sourceDoc?.extractedText || sourceDoc?.summary || '',
        language: profile?.preferredLanguage || 'English',
      });
      const updated = { ...selected, content: res.content.slice(0, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX) };
      setSelected(updated);
      await updateDoc(doc(db, 'notes', selected.id), {
        content: updated.content,
        updatedAt: serverTimestamp(),
      });
      setNotes((prev) => prev.map((n) => (n.id === selected.id ? updated : n)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate note.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    try {
      await deleteDoc(doc(db, 'notes', noteId));
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      if (selected?.id === noteId) setSelected(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notes/${noteId}`);
    }
  };

  const handleExport = async (format: 'pdf' | 'docx' | 'txt') => {
    if (!selected) return;
    setExporting(format);
    setError('');
    try {
      await apiDownloadNoteExport(selected.title, selected.subject, selected.content, format);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.subject.toLowerCase().includes(search.toLowerCase()) ||
      n.folder.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Smart Notes & Knowledge Organization
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Generate structured notes, formula sheets, and comparison tables — edit freely and export to PDF, DOCX, or TXT.
        </p>
      </div>

      {/* Generator Bar */}
      <form
        onSubmit={handleGenerate}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={genTitle}
          onChange={(e) => setGenTitle(e.target.value)}
          placeholder="Topic or note title (or pick a document)"
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={genSubject}
          onChange={(e) => setGenSubject(e.target.value)}
          placeholder="Subject"
          className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <select
          value={genType}
          onChange={(e) => setGenType(e.target.value as StudyNote['noteType'])}
          className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        >
          {NOTE_TYPES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        <select
          value={genDocId}
          onChange={(e) => setGenDocId(e.target.value)}
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        >
          <option value="">No document (generate from topic)</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>From: {d.title}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={generating}
          className="md:col-span-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {generating ? 'Generating...' : 'Generate Note'}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No notes saved yet.</p>
            ) : (
              filtered.map((n) => (
                <div
                  key={n.id}
                  onClick={() => setSelected(n)}
                  className={`rounded-lg border p-3 cursor-pointer ${
                    selected?.id === n.id
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{n.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {n.subject} · {n.noteType.replace('_', ' ')} · {n.folder}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(n.id);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-4">
          {!selected ? (
            <div className="py-20 text-center text-sm text-slate-500 dark:text-slate-400">
              Select or generate a study note to edit and export.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                  <input
                    type="text"
                    value={selected.title}
                    onChange={(e) => setSelected({ ...selected, title: e.target.value })}
                    className="font-display text-lg font-bold bg-transparent border-b border-transparent focus:border-indigo-500 text-slate-950 dark:text-white focus:outline-none flex-1 min-w-[180px]"
                  />
                  <input
                    type="text"
                    value={selected.folder}
                    onChange={(e) => setSelected({ ...selected, folder: e.target.value })}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-700 dark:text-slate-300 w-28"
                    placeholder="Folder"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected({ ...selected, favorite: !selected.favorite })}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    aria-label="Favorite note"
                  >
                    <Heart className={`w-4 h-4 ${selected.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                  </button>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleRegenerate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>

              <textarea
                value={selected.content}
                onChange={(e) => setSelected({ ...selected, content: e.target.value })}
                rows={18}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B16] p-4 text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Export professionally formatted study material:
                </span>
                <div className="flex items-center gap-2">
                  {(['pdf', 'docx', 'txt'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => handleExport(fmt)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-indigo-500 text-xs font-medium text-slate-700 dark:text-slate-200 uppercase cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exporting === fmt ? `Exporting...` : fmt}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
