import { VOXELS_PER_TILE } from '../drawing';
import { block, defineModel, type VoxelModel } from '../types';

/** Thickness of the ground tile a figure stands on, in voxels. */
const PEDESTAL_HEIGHT = 3;

const figureCache = new Map<string, VoxelModel>();

/**
 * A model standing centred on one tile of ground, like a collectible figure on its base.
 * Built once per model and ground colour (the drawing cache is keyed by the id).
 */
export function onPedestal(model: VoxelModel, groundColor: string): VoxelModel {
  const id = `${model.id}:pedestal:${groundColor}`;
  const cached = figureCache.get(id);
  if (cached) return cached;
  const shiftX = Math.floor((VOXELS_PER_TILE - model.width) / 2);
  const shiftY = Math.floor((VOXELS_PER_TILE - model.depth) / 2);
  const figure = defineModel(id, [
    block(0, 0, 0, VOXELS_PER_TILE, VOXELS_PER_TILE, PEDESTAL_HEIGHT, groundColor),
    // Lifted onto the base, so no block of the model can overlap the base.
    ...model.boxes.map((box) => ({ ...box, x: box.x + shiftX, y: box.y + shiftY, z: box.z + PEDESTAL_HEIGHT })),
  ]);
  figureCache.set(id, figure);
  return figure;
}
