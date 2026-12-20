import type { FlashcardItem } from '../types/eduverse';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

/**
 * Practical SM-2 Spaced Repetition scheduling algorithm.
 * Maps review rating to quality grade (1, 3, 4, 5) and computes next interval.
 */
export function computeNextReview(card: FlashcardItem, rating: ReviewRating): {
  status: FlashcardItem['status'];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
} {
  const qualityMap: Record<ReviewRating, number> = {
    again: 1,
    hard: 3,
    good: 4,
    easy: 5,
  };
  const q = qualityMap[rating];

  let repetitions = card.repetitions || 0;
  let intervalDays = card.intervalDays || 0;
  let easeFactor = card.easeFactor || 2.5;

  if (q < 3) {
    repetitions = 0;
    intervalDays = 0;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  easeFactor = Math.max(1.3, Math.min(3.5, Number(easeFactor.toFixed(2))));

  const status: FlashcardItem['status'] =
    rating === 'again'
      ? 'revision'
      : repetitions >= 2 && intervalDays >= 6
        ? 'learned'
        : 'learning';

  const delayMs =
    rating === 'again'
      ? 10 * 60 * 1000 // 10 minutes
      : intervalDays * 24 * 60 * 60 * 1000;

  return {
    status,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: Date.now() + delayMs,
  };
}
