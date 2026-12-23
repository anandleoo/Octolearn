import {
  activeCharacter,
  CHARACTERS,
  DEFAULT_CHARACTER,
  isCharacterId,
  newlyUnlocked,
  unlockedCharacters,
  unlockHint,
  unlockProgress,
  type UnlockStats,
} from '@/lib/characters';
import { defaultCourse } from '@/lib/curriculum';
import { longestStreak } from '@/lib/gamification';
import { applyLessonComplete, applyQuizSubmit, applySelectCharacter, emptyProgress, sanitizeProgress, summarize } from '@/lib/progress';
import { CHARACTER_MODELS } from '@/lib/voxel/models/characters';
import type { PersistedProgress } from '@/types';

const NOTHING: UnlockStats = {
  lessonsDone: 0,
  quizzesPassed: 0,
  bestStreak: 0,
  level: 1,
  perfectQuizzes: 0,
  coursesCompleted: 0,
  totalCourses: 3,
};
const today = new Date(2026, 11, 23);
const DAY = '2026-12-23';

describe('the character collection', () => {
  it('has a model for every character and a character for every model', () => {
    expect(CHARACTERS.map((character) => character.id).sort()).toEqual(Object.keys(CHARACTER_MODELS).sort());
    expect(new Set(CHARACTERS.map((character) => character.name)).size).toBe(CHARACTERS.length);
  });

  it('starts with only the starter unlocked', () => {
    expect(unlockedCharacters(NOTHING)).toEqual([DEFAULT_CHARACTER]);
  });

  it('unlocks by learning, and counts progress towards each one', () => {
    const marmot = CHARACTERS.find((character) => character.id === 'marmot');
    if (!marmot) throw new Error('missing');
    expect(unlockProgress(marmot.rule, NOTHING)).toEqual({ current: 0, target: 1, unlocked: false });
    expect(unlockProgress(marmot.rule, { ...NOTHING, lessonsDone: 4 }).unlocked).toBe(true);

    const everything: UnlockStats = {
      lessonsDone: 99,
      quizzesPassed: 9,
      bestStreak: 30,
      level: 10,
      perfectQuizzes: 3,
      coursesCompleted: 3,
      totalCourses: 3,
    };
    expect(unlockedCharacters(everything)).toHaveLength(CHARACTERS.length);
    expect(unlockedCharacters({ ...everything, coursesCompleted: 2 })).not.toContain('gobiBear');
  });

  it('writes every hint from its rule', () => {
    for (const character of CHARACTERS) expect(unlockHint(character.rule).length).toBeGreaterThan(3);
    expect(unlockHint({ kind: 'lessons', target: 5 })).toBe('5 хичээл дуусга');
  });

  it('reports exactly what one action unlocked', () => {
    expect(newlyUnlocked(NOTHING, { ...NOTHING, lessonsDone: 1 })).toEqual(['marmot']);
    expect(newlyUnlocked({ ...NOTHING, lessonsDone: 1 }, { ...NOTHING, lessonsDone: 2 })).toEqual([]);
  });

  it('falls back to the starter when the saved pick is locked or unknown', () => {
    expect(activeCharacter('eagle', NOTHING)).toBe(DEFAULT_CHARACTER);
    expect(activeCharacter(null, NOTHING)).toBe(DEFAULT_CHARACTER);
    expect(activeCharacter('marmot', { ...NOTHING, lessonsDone: 1 })).toBe('marmot');
    expect(isCharacterId('dragon')).toBe(false);
    expect(isCharacterId('toString')).toBe(false);
  });
});

describe('characters and saved progress', () => {
  const start: PersistedProgress = { ...emptyProgress(), activeCourseId: defaultCourse.id };

  it('unlocks the marmot with the first finished lesson', () => {
    const done = applyLessonComplete(start, 'u1-l1', DAY);
    if (!done.ok) throw new Error('lesson refused');
    expect(summarize(done.next, today).unlockStats.lessonsDone).toBe(1);
    expect(unlockedCharacters(summarize(done.next, today).unlockStats)).toContain('marmot');
  });

  it('counts a perfect quiz for the eagle', () => {
    let p = start;
    for (const step of defaultCourse.steps.filter((s) => s.unitIndex === 0 && s.kind === 'lesson')) {
      const r = applyLessonComplete(p, step.id, DAY);
      if (!r.ok) throw new Error('lesson refused');
      p = r.next;
    }
    const quiz = applyQuizSubmit(p, 'u1-quiz', 5, DAY);
    if (!quiz.ok) throw new Error('quiz refused');
    expect(summarize(quiz.next, today).unlockStats.perfectQuizzes).toBe(1);
  });

  it('lets the learner pick only unlocked characters, and drops unknown saved picks', () => {
    expect(applySelectCharacter(start, 'eagle', today)).toBeNull();
    expect(applySelectCharacter(start, 'dragon', today)).toBeNull();
    expect(applySelectCharacter(start, 'hop', today)?.characterId).toBe('hop');
    expect(sanitizeProgress({ ...start, characterId: 'dragon' }).characterId).toBeNull();
    expect(sanitizeProgress({ ...start, characterId: 'eagle' }).characterId).toBe('eagle');
    // A saved pick that is not unlocked is still not shown.
    expect(summarize({ ...start, characterId: 'eagle' }, today).characterId).toBe(DEFAULT_CHARACTER);
  });

  it('remembers the best streak ever, even after it breaks', () => {
    expect(longestStreak({})).toBe(0);
    expect(longestStreak({ '2026-12-01': 10, '2026-12-02': 0, '2026-12-03': 5, '2026-12-10': 10 })).toBe(3);
    expect(longestStreak({ '2026-12-31': 10, '2027-01-01': 10 })).toBe(2);
  });
});
