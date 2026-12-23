import { FACE_SHADE, type FaceSide, shadeColor } from './color';
import type { VoxelBox, VoxelModel } from './types';

/** Voxels across one tile of the world (a road lane is one tile deep). Models are authored on this grid. */
export const VOXELS_PER_TILE = 16;

/**
 * The camera. Instead of a true 3D camera the app uses an oblique view, which keeps the lanes level across
 * the phone (easy to read and to tap) while blocks still show three sides:
 * - `depth`: on screen, one voxel northward moves up this many voxel-widths (the camera looks down at ~40°);
 * - `height`: one voxel upward moves up this many voxel-widths;
 * - `skew`: one voxel northward also moves right this much, which reveals each block's east side.
 */
export const VIEW = { depth: 0.62, height: 0.8, skew: 0.3 } as const;

/** Where a model-space point lands on screen, in voxel-widths. Screen y grows downward, so "up" is negative. */
export function projectPoint(x: number, y: number, z: number): { x: number; y: number } {
  return { x: x + y * VIEW.skew, y: -(y * VIEW.depth + z * VIEW.height) };
}

interface ScreenBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Screen rectangle covered by a block. The projection is linear, so two opposite corners decide it. */
function projectedBounds(box: VoxelBox): ScreenBounds {
  return {
    minX: box.x + box.y * VIEW.skew,
    maxX: box.x + box.w + (box.y + box.d) * VIEW.skew,
    minY: -((box.y + box.d) * VIEW.depth + (box.z + box.h) * VIEW.height),
    maxY: -(box.y * VIEW.depth + box.z * VIEW.height),
  };
}

const OVERLAP_EPSILON = 1e-6;
const boundsOverlap = (a: ScreenBounds, b: ScreenBounds) =>
  a.minX < b.maxX - OVERLAP_EPSILON &&
  b.minX < a.maxX - OVERLAP_EPSILON &&
  a.minY < b.maxY - OVERLAP_EPSILON &&
  b.minY < a.maxY - OVERLAP_EPSILON;

/**
 * Which of two separate blocks must be drawn first (it is further from the camera).
 * The camera sits south, east and above, so "further" means north, west or below. Two blocks that do not
 * share any volume are always split by at least one axis, and when their drawings overlap every splitting
 * axis gives the same answer, so the first one found is enough.
 */
function drawnFirst(a: VoxelBox, b: VoxelBox): 'a' | 'b' | null {
  if (a.y >= b.y + b.d) return 'a';
  if (b.y >= a.y + a.d) return 'b';
  if (a.x + a.w <= b.x) return 'a';
  if (b.x + b.w <= a.x) return 'b';
  if (a.z + a.h <= b.z) return 'a';
  if (b.z + b.h <= a.z) return 'b';
  return null;
}

/** Rough distance from the camera, only used to break ties (and to recover from a badly built model). */
const farness = (box: VoxelBox) => box.y + box.d / 2 - (box.x + box.w / 2) * 0.01 - (box.z + box.h / 2) * 0.001;

/**
 * Painter's order: back to front, so nearer blocks are painted over farther ones.
 * A plain sort cannot do this correctly (the "is behind" relation is only defined for overlapping pairs),
 * so it is a topological sort over the pairs whose drawings overlap. Models are small, so O(n²) is fine.
 */
export function paintOrder(boxes: readonly VoxelBox[]): VoxelBox[] {
  const count = boxes.length;
  const bounds = boxes.map(projectedBounds);
  const drawnAfter: number[][] = boxes.map(() => []);
  const waitingOn: number[] = boxes.map(() => 0);

  for (let first = 0; first < count; first++) {
    for (let second = first + 1; second < count; second++) {
      const firstBounds = bounds[first];
      const secondBounds = bounds[second];
      const firstBox = boxes[first];
      const secondBox = boxes[second];
      if (!firstBounds || !secondBounds || !firstBox || !secondBox) continue;
      if (!boundsOverlap(firstBounds, secondBounds)) continue;
      const order = drawnFirst(firstBox, secondBox);
      if (order === 'a') {
        drawnAfter[first]?.push(second);
        waitingOn[second] = (waitingOn[second] ?? 0) + 1;
      } else if (order === 'b') {
        drawnAfter[second]?.push(first);
        waitingOn[first] = (waitingOn[first] ?? 0) + 1;
      }
    }
  }

  const ordered: VoxelBox[] = [];
  const placed = boxes.map(() => false);
  for (let step = 0; step < count; step++) {
    // Ties keep the authored order, so the same model always draws the same way.
    let next = placed.findIndex((isPlaced, index) => !isPlaced && waitingOn[index] === 0);
    if (next === -1) {
      // Only reachable if two blocks intersect (tests forbid that). Fall back to distance so nothing is dropped.
      let farthest = -1;
      for (let index = 0; index < count; index++) {
        const candidate = boxes[index];
        const current = boxes[farthest];
        if (placed[index] || !candidate) continue;
        if (farthest === -1 || !current || farness(candidate) > farness(current)) farthest = index;
      }
      next = farthest;
    }
    const box = boxes[next];
    if (!box) break;
    placed[next] = true;
    ordered.push(box);
    for (const later of drawnAfter[next] ?? []) waitingOn[later] = (waitingOn[later] ?? 0) - 1;
  }
  return ordered;
}

/** A face is skipped when another block lies flat against it and covers it completely. */
function isFaceCovered(box: VoxelBox, side: FaceSide, others: readonly VoxelBox[]): boolean {
  return others.some((other) => {
    if (other === box) return false;
    if (side === 'top') {
      return (
        other.z === box.z + box.h &&
        other.x <= box.x &&
        other.x + other.w >= box.x + box.w &&
        other.y <= box.y &&
        other.y + other.d >= box.y + box.d
      );
    }
    if (side === 'front') {
      return (
        other.y + other.d === box.y &&
        other.x <= box.x &&
        other.x + other.w >= box.x + box.w &&
        other.z <= box.z &&
        other.z + other.h >= box.z + box.h
      );
    }
    return (
      other.x === box.x + box.w &&
      other.y <= box.y &&
      other.y + other.d >= box.y + box.d &&
      other.z <= box.z &&
      other.z + other.h >= box.z + box.h
    );
  });
}

/** The four corners of one visible side, in model space, going round the face. */
function faceCorners(box: VoxelBox, side: FaceSide): [number, number, number][] {
  const { x, y, z, w, d, h } = box;
  if (side === 'top') {
    return [
      [x, y, z + h],
      [x + w, y, z + h],
      [x + w, y + d, z + h],
      [x, y + d, z + h],
    ];
  }
  if (side === 'front') {
    return [
      [x, y, z],
      [x + w, y, z],
      [x + w, y, z + h],
      [x, y, z + h],
    ];
  }
  return [
    [x + w, y, z],
    [x + w, y + d, z],
    [x + w, y + d, z + h],
    [x + w, y, z + h],
  ];
}

/** Two decimals is far finer than a pixel and keeps the path strings short. */
const round = (value: number) => Math.round(value * 100) / 100;

export interface DrawnPath {
  /** SVG path data in voxel-width units. */
  d: string;
  fill: string;
}

export interface ModelDrawing {
  /** Back to front. Neighbouring faces of the same colour are merged into one path. */
  paths: DrawnPath[];
  /** The drawing's box in voxel-width units (the SVG viewBox). The model's 0,0,0 corner sits at 0,0. */
  minX: number;
  minY: number;
  width: number;
  height: number;
}

/** Faces drawn in this order inside one block: the three never overlap each other, so any order works. */
const SIDES: FaceSide[] = ['front', 'right', 'top'];
const drawings = new Map<string, ModelDrawing>();

/** Turns a model into flat, shaded SVG paths. Cached by model id: every model is worked out once per session. */
export function drawModel(model: VoxelModel): ModelDrawing {
  const cached = drawings.get(model.id);
  if (cached) return cached;

  const paths: DrawnPath[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const box of paintOrder(model.boxes)) {
    for (const side of SIDES) {
      if (isFaceCovered(box, side, model.boxes)) continue;
      const points = faceCorners(box, side).map(([x, y, z]) => projectPoint(x, y, z));
      for (const point of points) {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }
      const outline = `M${points.map((point) => `${round(point.x)} ${round(point.y)}`).join('L')}Z`;
      const fill = shadeColor(box.color, FACE_SHADE[side]);
      const previous = paths[paths.length - 1];
      if (previous && previous.fill === fill) previous.d += outline;
      else paths.push({ d: outline, fill });
    }
  }

  const drawing = { paths, minX, minY, width: maxX - minX, height: maxY - minY };
  drawings.set(model.id, drawing);
  return drawing;
}
