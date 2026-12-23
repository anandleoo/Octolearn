import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/config/brand';
import { encryptedStorage } from '@/db/encryptedStorage';
import { type CharacterId, newlyUnlocked } from '@/lib/characters';
import { dateKey } from '@/lib/dates';
import {
  applyLessonComplete,
  applyQuizSubmit,
  applySelectCharacter,
  applySetCourse,
  emptyProgress,
  sanitizeProgress,
  summarize,
  type CompleteLessonResult,
  type SubmitQuizResult,
} from '@/lib/progress';
import type { PersistedProgress } from '@/types';

/**
 * Progress is saved encrypted (see db/encryptedStorage). If the device storage throws (full disk, a missing key),
 * the app keeps working with what is in memory instead of crashing the lesson screen.
 */
const safeEncryptedStorage: StateStorage = {
  getItem: async (name) => {
    try {
      return await encryptedStorage.getItem(name);
    } catch (error) {
      if (__DEV__) console.warn('[progress] load failed', error);
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await encryptedStorage.setItem(name, value);
    } catch (error) {
      if (__DEV__) console.warn('[progress] save failed', error);
    }
  },
  removeItem: async (name) => {
    try {
      await encryptedStorage.removeItem(name);
    } catch {
      // Nothing more to do.
    }
  },
};

/** Accepts every write and keeps nothing. Used while nobody is signed in, so no save can land in a stranger's file. */
const nullStorage: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

/** A finished action, plus the characters it just unlocked (to celebrate on the result screen). */
type WithUnlocks<T> = T & { unlocked: CharacterId[] };

interface ProgressActions {
  completeLesson: (lessonId: string) => WithUnlocks<CompleteLessonResult>;
  submitQuiz: (quizId: string, correct: number) => WithUnlocks<SubmitQuizResult>;
  /** Pass null to deselect the course. Returns false for an unknown course id. */
  setActiveCourse: (courseId: string | null) => boolean;
  /** Returns false for an unknown or still-locked character. */
  selectCharacter: (characterId: string) => boolean;
  reset: () => void;
}

type ProgressStore = PersistedProgress & ProgressActions;

const dataOf = ({ activeCourseId, completedLessons, quizzes, activity, characterId }: PersistedProgress): PersistedProgress => ({
  activeCourseId,
  completedLessons,
  quizzes,
  activity,
  characterId,
});

/** Which characters became available between two versions of the progress. */
const unlocksBetween = (before: PersistedProgress, after: PersistedProgress, now: Date) =>
  newlyUnlocked(summarize(before, now).unlockStats, summarize(after, now).unlockStats);

export const useProgressStore = create<ProgressStore>()(
  persist(
    (set, get) => ({
      ...emptyProgress(),

      completeLesson: (lessonId) => {
        const now = new Date();
        const before = dataOf(get());
        const result = applyLessonComplete(before, lessonId, dateKey(now));
        if (!result.ok) return { ...result, unlocked: [] };
        set(result.next);
        return { ...result, unlocked: unlocksBetween(before, result.next, now) };
      },

      submitQuiz: (quizId, correct) => {
        const now = new Date();
        const before = dataOf(get());
        const result = applyQuizSubmit(before, quizId, correct, dateKey(now));
        if (!result.ok) return { ...result, unlocked: [] };
        set(result.next);
        return { ...result, unlocked: unlocksBetween(before, result.next, now) };
      },

      setActiveCourse: (courseId) => {
        const next = applySetCourse(dataOf(get()), courseId);
        if (next) set(next);
        return next !== null;
      },

      selectCharacter: (characterId) => {
        const next = applySelectCharacter(dataOf(get()), characterId, new Date());
        if (next) set(next);
        return next !== null;
      },

      // Wipes completed work but keeps the course you were on.
      reset: () => set({ ...emptyProgress(), activeCourseId: get().activeCourseId }),
    }),
    {
      name: STORAGE_KEYS.progressNobody,
      version: 2,
      storage: createJSONStorage(() => nullStorage),
      // Nothing is read until someone signs in (see loadProgressFor).
      skipHydration: true,
      // Save only the data, never the functions.
      partialize: (state): PersistedProgress => dataOf(state),
      // Runs when the saved file is loaded: rebuild it through the sanitizer instead of trusting it.
      merge: (saved, current) => ({ ...current, ...sanitizeProgress(saved) }),
    },
  ),
);

/** Points the store at one account's progress file and loads it. Call after sign-in, before showing any screen. */
export async function loadProgressFor(userId: string): Promise<void> {
  useProgressStore.persist.setOptions({
    name: STORAGE_KEYS.progress(userId),
    storage: createJSONStorage(() => safeEncryptedStorage),
  });
  await useProgressStore.persist.rehydrate();
}

/** After sign-out: wipe the in-memory copy without touching the saved file. */
export function detachProgress(): void {
  useProgressStore.persist.setOptions({ name: STORAGE_KEYS.progressNobody, storage: createJSONStorage(() => nullStorage) });
  useProgressStore.setState(emptyProgress());
}

/** Deletes one account's saved progress (used when the account is deleted). */
export async function deleteProgressFor(userId: string): Promise<void> {
  await safeEncryptedStorage.removeItem(STORAGE_KEYS.progress(userId));
}

/** The numbers every screen needs (XP, level, unlock states…), recalculated when the saved data changes. */
export function useProgress() {
  const activeCourseId = useProgressStore((s) => s.activeCourseId);
  const completedLessons = useProgressStore((s) => s.completedLessons);
  const quizzes = useProgressStore((s) => s.quizzes);
  const activity = useProgressStore((s) => s.activity);
  const characterId = useProgressStore((s) => s.characterId);

  return useMemo(
    () => ({ activity, ...summarize({ activeCourseId, completedLessons, quizzes, activity, characterId }, new Date()) }),
    [activeCourseId, completedLessons, quizzes, activity, characterId],
  );
}
