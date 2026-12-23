import { lightness, mixColors, shadeColor } from '@/lib/voxel/color';

/**
 * Colours of the voxel world the character crosses. Each course has a biome; dark mode turns the same
 * scene into evening (see `toEvening`) instead of needing a second hand-made palette.
 */
export type BiomeId = 'steppe' | 'taiga' | 'gobi';
export const BIOMES: readonly BiomeId[] = ['steppe', 'taiga', 'gobi'];
export const DEFAULT_BIOME: BiomeId = 'steppe';

export interface WorldPalette {
  /** Safe grass (or sand) rows; alternate rows use `groundAlt` so the rows read as separate steps. */
  ground: string;
  groundAlt: string;
  road: string;
  roadLine: string;
  /** Painted on a road once its lesson is done: the crossing the character used. */
  zebra: string;
  water: string;
  waterLine: string;
  /** The earth face of a river bank. */
  bank: string;
  wood: string;
  woodDark: string;
  trunk: string;
  leaf: string;
  leafLight: string;
  pine: string;
  grassDark: string;
  saxaul: string;
  sandDark: string;
  rock: string;
  rockLight: string;
  flowerA: string;
  flowerB: string;
  flowerC: string;
  felt: string;
  feltShade: string;
  door: string;
  crown: string;
  pole: string;
  flag: string;
  /** The blue silk scarf (хадаг) tied to an овоо. */
  khadag: string;
  wheel: string;
  glass: string;
  headlight: string;
  vehicleBodies: readonly string[];
}

const SHARED: Omit<WorldPalette, 'ground' | 'groundAlt' | 'leaf' | 'leafLight' | 'pine' | 'grassDark'> = {
  road: '#4D525C',
  roadLine: '#E9E4D6',
  zebra: '#F4F2EC',
  water: '#4AA3DB',
  waterLine: '#86C6EC',
  bank: '#8A6A48',
  wood: '#B07A47',
  woodDark: '#7E5330',
  trunk: '#7A4E2D',
  saxaul: '#99A35A',
  sandDark: '#D6B97C',
  rock: '#A5ABB4',
  rockLight: '#C4C9D0',
  flowerA: '#E5484D',
  flowerB: '#F5C542',
  flowerC: '#FFFFFF',
  felt: '#F3F0E8',
  feltShade: '#E2DCCD',
  door: '#D2522C',
  crown: '#D9A441',
  pole: '#E8E4DA',
  flag: '#1F64E0',
  khadag: '#3D86E8',
  wheel: '#24272E',
  glass: '#CFE3F2',
  headlight: '#FFF0B0',
  vehicleBodies: ['#E5484D', '#F7F7F4', '#2F6FD6', '#F2A20C', '#3FA36B', '#1E9AA6', '#5B6573'],
};

const DAYTIME: Record<BiomeId, WorldPalette> = {
  steppe: {
    ...SHARED,
    ground: '#9DCB5F',
    groundAlt: '#94C357',
    leaf: '#57A043',
    leafLight: '#6DB552',
    pine: '#3C7A47',
    grassDark: '#6FA845',
  },
  taiga: {
    ...SHARED,
    ground: '#80B45D',
    groundAlt: '#78AC56',
    leaf: '#3F8A4A',
    leafLight: '#55A05C',
    pine: '#2E6B45',
    grassDark: '#5E9446',
  },
  gobi: {
    ...SHARED,
    ground: '#E6CD94',
    groundAlt: '#DFC48A',
    leaf: '#8F9A55',
    leafLight: '#A5AF66',
    pine: '#6F7D45',
    grassDark: '#B5A46A',
  },
};

/** Evening light: everything darker and a little blue, except the lamps, which stay bright. */
const EVENING_SKY = '#1B2C55';
const eveningTone = (color: string) => mixColors(shadeColor(color, -0.36), EVENING_SKY, 0.26);
const KEEPS_ITS_LIGHT: ReadonlySet<keyof WorldPalette> = new Set(['headlight']);

function toEvening(palette: WorldPalette): WorldPalette {
  const evening = { ...palette } as Record<keyof WorldPalette, unknown>;
  for (const key of Object.keys(palette) as (keyof WorldPalette)[]) {
    if (KEEPS_ITS_LIGHT.has(key)) continue;
    const value = palette[key];
    evening[key] = Array.isArray(value) ? value.map(eveningTone) : eveningTone(value as string);
  }
  return evening as unknown as WorldPalette;
}

const EVENING: Record<BiomeId, WorldPalette> = {
  steppe: toEvening(DAYTIME.steppe),
  taiga: toEvening(DAYTIME.taiga),
  gobi: toEvening(DAYTIME.gobi),
};

export function worldPalette(biome: BiomeId, isDark: boolean): WorldPalette {
  return (isDark ? EVENING : DAYTIME)[biome];
}

/** Characters are tinted less than the scenery, so they still stand out in the evening scene. */
export const characterEveningTone = (color: string) => mixColors(color, '#24365F', 0.16);

/**
 * A locked character is drawn as a grey statue: each face keeps its lightness (so the shape and the shading
 * still read) but loses its colour. One function per mode, made once, so memoised drawings stay cached.
 */
const statueOf = (shadow: string, highlight: string) => (color: string) => mixColors(shadow, highlight, lightness(color));
const STATUE_TONES = { light: statueOf('#7D8795', '#D9DEE5'), dark: statueOf('#262C36', '#56606F') } as const;
export const statueTone = (isDark: boolean) => (isDark ? STATUE_TONES.dark : STATUE_TONES.light);
