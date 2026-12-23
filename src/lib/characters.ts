import { CHARACTER_MODELS, type CharacterId } from './voxel/models/characters';

export type { CharacterId };

/**
 * The characters a learner can collect. Each one is earned by learning, never bought and never random:
 * the rule says what to do, and whether it is met is worked out from progress every time (nothing is saved),
 * the same way XP and lesson locks are. So progress can't be faked by editing the device's storage.
 */
export type UnlockRule =
  | { kind: 'free' }
  | { kind: 'lessons'; target: number }
  | { kind: 'quizzes'; target: number }
  | { kind: 'streak'; target: number }
  | { kind: 'level'; target: number }
  | { kind: 'perfectQuizzes'; target: number }
  | { kind: 'courses'; target: number }
  | { kind: 'allCourses' };

export interface CharacterInfo {
  id: CharacterId;
  name: string;
  /** One friendly line shown in the collection. */
  blurb: string;
  rule: UnlockRule;
}

/** Numbers the unlock rules read. All of them only ever grow (until the learner resets their progress). */
export interface UnlockStats {
  lessonsDone: number;
  quizzesPassed: number;
  /** Longest run of consecutive study days ever, so a broken streak never takes a character away. */
  bestStreak: number;
  level: number;
  perfectQuizzes: number;
  coursesCompleted: number;
  totalCourses: number;
}

/** In unlock order: the collection screen lists them like this. */
export const CHARACTERS: readonly CharacterInfo[] = [
  { id: 'hop', name: 'Хоп', blurb: 'Hopwise-ийн анхны найз. Алхам бүрт чинь хамт.', rule: { kind: 'free' } },
  { id: 'marmot', name: 'Тарвага', blurb: 'Тал нутгийн сэргэлэн харуул.', rule: { kind: 'lessons', target: 1 } },
  { id: 'sheep', name: 'Хонь', blurb: 'Номхон ч тэвчээртэй.', rule: { kind: 'lessons', target: 5 } },
  { id: 'horse', name: 'Морь', blurb: 'Монгол морь шиг тэсвэртэй.', rule: { kind: 'quizzes', target: 1 } },
  { id: 'camel', name: 'Тэмээ', blurb: 'Говийн урт замд ядрахгүй.', rule: { kind: 'streak', target: 3 } },
  { id: 'yak', name: 'Сарлаг', blurb: 'Өндөр уулын бат бөх аялагч.', rule: { kind: 'level', target: 3 } },
  { id: 'eagle', name: 'Бүргэд', blurb: 'Хурц хараатай, алдаа өнгөрөөхгүй.', rule: { kind: 'perfectQuizzes', target: 1 } },
  { id: 'snowLeopard', name: 'Ирвэс', blurb: 'Ховор, нууцлаг, зорилгодоо хүрдэг.', rule: { kind: 'courses', target: 1 } },
  { id: 'gobiBear', name: 'Мазаалай', blurb: 'Дэлхийд ховор баавгай. Бүх курсийг дуусгасан хүнд л.', rule: { kind: 'allCourses' } },
];

export const DEFAULT_CHARACTER: CharacterId = 'hop';

const characterById = new Map(CHARACTERS.map((character) => [character.id, character]));

export const isCharacterId = (value: unknown): value is CharacterId =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(CHARACTER_MODELS, value);

export function getCharacter(id: CharacterId): CharacterInfo {
  return characterById.get(id) ?? (CHARACTERS[0] as CharacterInfo);
}

/** How far the learner is towards a character: `current` of `target`, capped at the target. */
export function unlockProgress(rule: UnlockRule, stats: UnlockStats): { current: number; target: number; unlocked: boolean } {
  const measure = (current: number, target: number) => ({
    current: Math.min(current, target),
    target,
    unlocked: current >= target,
  });
  switch (rule.kind) {
    case 'free':
      return measure(1, 1);
    case 'lessons':
      return measure(stats.lessonsDone, rule.target);
    case 'quizzes':
      return measure(stats.quizzesPassed, rule.target);
    case 'streak':
      return measure(stats.bestStreak, rule.target);
    case 'level':
      return measure(stats.level, rule.target);
    case 'perfectQuizzes':
      return measure(stats.perfectQuizzes, rule.target);
    case 'courses':
      return measure(stats.coursesCompleted, rule.target);
    case 'allCourses':
      // With no courses at all, nobody can claim to have finished "all" of them.
      return measure(stats.coursesCompleted, Math.max(1, stats.totalCourses));
  }
}

/** The task, in words, written from the rule so the hint can never disagree with what is checked. */
export function unlockHint(rule: UnlockRule): string {
  switch (rule.kind) {
    case 'free':
      return 'Эхнээсээ нээлттэй';
    case 'lessons':
      return rule.target === 1 ? 'Эхний хичээлээ дуусга' : `${rule.target} хичээл дуусга`;
    case 'quizzes':
      return rule.target === 1 ? 'Нэг шалгалтад тэнц' : `${rule.target} шалгалтад тэнц`;
    case 'streak':
      return `${rule.target} өдөр дараалан суралц`;
    case 'level':
      return `${rule.target}-р түвшинд хүр`;
    case 'perfectQuizzes':
      return rule.target === 1 ? 'Шалгалтад 100% ав' : `${rule.target} шалгалтад 100% ав`;
    case 'courses':
      return rule.target === 1 ? 'Нэг курсийг бүрэн дуусга' : `${rule.target} курс бүрэн дуусга`;
    case 'allCourses':
      return 'Бүх курсийг бүрэн дуусга';
  }
}

export function isUnlocked(id: CharacterId, stats: UnlockStats): boolean {
  return unlockProgress(getCharacter(id).rule, stats).unlocked;
}

export function unlockedCharacters(stats: UnlockStats): CharacterId[] {
  return CHARACTERS.filter((character) => unlockProgress(character.rule, stats).unlocked).map((character) => character.id);
}

/** Characters that one action (a finished lesson, a passed quiz) just unlocked, to celebrate on the result screen. */
export function newlyUnlocked(before: UnlockStats, after: UnlockStats): CharacterId[] {
  const had = new Set(unlockedCharacters(before));
  return unlockedCharacters(after).filter((id) => !had.has(id));
}

/** The character to show: the saved choice while it is unlocked, otherwise the starter (for example after a reset). */
export function activeCharacter(selected: CharacterId | null, stats: UnlockStats): CharacterId {
  return selected && isUnlocked(selected, stats) ? selected : DEFAULT_CHARACTER;
}
