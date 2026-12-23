import { memo, useMemo } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import { drawModel, type DrawnPath } from '@/lib/voxel/drawing';
import type { VoxelModel } from '@/lib/voxel/types';

/**
 * A thin outline in each face's own colour. Without it, anti-aliasing leaves hairline gaps where two faces meet.
 * In voxel units, so it scales with the model.
 */
const SEAM_WIDTH = 0.3;

/** Recolouring applied to every face (evening light). Pass a module-level function, so memoising works. */
export type ColorTone = (color: string) => string;

function toned(paths: DrawnPath[], tone: ColorTone | undefined): DrawnPath[] {
  return tone ? paths.map((path) => ({ d: path.d, fill: tone(path.fill) })) : paths;
}

/** The model's faces as SVG paths, for drawing inside an existing <Svg> (the world rows do this). */
export function VoxelPaths({ model, tone }: { model: VoxelModel; tone?: ColorTone }) {
  const paths = toned(drawModel(model).paths, tone);
  return (
    <>
      {paths.map((path, index) => (
        <Path key={index} d={path.d} fill={path.fill} stroke={path.fill} strokeWidth={SEAM_WIDTH} strokeLinejoin="round" />
      ))}
    </>
  );
}

/** Draws a model at `x, y` (its 0,0,0 corner) inside a parent <Svg>, `voxel` pixels per voxel. */
export function PlacedModel({ model, x, y, voxel, tone }: { model: VoxelModel; x: number; y: number; voxel: number; tone?: ColorTone }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${voxel})`}>
      <VoxelPaths model={model} tone={tone} />
    </G>
  );
}

/** Size of a model's drawing in pixels, and where its 0,0,0 corner sits inside that box. */
export function spriteFrame(model: VoxelModel, voxel: number) {
  const drawing = drawModel(model);
  return {
    width: drawing.width * voxel,
    height: drawing.height * voxel,
    /** Offset from the model's 0,0,0 corner to the drawing's top-left corner. */
    offsetX: drawing.minX * voxel,
    offsetY: drawing.minY * voxel,
  };
}

interface VoxelSpriteProps {
  model: VoxelModel;
  /** Pixels per voxel. */
  voxel: number;
  tone?: ColorTone;
}

/** A model as its own small SVG image (characters, vehicles, cards). */
export const VoxelSprite = memo(function VoxelSprite({ model, voxel, tone }: VoxelSpriteProps) {
  const drawing = drawModel(model);
  const paths = useMemo(() => toned(drawing.paths, tone), [drawing, tone]);
  return (
    <Svg
      width={drawing.width * voxel}
      height={drawing.height * voxel}
      viewBox={`${drawing.minX} ${drawing.minY} ${drawing.width} ${drawing.height}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {paths.map((path, index) => (
        <Path key={index} d={path.d} fill={path.fill} stroke={path.fill} strokeWidth={SEAM_WIDTH} strokeLinejoin="round" />
      ))}
    </Svg>
  );
});
