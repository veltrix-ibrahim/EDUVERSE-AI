import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Search, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import type { ScholarshipOpportunity } from '../../types/eduverse';

export function ScholarshipsModule() {
  const { user, profile } = useAuth();
  const [saved, setSaved] = useState<ScholarshipOpportunity[]>([]);
  const [results, setResults] = useState<ScholarshipOpportunity[]>([]);
  const [verifiedLinks, setVerifiedLinks] = useState<Array<{ title: string; url: string }>>([]);

  const [queryText, setQueryText] = useState('');
  const [country, setCountry] = useState('');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || '');
  const [fieldOfStudy, setFieldOfStudy] = useState(profile?.fieldOfStudy || '');
  const [fundingType, setFundingType] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const loadSaved = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const snap = await getDocs(query(collection(db, 'savedScholarships'), where('ownerId', '==', user.uid), limit(40)));
      setSaved(snap.docs.map((d) => d.data() as ScholarshipOpportunity));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'savedScholarships');
    }
  }, [user]);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSearching(true);
    try {
      const res = await apiPostJson<{
        scholarships: Omit<ScholarshipOpportunity, 'id'>[];
        verifiedLinks: Array<{ title: string; url: string }>;
      }>('/api/ai/scholarships', {
        query: queryText,
        country,
        educationLevel,
        fieldOfStudy,
        fundingType,
      });

      setResults(
        (res.scholarships || []).map((s, idx) => ({
          ...s,
          id: `res_${idx}_${Date.now()}`,
          applicationStatus: 'saved',
        })),
      );
      setVerifiedLinks(res.verifiedLinks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search scholarships.');
    } finally {
      setSearching(false);
    }
  };

  const handleSave = async (item: ScholarshipOpportunity) => {
    if (!user) return;
    const id = makeSafeId('sch');
    const record: ScholarshipOpportunity = {
      ...item,
      id,
      ownerId: user.uid,
      applicationStatus: 'saved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'savedScholarships', id), record);
      setSaved((prev) => [record, ...prev]);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `savedScholarships/${id}`);
    }
  };

  const handleStatusChange = async (id: string, applicationStatus: ScholarshipOpportunity['applicationStatus']) => {
    try {
      await updateDoc(doc(db, 'savedScholarships', id), {
        applicationStatus,
        updatedAt: serverTimestamp(),
      });
      setSaved((prev) => prev.map((s) => (s.id === id ? { ...s, applicationStatus } : s)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `savedScholarships/${id}`);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'savedScholarships', id));
      setSaved((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `savedScholarships/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">Global Scholarship Finder</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Discover scholarships across countries and funding types using grounded live search. Unverified items are explicitly flagged.
        </p>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="University or scholarship keyword"
          className="lg:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          placeholder="Country (e.g., Germany, UK, USA)"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={educationLevel}
          onChange={(e) => setEducationLevel(e.target.value)}
          placeholder="Degree level"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={fundingType}
          onChange={(e) => setFundingType(e.target.value)}
          placeholder="Funding (Full / Partial)"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={searching}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Search className="w-3.5 h-3.5" />
          {searching ? 'Searching...' : 'Search Official Portals'}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      {verifiedLinks.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Retrieved Official Source Links</p>
          <div className="flex flex-wrap gap-3">
            {verifiedLinks.map((lnk, i) => (
              <a
                key={i}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <ExternalLink className="w-3 h-3" /> {lnk.title}
              </a>
            ))}
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">Search Results</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.provider} · {item.country} · {item.educationLevel}
                    </p>
                    <h3 className="font-display text-base font-bold text-slate-950 dark:text-white mt-0.5">{item.name}</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs shrink-0">
                    {item.verifiedStatus === 'verified_source' ? (
                      <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified URL
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-300 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5" /> Unverified
                      </span>
                    )}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Funding:</strong> {item.fundingDetails}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Eligibility:</strong> {item.eligibility}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Deadline: {item.deadline} · Last checked: {item.lastVerifiedDate}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {item.officialUrl ? (
                    <a
                      href={item.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Official Portal
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">No direct URL verified</span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleSave(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" /> Save & Track
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Applications */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-950 dark:text-white">Saved Opportunities & Tracker</h2>
        {saved.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search above and save scholarships to track deadlines, required documents, and application progress.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {saved.map((s) => (
              <div key={s.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{s.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {s.provider} · {s.country} · Deadline: {s.deadline} · {s.verifiedStatus === 'verified_source' ? 'Verified' : 'Unverified'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={s.applicationStatus}
                    onChange={(e) => handleStatusChange(s.id, e.target.value as ScholarshipOpportunity['applicationStatus'])}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
                  >
                    <option value="saved">Saved</option>
                    <option value="preparing">Preparing Docs</option>
                    <option value="applied">Applied</option>
                    <option value="awarded">Awarded</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label="Remove scholarship"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
