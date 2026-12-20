import React, { useEffect, useState } from 'react';
import { FolderOpen, Search, Star, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { WorkspaceSection } from '../../types/eduverse';

interface LibraryEntry {
  id: string;
  collectionName: string;
  category: string;
  title: string;
  subtitle: string;
  folder: string;
  favorite: boolean;
  nav: WorkspaceSection;
}

export function LibraryModule({ onNavigate }: { onNavigate: (section: WorkspaceSection) => void }) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.emailVerified) return;
    let active = true;

    async function loadLibrary() {
      setLoading(true);
      const uid = user!.uid;
      try {
        const [dSnap, nSnap, rSnap, qSnap, fSnap, aSnap, sSnap, cSnap] = await Promise.all([
          getDocs(query(collection(db, 'documents'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'notes'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'researchProjects'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'quizzes'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'flashcardDecks'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'assignments'), where('ownerId', '==', uid), limit(30))),
          getDocs(query(collection(db, 'savedScholarships'), where('ownerId', '==', uid), limit(20))),
          getDocs(query(collection(db, 'careerPlans'), where('ownerId', '==', uid), limit(20))),
        ]);

        if (!active) return;
        const all: LibraryEntry[] = [
          ...dSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'documents', category: 'Documents', title: d.title, subtitle: d.subject, folder: d.folder || 'General', favorite: Boolean(d.favorite), nav: 'documents' as const };
          }),
          ...nSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'notes', category: 'Notes', title: d.title, subtitle: d.subject, folder: d.folder || 'General', favorite: Boolean(d.favorite), nav: 'notes' as const };
          }),
          ...rSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'researchProjects', category: 'Research', title: d.title, subtitle: d.researchQuestion, folder: 'Research', favorite: false, nav: 'research' as const };
          }),
          ...qSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'quizzes', category: 'Quizzes', title: d.title, subtitle: `${d.status} · ${d.score}%`, folder: 'Assessments', favorite: false, nav: 'quizzes' as const };
          }),
          ...fSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'flashcardDecks', category: 'Flashcards', title: d.title, subtitle: `${d.cardCount} cards`, folder: 'Revision', favorite: false, nav: 'flashcards' as const };
          }),
          ...aSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'assignments', category: 'Assignments', title: d.title, subtitle: `Due ${d.dueDate}`, folder: 'Planner', favorite: false, nav: 'planner' as const };
          }),
          ...sSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'savedScholarships', category: 'Scholarships', title: d.name, subtitle: `${d.country} · ${d.applicationStatus}`, folder: 'Opportunities', favorite: false, nav: 'scholarships' as const };
          }),
          ...cSnap.docs.map((x) => {
            const d = x.data();
            return { id: d.id, collectionName: 'careerPlans', category: 'Roadmaps', title: d.title, subtitle: d.category, folder: 'Career & Skills', favorite: false, nav: d.type === 'skill_path' ? ('skills' as const) : ('career' as const) };
          }),
        ];
        setEntries(all);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'library');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadLibrary();
    return () => {
      active = false;
    };
  }, [user]);

  const handleDelete = async (entry: LibraryEntry) => {
    try {
      await deleteDoc(doc(db, entry.collectionName, entry.id));
      setEntries((prev) => prev.filter((e) => !(e.id === entry.id && e.collectionName === entry.collectionName)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${entry.collectionName}/${entry.id}`);
    }
  };

  const categories = ['All', 'Documents', 'Notes', 'Research', 'Quizzes', 'Flashcards', 'Assignments', 'Scholarships', 'Roadmaps'];
  const filtered = entries.filter((e) => {
    if (categoryFilter !== 'All' && e.category !== categoryFilter) return false;
    if (onlyFavorites && !e.favorite) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return e.title.toLowerCase().includes(q) || e.subtitle.toLowerCase().includes(q) || e.folder.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Personal Student Library</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Centralized repository across all your documents, notes, research papers, quizzes, decks, assignments, and saved awards.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search across your entire academic library..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
              onlyFavorites
                ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Star className="w-3.5 h-3.5" /> Favorites Only
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] divide-y divide-slate-200 dark:divide-slate-800">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading library...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2 text-slate-500 dark:text-slate-400">
            <FolderOpen className="w-7 h-7 mx-auto opacity-60" />
            <p className="text-sm">No matching library resources found.</p>
          </div>
        ) : (
          filtered.map((item) => (
            <div key={`${item.collectionName}_${item.id}`} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onNavigate(item.nav)}
                className="text-left min-w-0 flex-1 cursor-pointer"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {item.category} · {item.folder} · {item.subtitle}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(item)}
                className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                aria-label="Delete item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
