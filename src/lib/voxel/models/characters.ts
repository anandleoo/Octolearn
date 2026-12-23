import { block, defineModel, type VoxelModel } from '../types';

/**
 * The playable characters, drawn on the 16-voxels-per-tile grid and facing south (towards the camera).
 * Every animal is from Mongolia. Blocks may touch but never overlap (a unit test checks this),
 * because the painter's sort in drawing.ts relies on it.
 */

const INK = '#17181C';

/**
 * Хоп: the brand mascot, a little white block with a sprout. The app icon is this model, on the accent blue,
 * so nothing on it may be that blue (the feet would disappear into the icon's background).
 */
const hop = defineModel('hop', [
  block(2, 3, 0, 3, 4, 2, '#2E3440'),
  block(7, 3, 0, 3, 4, 2, '#2E3440'),
  block(0, 1, 2, 12, 11, 11, '#F7F9FC'),
  block(3, 0, 8, 2, 1, 3, INK),
  block(7, 0, 8, 2, 1, 3, INK),
  // The sprout: a stem with one leaf on each side, the right one a little higher.
  block(5, 5, 13, 2, 2, 4, '#3E8E46'),
  block(2, 5, 15, 3, 2, 2, '#5DBB63'),
  block(7, 5, 16, 3, 2, 2, '#5DBB63'),
]);

/** Тарвага (Mongolian marmot): chubby, sits up, pale belly and buck teeth. */
const marmot = defineModel('marmot', [
  block(2, 1, 0, 3, 3, 1, '#8E5F37'),
  block(7, 1, 0, 3, 3, 1, '#8E5F37'),
  block(1, 2, 1, 10, 7, 8, '#C9925B'),
  block(3, 1, 2, 6, 1, 6, '#EFD3A6'),
  block(1, 0, 5, 2, 2, 2, '#8E5F37'),
  block(9, 0, 5, 2, 2, 2, '#8E5F37'),
  block(2, 3, 9, 8, 6, 6, '#C9925B'),
  block(4, 2, 9, 4, 1, 3, '#EFD3A6'),
  block(5, 1, 11, 2, 1, 1, '#4A2E1C'),
  block(5, 1, 9, 2, 1, 1, '#FFFFFF'),
  block(3, 2, 12, 2, 1, 2, INK),
  block(7, 2, 12, 2, 1, 2, INK),
  block(2, 6, 15, 2, 2, 2, '#8E5F37'),
  block(8, 6, 15, 2, 2, 2, '#8E5F37'),
  block(5, 9, 2, 2, 2, 3, '#8E5F37'),
]);

/** Хонь (sheep): a woolly white body with a dark face and legs. */
const sheep = defineModel('sheep', [
  block(2, 2, 0, 2, 2, 4, '#3A3330'),
  block(8, 2, 0, 2, 2, 4, '#3A3330'),
  block(2, 8, 0, 2, 2, 4, '#3A3330'),
  block(8, 8, 0, 2, 2, 4, '#3A3330'),
  block(1, 1, 4, 10, 10, 7, '#F4F1EA'),
  block(3, 3, 11, 6, 6, 2, '#F4F1EA'),
  block(3, -3, 8, 6, 4, 6, '#3A3330'),
  block(4, -4, 11, 1, 1, 1, '#F4F1EA'),
  block(7, -4, 11, 1, 1, 1, '#F4F1EA'),
  block(1, -2, 11, 2, 2, 1, '#3A3330'),
  block(9, -2, 11, 2, 2, 1, '#3A3330'),
  block(4, -2, 14, 4, 2, 1, '#F4F1EA'),
]);

/** Морь (Mongolian horse): chestnut with a dark mane and tail. */
const horse = defineModel('horse', [
  block(2, 2, 0, 2, 2, 7, '#A0582C'),
  block(8, 2, 0, 2, 2, 7, '#A0582C'),
  block(2, 12, 0, 2, 2, 7, '#A0582C'),
  block(8, 12, 0, 2, 2, 7, '#A0582C'),
  block(1, 1, 7, 10, 15, 6, '#A0582C'),
  block(3, -2, 11, 6, 3, 6, '#A0582C'),
  block(3, -6, 14, 6, 4, 5, '#A0582C'),
  block(4, -7, 14, 4, 1, 3, '#E8D2B6'),
  block(3, -7, 17, 1, 1, 1, INK),
  block(8, -7, 17, 1, 1, 1, INK),
  block(3, -4, 19, 2, 2, 2, '#A0582C'),
  block(7, -4, 19, 2, 2, 2, '#A0582C'),
  block(5, -5, 19, 2, 3, 1, '#2E1D14'),
  block(5, -2, 17, 2, 3, 2, '#2E1D14'),
  block(5, 16, 6, 2, 2, 6, '#2E1D14'),
]);

/** Тэмээ (Bactrian camel): sandy coat, two dark humps, shaggy neck. */
const camel = defineModel('camel', [
  block(2, 2, 0, 2, 2, 8, '#C9A26B'),
  block(8, 2, 0, 2, 2, 8, '#C9A26B'),
  block(2, 12, 0, 2, 2, 8, '#C9A26B'),
  block(8, 12, 0, 2, 2, 8, '#C9A26B'),
  block(1, 1, 8, 10, 15, 6, '#C9A26B'),
  block(3, 3, 14, 6, 4, 4, '#8C6A41'),
  block(3, 10, 14, 6, 4, 4, '#8C6A41'),
  block(4, -2, 12, 4, 3, 7, '#C9A26B'),
  block(4, -3, 12, 4, 1, 4, '#8C6A41'),
  block(3, -6, 17, 6, 4, 4, '#C9A26B'),
  block(4, -7, 17, 4, 1, 2, '#B08A58'),
  block(3, -7, 19, 1, 1, 1, INK),
  block(8, -7, 19, 1, 1, 1, INK),
  block(3, -3, 21, 1, 1, 1, '#8C6A41'),
  block(8, -3, 21, 1, 1, 1, '#8C6A41'),
]);

/** Сарлаг (yak): dark and shaggy, with a fringe and pale horns. */
const yak = defineModel('yak', [
  block(1, 2, 0, 3, 3, 5, '#3B2F2A'),
  block(8, 2, 0, 3, 3, 5, '#3B2F2A'),
  block(1, 12, 0, 3, 3, 5, '#3B2F2A'),
  block(8, 12, 0, 3, 3, 5, '#3B2F2A'),
  block(0, 1, 5, 12, 15, 8, '#3B2F2A'),
  block(0, 0, 4, 12, 1, 5, '#5A4A40'),
  block(2, 2, 13, 8, 5, 3, '#3B2F2A'),
  block(3, -4, 8, 6, 4, 6, '#3B2F2A'),
  block(4, -5, 8, 4, 1, 3, '#6B5A4F'),
  block(3, -5, 12, 1, 1, 1, '#F4EFE6'),
  block(8, -5, 12, 1, 1, 1, '#F4EFE6'),
  block(1, -3, 12, 2, 2, 2, '#EFE6D2'),
  block(1, -3, 14, 1, 2, 3, '#EFE6D2'),
  block(9, -3, 12, 2, 2, 2, '#EFE6D2'),
  block(10, -3, 14, 1, 2, 3, '#EFE6D2'),
]);

/** Бүргэд (golden eagle): brown wings, golden head, yellow beak and feet. */
const eagle = defineModel('eagle', [
  block(3, 3, 0, 2, 3, 1, '#F2C230'),
  block(7, 3, 0, 2, 3, 1, '#F2C230'),
  block(3, 4, 1, 2, 2, 2, '#5B3A22'),
  block(7, 4, 1, 2, 2, 2, '#5B3A22'),
  block(2, 2, 3, 8, 7, 9, '#5B3A22'),
  block(0, 2, 4, 2, 7, 7, '#4A2F1B'),
  block(10, 2, 4, 2, 7, 7, '#4A2F1B'),
  block(3, 1, 4, 6, 1, 7, '#6E4A2D'),
  block(3, 1, 12, 6, 6, 5, '#C98A3E'),
  block(5, -1, 13, 2, 2, 2, '#F2C230'),
  block(5, -1, 12, 2, 1, 1, '#F2C230'),
  block(3, 0, 15, 1, 1, 1, INK),
  block(8, 0, 15, 1, 1, 1, INK),
  block(4, 9, 3, 4, 3, 2, '#4A2F1B'),
]);

/** Ирвэс (snow leopard): pale grey with dark spots and a long, thick tail. */
const snowLeopard = defineModel('snow-leopard', [
  block(2, 2, 0, 2, 2, 5, '#D9DDE0'),
  block(8, 2, 0, 2, 2, 5, '#D9DDE0'),
  block(2, 11, 0, 2, 2, 5, '#D9DDE0'),
  block(8, 11, 0, 2, 2, 5, '#D9DDE0'),
  block(1, 1, 5, 10, 13, 6, '#D9DDE0'),
  block(3, 4, 11, 2, 2, 1, '#5E6670'),
  block(7, 8, 11, 2, 2, 1, '#5E6670'),
  block(4, 11, 11, 2, 2, 1, '#5E6670'),
  block(2, -4, 8, 8, 5, 6, '#D9DDE0'),
  block(4, -5, 8, 4, 1, 3, '#F2F3F4'),
  block(5, -6, 10, 2, 1, 1, '#C98B8B'),
  block(3, -5, 11, 2, 1, 1, '#5A8FA8'),
  block(7, -5, 11, 2, 1, 1, '#5A8FA8'),
  block(2, -2, 14, 2, 2, 2, '#D9DDE0'),
  block(8, -2, 14, 2, 2, 2, '#D9DDE0'),
  block(5, -3, 14, 2, 2, 1, '#5E6670'),
  block(5, 14, 5, 2, 5, 3, '#D9DDE0'),
  block(5, 19, 5, 2, 2, 6, '#3C434C'),
]);

/** Мазаалай (Gobi bear): the rarest bear in the world, sandy brown with darker legs. */
const gobiBear = defineModel('gobi-bear', [
  block(1, 2, 0, 3, 3, 4, '#6B4F34'),
  block(8, 2, 0, 3, 3, 4, '#6B4F34'),
  block(1, 10, 0, 3, 3, 4, '#6B4F34'),
  block(8, 10, 0, 3, 3, 4, '#6B4F34'),
  block(0, 1, 4, 12, 13, 8, '#9C7752'),
  block(2, 3, 12, 8, 5, 2, '#9C7752'),
  block(2, -4, 8, 8, 5, 7, '#9C7752'),
  block(4, -6, 8, 4, 2, 3, '#C9A57D'),
  block(5, -7, 10, 2, 1, 1, '#2A2018'),
  block(3, -5, 12, 1, 1, 1, INK),
  block(8, -5, 12, 1, 1, 1, INK),
  block(2, -2, 15, 2, 2, 2, '#6B4F34'),
  block(8, -2, 15, 2, 2, 2, '#6B4F34'),
]);

export const CHARACTER_MODELS = {
  hop,
  marmot,
  sheep,
  horse,
  camel,
  yak,
  eagle,
  snowLeopard,
  gobiBear,
} satisfies Record<string, VoxelModel>;

export type CharacterId = keyof typeof CHARACTER_MODELS;
