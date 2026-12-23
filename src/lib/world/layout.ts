import { VIEW, VOXELS_PER_TILE } from '@/lib/voxel/drawing';
import type { VoxelModel } from '@/lib/voxel/types';

import { WORLD_COLUMNS } from './buildWorld';

/**
 * Screen geometry of the world, in pixels. Tile 0 is at the bottom of the scroll content and the world grows
 * upward, so moving forward means moving up the screen. Plain numbers and pure functions: the animation
 * worklets copy the layout object and call the same functions on the UI thread.
 *
 * The oblique camera skews each model to the right as it gets deeper, but rows are stacked straight up the
 * screen (no skew between rows), so the crossing column stays at the same x from the start to the finish.
 */
export interface WorldLayout {
  /** Width of the whole view. Ground, roads, rivers and traffic run across all of it. */
  viewWidth: number;
  /** Left edge of the seven play columns, centred when the screen is wider than `MAX_PLAY_WIDTH`. */
  originX: number;
  /** Width of one column. */
  tile: number;
  /** On-screen depth of one row of tiles (the camera looks down, so it is shorter than a tile is wide). */
  rowHeight: number;
  /** Pixels per voxel. */
  voxel: number;
  /** Room above the last row for the ger and the flag of the finish. */
  topPadding: number;
  /** Room below the first row, so the start can scroll clear of whatever covers the bottom of the screen. */
  bottomPadding: number;
  contentHeight: number;
}

/** Wider than this (tablets, desktop browsers) and the tiles would get huge; the play area stops growing. */
export const MAX_PLAY_WIDTH = 480;

/** How far above its row the tallest scenery reaches (the finish flag and ger), in rows. */
const TOP_PADDING_ROWS = 4;
/** Ground below the start, beyond what the bottom overlay covers, in rows. */
const BOTTOM_SLACK_ROWS = 0.5;

/**
 * `bottomOverlay` is how much of the bottom of the view is covered (tab bar, cards): the world adds that much
 * ground below the start, so the start can still be scrolled into the open.
 */
export function makeWorldLayout(viewWidth: number, totalTiles: number, bottomOverlay: number): WorldLayout {
  const playWidth = Math.min(viewWidth, MAX_PLAY_WIDTH);
  const tile = playWidth / WORLD_COLUMNS;
  const rowHeight = tile * VIEW.depth;
  const topPadding = rowHeight * TOP_PADDING_ROWS;
  const bottomPadding = bottomOverlay + rowHeight * BOTTOM_SLACK_ROWS;
  return {
    viewWidth,
    originX: (viewWidth - playWidth) / 2,
    tile,
    rowHeight,
    voxel: tile / VOXELS_PER_TILE,
    topPadding,
    bottomPadding,
    contentHeight: topPadding + totalTiles * rowHeight + bottomPadding,
  };
}

/** Screen y of a tile's south (front) edge. Linear in `tile`, so fractions work while the character hops. */
export function tileSouthY(layout: WorldLayout, tile: number): number {
  'worklet';
  return layout.contentHeight - layout.bottomPadding - tile * layout.rowHeight;
}

/** Screen x of a column's west edge. */
export function columnX(layout: WorldLayout, column: number): number {
  return layout.originX + column * layout.tile;
}

/**
 * How far a model is set in from the west and south edges of the tile(s) it stands on, in voxels, so it stands
 * centred. A model deeper than a tile (the ger) starts at the tile's front edge instead and reaches back.
 */
export function modelInset(model: Pick<VoxelModel, 'width' | 'depth'>, span = 1): { x: number; y: number } {
  return {
    x: (VOXELS_PER_TILE * span - model.width) / 2,
    y: Math.max(0, (VOXELS_PER_TILE - model.depth) / 2),
  };
}

/** Screen position of a model's 0,0,0 corner when it stands centred on a tile (or on `span` tiles side by side). */
export function anchorOnTile(
  layout: WorldLayout,
  model: Pick<VoxelModel, 'width' | 'depth'>,
  column: number,
  tile: number,
  span = 1,
): { x: number; y: number } {
  const inset = modelInset(model, span);
  return {
    // A point set back from the tile's front edge appears further right (the camera's skew).
    x: columnX(layout, column) + (inset.x + inset.y * VIEW.skew) * layout.voxel,
    y: tileSouthY(layout, tile) - inset.y * VIEW.depth * layout.voxel,
  };
}

/**
 * Scroll offset that puts the front edge of `tile` at `anchorY` pixels from the top of the visible area,
 * clamped to the content.
 */
export function cameraScrollFor(layout: WorldLayout, tile: number, viewportHeight: number, anchorY: number): number {
  'worklet';
  const target = tileSouthY(layout, tile) - anchorY;
  return Math.max(0, Math.min(layout.contentHeight - viewportHeight, target));
}
