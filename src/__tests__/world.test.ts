import { courses } from '@/lib/curriculum';
import { FLAT_PROPS } from '@/lib/voxel/models/scenery';
import {
  buildWorld,
  CROSSING_COLUMN,
  standingTileFor,
  VEHICLE_COLOR_COUNT,
  type World,
  WORLD_COLUMNS,
} from '@/lib/world/buildWorld';
import { BIOMES, worldPalette } from '@/theme/world';

const worlds: World[] = courses.map((course) =>
  buildWorld({ id: course.id, biome: course.biome, steps: course.steps, unitCount: course.units.length }),
);

describe('building a world from a course', () => {
  it('goes start → roads and rivers → finish, crossing every step once and in order', () => {
    courses.forEach((course, index) => {
      const world = worlds[index] as World;
      expect(world.rows[0]?.kind).toBe('start');
      expect(world.rows[world.rows.length - 1]?.kind).toBe('finish');
      const crossed = world.rows.filter((row) => row.step).map((row) => row.step?.id);
      expect(crossed).toEqual(course.steps.map((step) => step.id));
      for (const row of world.rows) {
        if (row.step) expect(row.kind).toBe(row.step.kind === 'lesson' ? 'road' : 'river');
      }
    });
  });

  it('stacks rows without gaps', () => {
    for (const world of worlds) {
      let tile = 0;
      for (const row of world.rows) {
        expect(row.firstTile).toBe(tile);
        tile += row.tiles;
      }
      expect(world.totalTiles).toBe(tile);
    }
  });

  it('has one resting tile per number of finished steps, always on a safe row and always moving forward', () => {
    courses.forEach((course, index) => {
      const world = worlds[index] as World;
      expect(world.standingTiles).toHaveLength(course.steps.length + 1);
      world.standingTiles.forEach((tile, step) => {
        const row = world.rows.find((candidate) => tile >= candidate.firstTile && tile < candidate.firstTile + candidate.tiles);
        expect(row && row.kind !== 'road' && row.kind !== 'river').toBe(true);
        if (step > 0) expect(tile).toBeGreaterThan(world.standingTiles[step - 1] ?? Infinity);
      });
    });
  });

  it('never places the character off the map, whatever number it is given', () => {
    const world = worlds[0] as World;
    expect(standingTileFor(world, -5)).toBe(world.standingTiles[0]);
    expect(standingTileFor(world, 999)).toBe(world.standingTiles[world.standingTiles.length - 1]);
    expect(standingTileFor(world, Number.NaN)).toBe(world.standingTiles[0]);
  });

  it('is the same every time for the same course', () => {
    const course = courses[0];
    if (!course) throw new Error('no course');
    const again = buildWorld({ id: course.id, biome: course.biome, steps: course.steps, unitCount: course.units.length });
    expect(JSON.stringify(again.rows.map(({ step, ...row }) => ({ ...row, step: step?.id })))).toBe(
      JSON.stringify((worlds[0] as World).rows.map(({ step, ...row }) => ({ ...row, step: step?.id }))),
    );
  });

  it('keeps the crossing clear: nothing in it, and only low props right next to it', () => {
    for (const world of worlds) {
      for (const row of world.rows) {
        for (const prop of row.props) {
          expect(prop.column).toBeGreaterThanOrEqual(0);
          expect(prop.column).toBeLessThan(WORLD_COLUMNS);
          expect(prop.column).not.toBe(CROSSING_COLUMN);
          const nextToCrossing = Math.abs(prop.column - CROSSING_COLUMN) === 1;
          // The finish ger stands behind the character's resting tile, so it may be close.
          const behindCharacter = row.kind === 'finish' && prop.tile === row.tiles - 1;
          if (nextToCrossing && !behindCharacter) expect(FLAT_PROPS.has(prop.kind)).toBe(true);
        }
      }
    }
  });

  it('puts traffic on roads only, in colours the palettes have', () => {
    for (const biome of BIOMES) {
      expect(worldPalette(biome, false).vehicleBodies).toHaveLength(VEHICLE_COLOR_COUNT);
      expect(worldPalette(biome, true).vehicleBodies).toHaveLength(VEHICLE_COLOR_COUNT);
    }
    for (const world of worlds) {
      for (const row of world.rows) {
        expect(row.traffic !== null).toBe(row.kind === 'road');
        for (const vehicle of row.traffic?.vehicles ?? []) {
          expect(vehicle.colorIndex).toBeLessThan(VEHICLE_COLOR_COUNT);
          expect(vehicle.offset).toBeGreaterThanOrEqual(0);
          expect(vehicle.offset).toBeLessThan(1);
        }
      }
    }
  });

  it('gives each course its own scenery', () => {
    expect(new Set(courses.map((course) => course.biome)).size).toBe(courses.length);
  });
});
