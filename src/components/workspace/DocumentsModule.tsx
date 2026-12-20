import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  FileText,
  Folder,
  Heart,
  Layers,
  MessageSquare,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiUploadDocument } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import { BLUEPRINT_LIMITS, type StudyDocument, type WorkspaceSection } from '../../types/eduverse';

interface DocumentsModuleProps {
  onNavigate: (section: WorkspaceSection, payload?: { docId?: string }) => void;
}

interface ExtractResponse {
  extractedText: string;
  extractionStatus: 'complete' | 'partial' | 'failed';
  extractionNote: string;
  subject: string;
  topics: string[];
  subtopics: string[];
  definitions: string[];
  formulas: string[];
  keyPoints: string[];
  summary: string;
}

const ACCEPTED_EXT = ['pdf', 'docx', 'pptx', 'txt', 'md', 'png', 'jpg', 'jpeg'];

export function DocumentsModule({ onNavigate }: DocumentsModuleProps) {
  const { user, logStudySession } = useAuth();
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<StudyDocument | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [folderInput, setFolderInput] = useState('General');

  const fetchDocs = useCallback(async () => {
    if (!user?.emailVerified) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(50)));
      const list = snap.docs.map((d) => d.data() as StudyDocument);
      setDocs(list);
      if (list.length > 0 && !selectedDoc) {
        setSelectedDoc(list[0]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'documents');
    } finally {
      setLoading(false);
    }
  }, [user, selectedDoc]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const handleFile = async (file: File) => {
    if (!user) return;
    setError('');

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ACCEPTED_EXT.includes(ext)) {
      setError(`Unsupported format ".${ext}". Supported: PDF, DOCX, PPTX, TXT, PNG, JPG, JPEG.`);
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('File exceeds 15 MB upload limit.');
      return;
    }

    setUploading(true);
    try {
      const extracted = await apiUploadDocument<ExtractResponse>(file);
      const docId = makeSafeId('doc');
      const title = file.name.replace(/\.[^.]+$/, '').slice(0, BLUEPRINT_LIMITS.DOC_TITLE_MAX) || file.name;

      const record: StudyDocument = {
        id: docId,
        ownerId: user.uid,
        title,
        fileName: file.name.slice(0, 200),
        fileType: ext.slice(0, 25),
        fileSize: file.size,
        folder: (folderInput.trim() || 'General').slice(0, 80),
        favorite: false,
        subject: (extracted.subject || 'General Studies').slice(0, 100),
        topics: (extracted.topics || []).slice(0, 20),
        subtopics: (extracted.subtopics || []).slice(0, 30),
        definitions: (extracted.definitions || []).slice(0, 30),
        formulas: (extracted.formulas || []).slice(0, 30),
        keyPoints: (extracted.keyPoints || []).slice(0, 30),
        summary: (extracted.summary || '').slice(0, BLUEPRINT_LIMITS.SUMMARY_MAX),
        extractedText: (extracted.extractedText || '').slice(0, BLUEPRINT_LIMITS.EXTRACTED_TEXT_MAX),
        extractionStatus: extracted.extractionStatus,
        extractionNote: (extracted.extractionNote || '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'documents', docId), record);
      await logStudySession('Smart Document Intelligence', record.subject, 5, `Processed "${record.title}"`);
      setDocs((prev) => [record, ...prev]);
      setSelectedDoc(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process document.');
    } finally {
      setUploading(false);
    }
  };

  const toggleFavorite = async (item: StudyDocument) => {
    try {
      await updateDoc(doc(db, 'documents', item.id), {
        favorite: !item.favorite,
        updatedAt: serverTimestamp(),
      });
      setDocs((prev) => prev.map((d) => (d.id === item.id ? { ...d, favorite: !d.favorite } : d)));
      if (selectedDoc?.id === item.id) {
        setSelectedDoc({ ...item, favorite: !item.favorite });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `documents/${item.id}`);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await deleteDoc(doc(db, 'documents', docId));
      setDocs((prev) => prev.filter((d) => d.id !== docId));
      if (selectedDoc?.id === docId) setSelectedDoc(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `documents/${docId}`);
    }
  };

  const filtered = docs.filter(
    (d) =>
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.folder.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            Smart Document Intelligence
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Upload PDF, DOCX, PPTX, TXT, PNG, or JPG study materials to extract topics, formulas, definitions, and summaries.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Folder className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={folderInput}
            onChange={(e) => setFolderInput(e.target.value)}
            placeholder="Target folder"
            maxLength={80}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs text-slate-900 dark:text-white w-36"
          />
        </div>
      </div>

      {/* Drag and Drop Uploader */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
          dragActive
            ? 'border-indigo-500 bg-indigo-500/10'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326]'
        }`}
      >
        <Upload className="w-7 h-7 mx-auto text-indigo-500 mb-2" />
        <p className="text-sm font-medium text-slate-900 dark:text-white">
          {uploading ? 'Extracting text and running AI structural analysis...' : 'Drag and drop study material here, or browse'}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Supports PDF (text & scanned OCR), DOCX, PPTX, TXT, PNG, JPG, JPEG up to 15 MB
        </p>
        <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer">
          <input
            type="file"
            accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />
          {uploading ? 'Processing Document...' : 'Select File'}
        </label>
        {error && <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>

      {/* Document Library + Inspector Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter documents by title, subject, or folder..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
            />
          </div>

          {loading ? (
            <div className="space-y-2">
              <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No uploaded documents match your filter.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedDoc(item)}
                  className={`rounded-lg border p-3.5 cursor-pointer transition-colors ${
                    selectedDoc?.id === item.id
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.subject} · {item.folder} · {item.fileType.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(item);
                        }}
                        aria-label="Toggle favorite"
                        className="p-1.5 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Heart className={`w-3.5 h-3.5 ${item.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(item.id);
                        }}
                        aria-label="Delete document"
                        className="p-1.5 rounded hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Selected Document Breakdown */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6">
          {!selectedDoc ? (
            <div className="py-20 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <FileText className="w-8 h-8 mx-auto opacity-60" />
              <p className="text-sm">Select or upload a document to inspect extracted concepts, formulas, and study tools.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{selectedDoc.subject}</span>
                    <span>·</span>
                    <span>{selectedDoc.fileName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      {selectedDoc.extractionStatus === 'complete' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                      )}
                      {selectedDoc.extractionStatus}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1">
                    {selectedDoc.title}
                  </h2>
                  {selectedDoc.extractionNote && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{selectedDoc.extractionNote}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('tutor', { docId: selectedDoc.id })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Ask Tutor
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('notes', { docId: selectedDoc.id })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Generate Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quizzes', { docId: selectedDoc.id })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" /> Practice Quiz
                  </button>
                </div>
              </div>

              <div className="space-y-4 text-sm">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white mb-1">Executive Summary</h3>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {selectedDoc.summary || 'No summary extracted.'}
                  </p>
                </div>

                {selectedDoc.topics?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-1.5">Topics & Subtopics</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {[...selectedDoc.topics, ...(selectedDoc.subtopics || [])].join(' · ')}
                    </p>
                  </div>
                )}

                {selectedDoc.definitions?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-1.5">Key Definitions</h3>
                    <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                      {selectedDoc.definitions.map((def, i) => (
                        <li key={i}>{def}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {selectedDoc.formulas?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-1.5">Extracted Formulas</h3>
                    <div className="space-y-1.5 font-mono text-xs bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 rounded-lg p-3">
                      {selectedDoc.formulas.map((f, i) => (
                        <div key={i}>{f}</div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedDoc.keyPoints?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-slate-900 dark:text-white mb-1.5">Key Study Points</h3>
                    <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-300">
                      {selectedDoc.keyPoints.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
