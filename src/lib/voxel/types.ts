/**
 * Voxel models are lists of solid blocks. Axes, in voxels:
 * x runs east (screen right), y runs north (away from the camera, up the screen), z runs up.
 * A model "faces" south (towards the camera) unless it is turned.
 */
export interface VoxelBox {
  x: number;
  y: number;
  z: number;
  /** size along x */
  w: number;
  /** size along y */
  d: number;
  /** size along z */
  h: number;
  color: string;
}

export interface VoxelModel {
  /** Unique per model and per orientation; used to cache the drawing. */
  id: string;
  boxes: readonly VoxelBox[];
  /** Bounding size in voxels, after the model was moved so its lowest corner is at 0,0,0. */
  width: number;
  depth: number;
  height: number;
}

/** Shorthand used by the model files: block(x, y, z, w, d, h, colour). */
export function block(x: number, y: number, z: number, w: number, d: number, h: number, color: string): VoxelBox {
  return { x, y, z, w, d, h, color };
}

/** Moves the blocks so the model's lowest south-west corner is 0,0,0 and records its size. */
export function defineModel(id: string, boxes: readonly VoxelBox[]): VoxelModel {
  if (boxes.length === 0) throw new Error(`Model ${id} has no blocks`);
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const minZ = Math.min(...boxes.map((b) => b.z));
  const moved = boxes.map((b) => ({ ...b, x: b.x - minX, y: b.y - minY, z: b.z - minZ }));
  return {
    id,
    boxes: moved,
    width: Math.max(...moved.map((b) => b.x + b.w)),
    depth: Math.max(...moved.map((b) => b.y + b.d)),
    height: Math.max(...moved.map((b) => b.z + b.h)),
  };
}

/** The same model turned to face north (its back to the camera): used while a character hops forward. */
export function turnAround(model: VoxelModel): VoxelModel {
  return {
    ...model,
    id: `${model.id}:back`,
    boxes: model.boxes.map((b) => ({ ...b, x: model.width - (b.x + b.w), y: model.depth - (b.y + b.d) })),
  };
}

/** Mirror image (east and west swapped): a vehicle driving the other way. */
export function mirrorEastWest(model: VoxelModel): VoxelModel {
  return {
    ...model,
    id: `${model.id}:mirrored`,
    boxes: model.boxes.map((b) => ({ ...b, x: model.width - (b.x + b.w) })),
  };
}

/** True when two blocks share some volume (touching faces is fine). Models must never contain such a pair. */
export function boxesIntersect(a: VoxelBox, b: VoxelBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d && a.z < b.z + b.h && b.z < a.z + a.h;
}
