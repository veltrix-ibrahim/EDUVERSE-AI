import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Mic, MicOff, Plus, Send, Volume2, VolumeX } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, serverTimestamp, setDoc, where, doc } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type Conversation,
  type ConversationMessage,
  type ExplanationLevel,
  type StudyDocument,
} from '../../types/eduverse';

interface AiTutorModuleProps {
  mode: 'tutor' | 'stem';
  initialPrompt?: string;
  initialDocId?: string;
}

const LANGUAGES = ['English', 'Urdu', 'Roman Urdu', 'Hindi', 'Arabic', 'Spanish', 'French'];
const LEVELS: { id: ExplanationLevel; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'university', label: 'University' },
];

const STEM_SUBJECTS = [
  'Algebra',
  'Calculus',
  'Statistics',
  'Linear Algebra',
  'Geometry',
  'Physics',
  'Chemistry',
  'Biology',
];

export function AiTutorModule({ mode, initialPrompt = '', initialDocId = '' }: AiTutorModuleProps) {
  const { user, profile, logStudySession } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);

  const [selectedDocId, setSelectedDocId] = useState(initialDocId);
  const [level, setLevel] = useState<ExplanationLevel>('intermediate');
  const [language, setLanguage] = useState(profile?.preferredLanguage || 'English');
  const [stemSubject, setStemSubject] = useState('Calculus');
  const [input, setInput] = useState(initialPrompt);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const loadSidebarData = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [convSnap, docSnap] = await Promise.all([
        getDocs(query(collection(db, 'conversations'), where('ownerId', '==', user.uid), limit(25))),
        getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(40))),
      ]);
      const convList = convSnap.docs
        .map((d) => d.data() as Conversation)
        .filter((c) => c.mode === mode);
      setConversations(convList);
      setDocuments(docSnap.docs.map((d) => d.data() as StudyDocument));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'conversations');
    }
  }, [user, mode]);

  useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

  useEffect(() => {
    if (initialDocId) setSelectedDocId(initialDocId);
  }, [initialDocId]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  const loadMessages = useCallback(
    async (convId: string) => {
      if (!convId || !user?.emailVerified) return;
      try {
        const snap = await getDocs(
          query(collection(db, 'conversations', convId, 'messages'), orderBy('createdAt', 'asc'), limit(60)),
        );
        setMessages(snap.docs.map((d) => d.data() as ConversationMessage));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `conversations/${convId}/messages`);
      }
    },
    [user],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startNewThread = () => {
    setActiveConvId('');
    setMessages([]);
    setError('');
  };

  const handleSpeak = (msgId: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[#*`]/g, ''));
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Speech-to-Text is not supported in this browser.');
      return;
    }
    if (listening) return;

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = language === 'Urdu' ? 'ur-PK' : language === 'Hindi' ? 'hi-IN' : 'en-US';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !input.trim() || sending) return;

    const promptText = input.trim().slice(0, 4000);
    setInput('');
    setError('');
    setSending(true);

    try {
      let convId = activeConvId;
      if (!convId) {
        convId = makeSafeId('conv');
        const newConv: Conversation = {
          id: convId,
          ownerId: user.uid,
          title: promptText.slice(0, 80),
          mode,
          level,
          language,
          documentId: selectedDocId || '',
          subject: mode === 'stem' ? stemSubject : 'General Studies',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'conversations', convId), newConv);
        setActiveConvId(convId);
        setConversations((prev) => [newConv, ...prev]);
      }

      const userMsgId = makeSafeId('msg');
      const userMsg: ConversationMessage = {
        id: userMsgId,
        ownerId: user.uid,
        conversationId: convId,
        role: 'user',
        content: promptText.slice(0, BLUEPRINT_LIMITS.MESSAGE_MAX),
        sources: [],
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'conversations', convId, 'messages', userMsgId), userMsg);
      const updatedHistory = [...messages, userMsg];
      setMessages(updatedHistory);

      const attachedDoc = documents.find((d) => d.id === selectedDocId);
      const effectivePrompt =
        mode === 'stem'
          ? `[STEM Subject: ${stemSubject}] Solve and explain step-by-step with clear formulas and conceptual checks: ${promptText}`
          : promptText;

      const res = await apiPostJson<{ reply: string; sources: string[] }>('/api/ai/tutor', {
        message: effectivePrompt,
        history: updatedHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        mode,
        level,
        language,
        documentContext: attachedDoc?.extractedText || attachedDoc?.summary || '',
        documentTitle: attachedDoc?.title || '',
        simpleLanguage: Boolean(profile?.accessibility?.simpleLanguage),
      });

      const assistantMsgId = makeSafeId('msg');
      const assistantMsg: ConversationMessage = {
        id: assistantMsgId,
        ownerId: user.uid,
        conversationId: convId,
        role: 'assistant',
        content: res.reply.slice(0, BLUEPRINT_LIMITS.MESSAGE_MAX),
        sources: (res.sources || []).slice(0, 10),
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'conversations', convId, 'messages', assistantMsgId), assistantMsg);
      setMessages((prev) => [...prev, assistantMsg]);

      await logStudySession(
        mode === 'stem' ? 'Math & Science Lab' : 'AI Personal Tutor',
        mode === 'stem' ? stemSubject : attachedDoc?.subject || 'General',
        4,
        `Studied: ${promptText.slice(0, 75)}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {mode === 'stem' ? 'Mathematics & Science Assistant' : 'AI Personal Tutor'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === 'stem'
              ? 'Step-by-step equation derivations, scientific comparisons, and concept verification.'
              : 'Guided explanations, document-grounded Q&A, and multilingual academic coaching.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'stem' && (
            <select
              value={stemSubject}
              onChange={(e) => setStemSubject(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs font-medium text-slate-900 dark:text-white"
            >
              {STEM_SUBJECTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}

          <select
            value={level}
            onChange={(e) => setLevel(e.target.value as ExplanationLevel)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs font-medium text-slate-900 dark:text-white"
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>Level: {l.label}</option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs font-medium text-slate-900 dark:text-white"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1326] text-xs font-medium text-slate-900 dark:text-white max-w-[200px]"
          >
            <option value="">No document attached</option>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                Doc: {d.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Thread History */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-3">
          <button
            type="button"
            onClick={startNewThread}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Session
          </button>

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">No saved threads yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveConvId(c.id);
                    loadMessages(c.id);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    activeConvId === c.id
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <p className="truncate">{c.title}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{c.language} · {c.level}</p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] flex flex-col h-[580px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
                <BookOpen className="w-8 h-8 text-indigo-500" />
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {mode === 'stem' ? `Ready to explore ${stemSubject}` : 'Start a guided learning conversation'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {mode === 'stem'
                      ? 'Enter an equation, proof, physics problem, or biological process for a verified step-by-step walkthrough.'
                      : 'Ask any question or attach one of your uploaded PDFs/slides above for source-grounded explanations.'}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {(mode === 'stem'
                    ? [
                        'Solve ∫ x · e^x dx using integration by parts',
                        'Compare mitosis vs meiosis with key stages',
                        'Explain Bayes Theorem with a medical testing example',
                      ]
                    : [
                        'Explain eigenvalues intuitively and give a 2x2 example',
                        'Summarize the main concepts in my attached document',
                        'Compare Keynesian vs Classical economics in simple terms',
                      ]
                  ).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setInput(suggestion)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 hover:border-indigo-500/60 cursor-pointer"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {m.content}
                    {m.role === 'assistant' && m.sources && m.sources.length > 0 && (
                      <p className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-indigo-600 dark:text-indigo-400">
                        Sources: {m.sources.join(' · ')}
                      </p>
                    )}
                  </div>
                  {m.role === 'assistant' && profile?.accessibility?.ttsEnabled !== false && (
                    <button
                      type="button"
                      onClick={() => handleSpeak(m.id, m.content)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-500 cursor-pointer"
                    >
                      {speakingId === m.id ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      {speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                    </button>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="text-xs text-slate-500 dark:text-slate-400">Thinking and structuring explanation...</div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="px-5 py-2 text-xs text-rose-600 dark:text-rose-400 border-t border-slate-200 dark:border-slate-800">
              {error}
            </div>
          )}

          <form onSubmit={sendMessage} className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label="Voice input"
              className={`p-2.5 rounded-lg border cursor-pointer ${
                listening
                  ? 'border-rose-500 bg-rose-500/10 text-rose-500'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                mode === 'stem'
                  ? `Ask a ${stemSubject} problem or concept...`
                  : `Ask in ${language} (${level} depth)...`
              }
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
