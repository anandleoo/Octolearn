import type { PropKind, VehicleKind } from '@/lib/voxel/models/scenery';
import type { BiomeId } from '@/theme/world';
import type { Step } from '@/types';

import { hashText, pickWeighted, seededRandom } from './random';

/**
 * The world a course turns into. From the bottom of the screen upwards:
 *
 *   start (unit 1 banner) → for each lesson: road, grass strip → the unit's quiz: river → checkpoint (next unit) …
 *   … the last quiz's river → finish (a ger camp).
 *
 * The character always rests on a safe row (start, strip, checkpoint, finish). Finishing a lesson clears its road
 * and the character hops across; passing a quiz builds a bridge over its river. Everything here is plain data,
 * worked out from the course alone, so the same course always looks the same.
 */

/** Columns across the screen. The character crosses in `CROSSING_COLUMN`; labels sit in the columns to its left. */
export const WORLD_COLUMNS = 7;
export const CROSSING_COLUMN = 4;

/** How many tiles deep each kind of row is. */
export const ROW_TILES = { start: 2, road: 1, strip: 1, river: 2, checkpoint: 2, finish: 3 } as const;
export type RowKind = keyof typeof ROW_TILES;

export interface PropPlacement {
  kind: PropKind;
  column: number;
  /** Tile inside the row, counted from the row's bottom tile. */
  tile: number;
}

export interface TrafficVehicle {
  kind: VehicleKind;
  /** Index into the palette's vehicle colours (the world itself does not know about light or dark mode). */
  colorIndex: number;
  /** Starting point along the lane's loop, 0 to 1. */
  offset: number;
}

export interface Traffic {
  westbound: boolean;
  /** Seconds for a vehicle to drive the whole loop (across the screen and back in from the other side). */
  loopSeconds: number;
  vehicles: TrafficVehicle[];
}

export interface WorldRow {
  kind: RowKind;
  /** Tile index of the row's bottom tile; tile 0 is the bottom of the world. */
  firstTile: number;
  tiles: number;
  /** The lesson or quiz crossed on this row (roads and rivers only). */
  step: Step | null;
  /** Unit whose banner sits on this row (the start and each checkpoint), or null. */
  bannerUnitIndex: number | null;
  props: PropPlacement[];
  traffic: Traffic | null;
  /** Neighbouring safe rows alternate between two shades of ground so they read as separate steps. */
  alternate: boolean;
}

export interface World {
  courseId: string;
  biome: BiomeId;
  rows: WorldRow[];
  totalTiles: number;
  /** `standingTiles[n]` is the tile the character rests on once the first `n` steps are complete. */
  standingTiles: number[];
}

/** What the world needs to know about a course. */
export interface WorldCourse {
  id: string;
  biome: BiomeId;
  steps: readonly Step[];
  unitCount: number;
}

/** Scenery per biome. Tall props stay away from the crossing; flat ones may sit right next to it. */
const SCENERY: Record<BiomeId, { tall: readonly (readonly [PropKind, number])[]; flat: readonly (readonly [PropKind, number])[] }> = {
  steppe: {
    tall: [
      ['bush', 3],
      ['rock', 2],
      ['tree', 1],
    ],
    flat: [
      ['flowers', 3],
      ['tuft', 3],
    ],
  },
  taiga: {
    tall: [
      ['pine', 5],
      ['bush', 2],
      ['rock', 1],
      ['log', 1],
    ],
    flat: [
      ['tuft', 3],
      ['flowers', 1],
    ],
  },
  gobi: {
    tall: [
      ['saxaul', 3],
      ['rock', 3],
    ],
    flat: [
      ['dune', 3],
      ['tuft', 1],
    ],
  },
};

const VEHICLE_MIX: readonly (readonly [VehicleKind, number])[] = [
  ['car', 5],
  ['van', 3],
  ['bus', 1],
  ['truck', 1],
];
/** Must match the length of `vehicleBodies` in theme/world.ts (a test checks this). */
export const VEHICLE_COLOR_COUNT = 7;

/**
 * Columns where random tall props may grow, per row kind. The character is drawn over the scenery, so nothing
 * tall may stand in or next to its column. Rows with a banner keep their left side clear (the banner covers it),
 * and the finish keeps its scenery low around the ger.
 */
const TALL_PROP_COLUMNS: Record<RowKind, readonly number[]> = {
  strip: [0, 1, 2, WORLD_COLUMNS - 1],
  start: [WORLD_COLUMNS - 1],
  checkpoint: [WORLD_COLUMNS - 1],
  finish: [],
  road: [],
  river: [],
};

/** Fixed landmarks: where they stand on their row. */
const LANDMARKS = {
  startSign: { kind: 'signpost', column: 6, tile: 0 },
  checkpointCairn: { kind: 'ovoo', column: 6, tile: 0 },
  // The ger is two tiles wide and sits on the finish's top tile, behind the character.
  finishGer: { kind: 'ger', column: 5, tile: 2 },
  finishFlag: { kind: 'flag', column: 6, tile: 0 },
} as const satisfies Record<string, PropPlacement>;

/** Random props for one tile of a safe row, avoiding columns a landmark already uses. */
function scatterProps(
  biome: BiomeId,
  kind: RowKind,
  tile: number,
  random: () => number,
  taken: ReadonlySet<number>,
): PropPlacement[] {
  const props: PropPlacement[] = [];
  const tallColumns = TALL_PROP_COLUMNS[kind].filter((column) => !taken.has(column));
  const tallCount = Math.min(tallColumns.length, Math.floor(random() * 3));
  for (let placed = 0; placed < tallCount; placed++) {
    const index = Math.floor(random() * tallColumns.length);
    const [column] = tallColumns.splice(index, 1);
    if (column === undefined) break;
    props.push({ kind: pickWeighted(SCENERY[biome].tall, random), column, tile });
  }
  if (random() < 0.4) {
    const column = random() < 0.5 ? CROSSING_COLUMN - 1 : CROSSING_COLUMN + 1;
    if (!taken.has(column)) props.push({ kind: pickWeighted(SCENERY[biome].flat, random), column, tile });
  }
  return props;
}

function makeTraffic(roadNumber: number, random: () => number): Traffic {
  const first = random();
  const vehicles: TrafficVehicle[] = [
    { kind: pickWeighted(VEHICLE_MIX, random), colorIndex: Math.floor(random() * VEHICLE_COLOR_COUNT), offset: first },
  ];
  if (random() < 0.5) {
    vehicles.push({
      kind: pickWeighted(VEHICLE_MIX, random),
      colorIndex: Math.floor(random() * VEHICLE_COLOR_COUNT),
      offset: (first + 0.45 + random() * 0.1) % 1,
    });
  }
  return { westbound: roadNumber % 2 === 1, loopSeconds: 7 + random() * 5, vehicles };
}

export function buildWorld(course: WorldCourse): World {
  const rows: WorldRow[] = [];
  const standingTiles: number[] = [];
  let nextTile = 0;
  let safeRowCount = 0;
  let roadCount = 0;

  const addRow = (kind: RowKind, fields: Partial<Pick<WorldRow, 'step' | 'bannerUnitIndex'>> = {}): WorldRow => {
    const random = seededRandom(hashText(`${course.id}:row:${rows.length}`));
    const isSafe = kind !== 'road' && kind !== 'river';
    const row: WorldRow = {
      kind,
      firstTile: nextTile,
      tiles: ROW_TILES[kind],
      step: fields.step ?? null,
      bannerUnitIndex: fields.bannerUnitIndex ?? null,
      props: [],
      traffic: kind === 'road' ? makeTraffic(roadCount++, random) : null,
      alternate: isSafe && safeRowCount++ % 2 === 1,
    };

    if (isSafe) {
      const landmarks: PropPlacement[] =
        kind === 'start'
          ? [LANDMARKS.startSign]
          : kind === 'checkpoint'
            ? [LANDMARKS.checkpointCairn]
            : kind === 'finish'
              ? [LANDMARKS.finishGer, LANDMARKS.finishFlag]
              : [];
      row.props.push(...landmarks);
      for (let tile = 0; tile < row.tiles; tile++) {
        const taken = new Set(landmarks.filter((landmark) => landmark.tile === tile).map((landmark) => landmark.column));
        row.props.push(...scatterProps(course.biome, kind, tile, random, taken));
      }
    }

    rows.push(row);
    nextTile += row.tiles;
    return row;
  };

  const start = addRow('start', { bannerUnitIndex: 0 });
  standingTiles.push(start.firstTile + start.tiles - 1);

  for (let unitIndex = 0; unitIndex < course.unitCount; unitIndex++) {
    const unitSteps = course.steps.filter((step) => step.unitIndex === unitIndex);
    for (const step of unitSteps) {
      if (step.kind === 'lesson') {
        addRow('road', { step });
        standingTiles.push(addRow('strip').firstTile);
      } else {
        addRow('river', { step });
        const isLastUnit = unitIndex === course.unitCount - 1;
        if (isLastUnit) {
          standingTiles.push(addRow('finish').firstTile + 1);
        } else {
          const checkpoint = addRow('checkpoint', { bannerUnitIndex: unitIndex + 1 });
          standingTiles.push(checkpoint.firstTile + checkpoint.tiles - 1);
        }
      }
    }
  }

  return { courseId: course.id, biome: course.biome, rows, totalTiles: nextTile, standingTiles };
}

/** Tile the character rests on after `completedSteps` steps; clamped, so bad input can never place it off the map. */
export function standingTileFor(world: World, completedSteps: number): number {
  const steps = Number.isFinite(completedSteps) ? Math.floor(completedSteps) : 0;
  const index = Math.min(world.standingTiles.length - 1, Math.max(0, steps));
  return world.standingTiles[index] ?? 0;
}
