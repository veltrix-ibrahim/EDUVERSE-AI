import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, RotateCw, Shuffle, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { apiPostJson } from '../../lib/api';
import { db, handleFirestoreError, makeSafeId, OperationType } from '../../lib/firebase';
import { computeNextReview, type ReviewRating } from '../../lib/spacedRepetition';
import type { FlashcardDeck, FlashcardItem, StudyDocument } from '../../types/eduverse';

export function FlashcardsModule() {
  const { user, logStudySession } = useAuth();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [docs, setDocs] = useState<StudyDocument[]>([]);
  const [activeDeck, setActiveDeck] = useState<FlashcardDeck | null>(null);
  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [subject, setSubject] = useState('Biology');
  const [topic, setTopic] = useState('');
  const [docId, setDocId] = useState('');
  const [count, setCount] = useState(8);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadDecks = useCallback(async () => {
    if (!user?.emailVerified) return;
    try {
      const [deckSnap, docSnap] = await Promise.all([
        getDocs(query(collection(db, 'flashcardDecks'), where('ownerId', '==', user.uid), limit(30))),
        getDocs(query(collection(db, 'documents'), where('ownerId', '==', user.uid), limit(30))),
      ]);
      const list = deckSnap.docs.map((d) => d.data() as FlashcardDeck);
      setDecks(list);
      setDocs(docSnap.docs.map((d) => d.data() as StudyDocument));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'flashcardDecks');
    }
  }, [user]);

  useEffect(() => {
    loadDecks();
  }, [loadDecks]);

  const openDeck = async (deck: FlashcardDeck) => {
    setActiveDeck(deck);
    setCardIndex(0);
    setFlipped(false);
    try {
      const snap = await getDocs(query(collection(db, 'flashcardDecks', deck.id, 'cards'), limit(100)));
      const loaded = snap.docs
        .map((d) => d.data() as FlashcardItem)
        .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
      setCards(loaded);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `flashcardDecks/${deck.id}/cards`);
    }
  };

  const handleGenerateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');
    setCreating(true);
    try {
      const sourceDoc = docs.find((d) => d.id === docId);
      const effectiveSubject = sourceDoc?.subject || subject;
      const res = await apiPostJson<{
        cards: Array<{ question: string; answer: string; topic: string; difficulty: 'easy' | 'medium' | 'hard'; sourceRef: string }>;
      }>('/api/ai/flashcards', {
        subject: effectiveSubject,
        topic: topic || sourceDoc?.title || effectiveSubject,
        count,
        sourceText: sourceDoc?.extractedText || sourceDoc?.summary || '',
        sourceRef: sourceDoc?.title || effectiveSubject,
      });

      if (!res.cards || res.cards.length === 0) {
        throw new Error('Could not generate flashcards for this topic.');
      }

      const deckId = makeSafeId('deck');
      const deck: FlashcardDeck = {
        id: deckId,
        ownerId: user.uid,
        title: `${effectiveSubject}${topic ? ` · ${topic}` : sourceDoc ? ` · ${sourceDoc.title}` : ''}`.slice(0, 155),
        subject: effectiveSubject.slice(0, 100),
        documentId: sourceDoc?.id || '',
        cardCount: res.cards.length,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'flashcardDecks', deckId), deck);

      const createdCards: FlashcardItem[] = [];
      for (const raw of res.cards) {
        const cardId = makeSafeId('card');
        const cardItem: FlashcardItem = {
          id: cardId,
          ownerId: user.uid,
          deckId,
          question: raw.question.slice(0, 990),
          answer: raw.answer.slice(0, 2490),
          topic: raw.topic.slice(0, 115),
          difficulty: raw.difficulty,
          sourceRef: raw.sourceRef.slice(0, 195),
          status: 'new',
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: Date.now(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'flashcardDecks', deckId, 'cards', cardId), cardItem);
        createdCards.push(cardItem);
      }

      setDecks((prev) => [deck, ...prev]);
      setActiveDeck(deck);
      setCards(createdCards);
      setCardIndex(0);
      setFlipped(false);
      await logStudySession('Smart Flashcards', deck.subject, 4, `Generated ${createdCards.length} flashcards`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate flashcards.');
    } finally {
      setCreating(false);
    }
  };

  const handleRateCard = async (rating: ReviewRating) => {
    const current = cards[cardIndex];
    if (!current || !activeDeck) return;
    const next = computeNextReview(current, rating);

    try {
      await updateDoc(doc(db, 'flashcardDecks', activeDeck.id, 'cards', current.id), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setCards((prev) => prev.map((c) => (c.id === current.id ? { ...c, ...next } : c)));
      setFlipped(false);
      setCardIndex((i) => (i + 1 < cards.length ? i + 1 : 0));
      if (cardIndex + 1 === cards.length) {
        await logStudySession('Smart Flashcards', activeDeck.subject, 5, `Reviewed ${cards.length} flashcards in ${activeDeck.title}`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `flashcardDecks/${activeDeck.id}/cards/${current.id}`);
    }
  };

  const handleShuffle = () => {
    setCards((prev) => [...prev].sort(() => Math.random() - 0.5));
    setCardIndex(0);
    setFlipped(false);
  };

  const handleDeleteDeck = async (deckId: string) => {
    try {
      await deleteDoc(doc(db, 'flashcardDecks', deckId));
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
      if (activeDeck?.id === deckId) {
        setActiveDeck(null);
        setCards([]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `flashcardDecks/${deckId}`);
    }
  };

  const learnedCount = cards.filter((c) => c.status === 'learned').length;
  const dueCount = cards.filter((c) => c.nextReviewAt <= Date.now()).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
          Smart Flashcards & Spaced Repetition
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Generate active-recall decks from your documents or topics, scheduled with SM-2 spaced repetition.
        </p>
      </div>

      <form
        onSubmit={handleGenerateDeck}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic (optional)"
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        />
        <select
          value={docId}
          onChange={(e) => setDocId(e.target.value)}
          className="md:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white"
        >
          <option value="">Generate from topic</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>From: {d.title}</option>
          ))}
        </select>
        <input
          type="number"
          min={3}
          max={20}
          value={count}
          onChange={(e) => setCount(Number(e.target.value))}
          className="md:col-span-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] text-xs text-slate-900 dark:text-white tabular-nums"
        />
        <button
          type="submit"
          disabled={creating}
          className="md:col-span-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {creating ? 'Building...' : 'Create Deck'}
        </button>
      </form>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-4 space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Your Decks</h2>
          {decks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">No flashcard decks created yet.</p>
          ) : (
            decks.map((d) => (
              <div
                key={d.id}
                onClick={() => openDeck(d)}
                className={`rounded-lg border p-3 cursor-pointer flex items-center justify-between gap-2 ${
                  activeDeck?.id === d.id
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{d.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{d.cardCount} cards</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteDeck(d.id);
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  aria-label="Delete deck"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1326] p-6">
          {!activeDeck || cards.length === 0 ? (
            <div className="py-20 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a deck on the left or create one above to begin studying.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">{activeDeck.title}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Card {cardIndex + 1} of {cards.length} · Learned: {learnedCount} · Due now: {dueCount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleShuffle}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" /> Shuffle
                </button>
              </div>

              {(() => {
                const card = cards[cardIndex];
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      className="w-full min-h-[240px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B16] p-7 text-left flex flex-col justify-between transition-transform hover:border-indigo-500/60 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {flipped ? 'Answer' : 'Question'} · {card.topic} · {card.difficulty}
                        </span>
                        <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                          <RotateCw className="w-3.5 h-3.5" /> Click to flip
                        </span>
                      </div>

                      <p className="text-lg font-medium text-slate-950 dark:text-white my-6 leading-relaxed">
                        {flipped ? card.answer : card.question}
                      </p>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Source: {card.sourceRef}</span>
                        <span>Status: {card.status} (interval: {card.intervalDays}d)</span>
                      </div>
                    </button>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRateCard('again')}
                        className="py-2.5 px-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300 text-xs font-medium cursor-pointer"
                      >
                        Mark for Revision (10m)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('hard')}
                        className="py-2.5 px-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs font-medium cursor-pointer"
                      >
                        Hard (1d)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('good')}
                        className="py-2.5 px-3 rounded-lg border border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-xs font-medium cursor-pointer"
                      >
                        Good (Next Step)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard('easy')}
                        className="py-2.5 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Mark Learned
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
