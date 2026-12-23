import type { WorldPalette } from '@/theme/world';

import { block, defineModel, mirrorEastWest, type VoxelModel } from '../types';

/**
 * Props and vehicles of the world. Their colours come from the biome palette, so they are built per palette
 * (and cached, because the drawing cache is keyed by model id).
 */

export type PropKind =
  | 'bush'
  | 'rock'
  | 'flowers'
  | 'tuft'
  | 'tree'
  | 'pine'
  | 'saxaul'
  | 'dune'
  | 'log'
  | 'ger'
  | 'flag'
  | 'signpost'
  | 'ovoo'
  | 'bridge';

/** Props low enough to sit next to the character's crossing column without hiding it. */
export const FLAT_PROPS: ReadonlySet<PropKind> = new Set(['flowers', 'tuft', 'dune']);

export type VehicleKind = 'car' | 'van' | 'bus' | 'truck';

function buildProp(kind: PropKind, p: WorldPalette): VoxelModel['boxes'] {
  switch (kind) {
    case 'bush':
      return [block(2, 4, 0, 12, 8, 5, p.leaf), block(4, 5, 5, 8, 6, 2, p.leafLight)];
    case 'rock':
      return [block(3, 4, 0, 10, 8, 5, p.rock), block(5, 5, 5, 6, 5, 2, p.rockLight)];
    case 'flowers':
      return [block(3, 5, 0, 2, 2, 2, p.flowerA), block(9, 8, 0, 2, 2, 2, p.flowerB), block(6, 11, 0, 2, 2, 2, p.flowerC)];
    case 'tuft':
      return [block(4, 6, 0, 2, 2, 3, p.grassDark), block(9, 9, 0, 2, 2, 2, p.grassDark)];
    case 'tree':
      return [block(6, 6, 0, 4, 4, 7, p.trunk), block(2, 2, 7, 12, 12, 9, p.leaf), block(4, 4, 16, 8, 8, 3, p.leafLight)];
    case 'pine':
      return [
        block(6, 6, 0, 4, 4, 4, p.trunk),
        block(1, 1, 4, 14, 14, 6, p.pine),
        block(3, 3, 10, 10, 10, 6, p.pine),
        block(5, 5, 16, 6, 6, 6, p.pine),
        block(7, 7, 22, 2, 2, 3, p.pine),
      ];
    case 'saxaul':
      return [block(3, 3, 0, 10, 10, 4, p.saxaul), block(5, 5, 4, 6, 6, 3, p.leaf)];
    case 'dune':
      return [block(0, 3, 0, 16, 10, 3, p.sandDark), block(3, 5, 3, 10, 6, 2, p.sandDark)];
    case 'log':
      return [block(1, 5, 0, 14, 6, 5, p.wood), block(15, 6, 1, 1, 4, 3, p.woodDark)];
    case 'ger':
      // Ger (yurt): felt walls, an orange door facing the camera, a two-step roof and the wooden crown (тооно).
      return [
        block(13, 1, 0, 6, 1, 8, p.door),
        block(2, 1, 8, 28, 1, 1, p.door),
        block(2, 2, 0, 28, 26, 11, p.felt),
        block(4, 4, 11, 24, 22, 3, p.feltShade),
        block(8, 8, 14, 16, 14, 3, p.feltShade),
        block(12, 11, 17, 8, 8, 2, p.crown),
      ];
    case 'flag':
      return [block(7, 7, 0, 2, 2, 26, p.pole), block(9, 7, 17, 11, 2, 8, p.flag)];
    case 'signpost':
      return [block(7, 7, 0, 2, 2, 12, p.woodDark), block(1, 6, 8, 14, 1, 6, p.wood)];
    case 'ovoo':
      // Овоо: a stone cairn with a stick and a blue хадаг, the traditional marker of a pass or a journey's stage.
      return [
        block(2, 2, 0, 12, 12, 4, p.rock),
        block(4, 4, 4, 8, 8, 3, p.rockLight),
        block(6, 6, 7, 4, 4, 3, p.rock),
        block(7, 7, 10, 2, 2, 7, p.woodDark),
        block(9, 7, 14, 3, 2, 1, p.khadag),
      ];
    case 'bridge':
      // One tile of wooden bridge; the rails sit at the edges so the character walks between them.
      return [block(0, 0, 0, 16, 16, 2, p.wood), block(0, 0, 2, 1, 16, 3, p.woodDark), block(15, 0, 2, 1, 16, 3, p.woodDark)];
  }
}

function buildVehicle(kind: VehicleKind, body: string, p: WorldPalette): VoxelModel['boxes'] {
  switch (kind) {
    case 'car':
      return [
        block(4, 0, 0, 5, 1, 4, p.wheel),
        block(17, 0, 0, 5, 1, 4, p.wheel),
        block(0, 1, 1, 26, 11, 6, body),
        block(7, 2, 7, 12, 9, 5, p.glass),
        block(7, 2, 12, 12, 9, 1, body),
        block(26, 2, 3, 1, 3, 2, p.headlight),
        block(26, 7, 3, 1, 3, 2, p.headlight),
      ];
    case 'van':
      // A boxy four-wheel-drive van, the kind that still crosses the Mongolian countryside.
      return [
        block(3, 0, 0, 4, 1, 4, p.wheel),
        block(15, 0, 0, 4, 1, 4, p.wheel),
        block(0, 1, 1, 22, 11, 12, body),
        block(2, 0, 8, 5, 1, 3, p.glass),
        block(9, 0, 8, 5, 1, 3, p.glass),
        block(16, 0, 8, 4, 1, 3, p.glass),
        block(22, 2, 8, 1, 8, 3, p.glass),
        block(22, 2, 3, 1, 2, 2, p.headlight),
        block(22, 8, 3, 1, 2, 2, p.headlight),
      ];
    case 'bus':
      return [
        block(5, 0, 0, 6, 1, 4, p.wheel),
        block(29, 0, 0, 6, 1, 4, p.wheel),
        block(0, 1, 1, 40, 11, 13, body),
        block(3, 0, 8, 34, 1, 4, p.glass),
        block(40, 2, 7, 1, 8, 5, p.glass),
        block(40, 2, 3, 1, 2, 2, p.headlight),
        block(40, 8, 3, 1, 2, 2, p.headlight),
      ];
    case 'truck':
      return [
        block(4, 0, 0, 5, 1, 4, p.wheel),
        block(14, 0, 0, 5, 1, 4, p.wheel),
        block(26, 0, 0, 5, 1, 4, p.wheel),
        block(0, 1, 1, 24, 11, 13, p.feltShade),
        block(24, 1, 1, 10, 11, 10, body),
        block(27, 0, 6, 5, 1, 3, p.glass),
        block(34, 2, 6, 1, 8, 3, p.glass),
        block(34, 2, 2, 1, 2, 2, p.headlight),
        block(34, 8, 2, 1, 2, 2, p.headlight),
      ];
  }
}

const propCache = new Map<string, VoxelModel>();
const vehicleCache = new Map<string, VoxelModel>();

/** `paletteKey` names the palette (biome + light/dark), so each variant gets its own cached drawing. */
export function propModel(kind: PropKind, palette: WorldPalette, paletteKey: string): VoxelModel {
  const id = `prop:${kind}:${paletteKey}`;
  let model = propCache.get(id);
  if (!model) {
    model = defineModel(id, buildProp(kind, palette));
    propCache.set(id, model);
  }
  return model;
}

/** Vehicles are drawn driving east; `westbound` mirrors them for the lanes that run the other way. */
export function vehicleModel(
  kind: VehicleKind,
  bodyColor: string,
  westbound: boolean,
  palette: WorldPalette,
  paletteKey: string,
): VoxelModel {
  const id = `vehicle:${kind}:${bodyColor}:${westbound ? 'w' : 'e'}:${paletteKey}`;
  let model = vehicleCache.get(id);
  if (!model) {
    const eastbound = defineModel(`vehicle:${kind}:${bodyColor}:${paletteKey}`, buildVehicle(kind, bodyColor, palette));
    model = westbound ? { ...mirrorEastWest(eastbound), id } : { ...eastbound, id };
    vehicleCache.set(id, model);
  }
  return model;
}

/** Every prop and vehicle kind, for the tests that check the models are well formed. */
export const ALL_PROP_KINDS: readonly PropKind[] = [
  'bush',
  'rock',
  'flowers',
  'tuft',
  'tree',
  'pine',
  'saxaul',
  'dune',
  'log',
  'ger',
  'flag',
  'signpost',
  'ovoo',
  'bridge',
];
export const ALL_VEHICLE_KINDS: readonly VehicleKind[] = ['car', 'van', 'bus', 'truck'];
