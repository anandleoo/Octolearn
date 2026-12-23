import { mixColors, shadeColor } from '@/lib/voxel/color';
import { drawModel, paintOrder, VOXELS_PER_TILE } from '@/lib/voxel/drawing';
import { CHARACTER_MODELS } from '@/lib/voxel/models/characters';
import { ALL_PROP_KINDS, ALL_VEHICLE_KINDS, propModel, vehicleModel } from '@/lib/voxel/models/scenery';
import { block, boxesIntersect, defineModel, turnAround, type VoxelModel } from '@/lib/voxel/types';
import { BIOMES, worldPalette } from '@/theme/world';

const HEX = /^#[0-9A-F]{6}$/i;

function expectWellFormed(model: VoxelModel) {
  const { boxes } = model;
  for (let first = 0; first < boxes.length; first++) {
    const a = boxes[first];
    if (!a) continue;
    expect(a.w > 0 && a.d > 0 && a.h > 0).toBe(true);
    expect(a.color).toMatch(HEX);
    for (let second = first + 1; second < boxes.length; second++) {
      const b = boxes[second];
      if (b && boxesIntersect(a, b)) throw new Error(`${model.id}: blocks ${first} and ${second} overlap`);
    }
  }
}

const allSceneryModels = () =>
  BIOMES.flatMap((biome) =>
    [false, true].flatMap((isDark) => {
      const palette = worldPalette(biome, isDark);
      const key = `${biome}-${isDark}`;
      return [
        ...ALL_PROP_KINDS.map((kind) => propModel(kind, palette, key)),
        ...ALL_VEHICLE_KINDS.flatMap((kind) =>
          palette.vehicleBodies.flatMap((body) => [true, false].map((west) => vehicleModel(kind, body, west, palette, key))),
        ),
      ];
    }),
  );

describe('voxel models', () => {
  it('builds every character from separate, non-overlapping blocks', () => {
    for (const model of Object.values(CHARACTER_MODELS)) expectWellFormed(model);
  });

  it('keeps characters about one tile wide, so they fit the crossing column', () => {
    for (const model of Object.values(CHARACTER_MODELS)) {
      expect(model.width).toBeLessThanOrEqual(VOXELS_PER_TILE - 2);
      expect(model.height).toBeLessThanOrEqual(VOXELS_PER_TILE * 1.5);
    }
  });

  it('builds every prop and vehicle in every biome, by day and by evening', () => {
    for (const model of allSceneryModels()) expectWellFormed(model);
  });

  it('turns a model around without changing its size', () => {
    const model = CHARACTER_MODELS.horse;
    const back = turnAround(model);
    expect(back.boxes).toHaveLength(model.boxes.length);
    expectWellFormed(back);
    expect(turnAround(back).boxes).toEqual(model.boxes);
  });
});

describe('painter’s order', () => {
  it('draws the far block first: north, then west, then lower', () => {
    const south = block(0, 0, 0, 4, 4, 4, '#111111');
    const north = block(0, 4, 0, 4, 4, 4, '#222222');
    expect(paintOrder([south, north])).toEqual([north, south]);

    const west = block(0, 0, 0, 4, 4, 4, '#333333');
    const east = block(4, 0, 0, 4, 4, 4, '#444444');
    expect(paintOrder([east, west])).toEqual([west, east]);

    const base = block(0, 0, 0, 4, 4, 4, '#555555');
    const top = block(0, 0, 4, 4, 4, 4, '#666666');
    expect(paintOrder([top, base])).toEqual([base, top]);
  });

  it('turns every model into shaded paths with a sensible size, once', () => {
    for (const model of [...Object.values(CHARACTER_MODELS), ...allSceneryModels()]) {
      const drawing = drawModel(model);
      expect(drawing.paths.length).toBeGreaterThan(0);
      expect(drawing.width).toBeGreaterThan(0);
      expect(drawing.height).toBeGreaterThan(0);
      for (const path of drawing.paths) expect(path.fill).toMatch(HEX);
      expect(drawModel(model)).toBe(drawing);
    }
  });

  it('skips faces another block covers completely', () => {
    const stacked = defineModel('test:stacked', [block(0, 0, 0, 4, 4, 4, '#AA0000'), block(0, 0, 4, 4, 4, 4, '#00AA00')]);
    // Bottom: front and right (its top is covered). Top block: front, right, top.
    expect(drawModel(stacked).paths.map((path) => path.d.split('M').length - 1).reduce((a, b) => a + b, 0)).toBe(5);
  });
});

describe('colour helpers', () => {
  it('shades and mixes', () => {
    expect(shadeColor('#808080', -0.5)).toBe('#404040');
    expect(shadeColor('#000000', 0.5)).toBe('#808080');
    expect(mixColors('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(() => shadeColor('red', 0.1)).toThrow();
  });
});
