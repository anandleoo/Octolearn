import { Fragment, memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';

import { PlacedModel, spriteFrame, VoxelSprite } from '@/components/voxel/VoxelSprite';
import { FACE_SHADE, shadeColor } from '@/lib/voxel/color';
import { drawModel, VIEW } from '@/lib/voxel/drawing';
import { type PropKind, propModel, vehicleModel } from '@/lib/voxel/models/scenery';
import type { VoxelModel } from '@/lib/voxel/types';
import { CROSSING_COLUMN, type Traffic, type TrafficVehicle, type WorldRow } from '@/lib/world/buildWorld';
import { anchorOnTile, columnX, modelInset, tileSouthY, type WorldLayout } from '@/lib/world/layout';
import { hashText, seededRandom } from '@/lib/world/random';
import type { WorldPalette } from '@/theme/world';

/** Grass and sand sit a little higher than roads: this much of their front face shows, in voxels. */
const GROUND_LIP_VOXELS = 2;
/** Rivers sit lower still: the earth bank on their far side shows this many voxels. */
const BANK_VOXELS = 4;
/** Props that stand on two tiles side by side. */
const PROP_SPAN: Partial<Record<PropKind, number>> = { ger: 2 };
/** Room for the longest vehicle (the bus is 41 voxels) to drive fully off screen before it comes back. */
const VEHICLE_RUNOFF_VOXELS = 44;

interface Palette {
  palette: WorldPalette;
  /** Names the palette (biome and time of day), so the cached models of one palette are never reused for another. */
  paletteKey: string;
}

interface Placed {
  model: VoxelModel;
  x: number;
  y: number;
}

/** Models on a row, in painting order: the back tile first, and west before east within a tile. */
function placeRowModels(row: WorldRow, layout: WorldLayout, done: boolean, palette: WorldPalette, paletteKey: string): Placed[] {
  const items = [...row.props].sort((a, b) => b.tile - a.tile || a.column - b.column);
  const placed: Placed[] = items.map((prop) => {
    const model = propModel(prop.kind, palette, paletteKey);
    const at = anchorOnTile(layout, model, prop.column, row.firstTile + prop.tile, PROP_SPAN[prop.kind] ?? 1);
    return { model, ...at };
  });
  if (row.kind === 'river' && done) {
    // A passed quiz leaves a bridge across its river, one plank section per tile, far section first.
    const bridge = propModel('bridge', palette, paletteKey);
    for (let tile = row.tiles - 1; tile >= 0; tile--) {
      placed.push({ model: bridge, ...anchorOnTile(layout, bridge, CROSSING_COLUMN, row.firstTile + tile) });
    }
  }
  return placed;
}

/** Lane markings: short dashes along the middle of a road, one per column, across the whole view. */
function roadDashes(layout: WorldLayout, centerY: number, skipColumn: number | null, color: string) {
  const dashes = [];
  const firstColumn = -Math.ceil(layout.originX / layout.tile);
  const lastColumn = Math.ceil((layout.viewWidth - layout.originX) / layout.tile);
  const height = Math.max(1.5, layout.voxel * 0.6);
  for (let column = firstColumn; column < lastColumn; column++) {
    if (column === skipColumn) continue;
    dashes.push(
      <Rect
        key={column}
        x={columnX(layout, column) + layout.tile * 0.3}
        y={centerY - height / 2}
        width={layout.tile * 0.4}
        height={height}
        fill={color}
        opacity={0.75}
      />,
    );
  }
  return dashes;
}

/** A zebra crossing: bars running along the road, which the character steps over one after another. */
function zebra(layout: WorldLayout, northY: number, color: string) {
  const bars = 3;
  const slot = layout.rowHeight / bars;
  return Array.from({ length: bars }, (_, index) => (
    <Rect
      key={`zebra-${index}`}
      x={columnX(layout, CROSSING_COLUMN) + layout.tile * 0.14}
      y={northY + slot * index + slot * 0.25}
      width={layout.tile * 0.72}
      height={slot * 0.5}
      fill={color}
    />
  ));
}

/** A chequered finish line across the whole view. */
function finishLine(layout: WorldLayout, y: number, light: string, dark: string) {
  const size = layout.rowHeight * 0.28;
  const columns = Math.ceil(layout.viewWidth / size);
  const squares = [];
  for (let column = 0; column < columns; column++) {
    for (let line = 0; line < 2; line++) {
      squares.push(
        <Rect
          key={`${column}-${line}`}
          x={column * size}
          y={y - size * (2 - line)}
          width={size}
          height={size}
          fill={(column + line) % 2 === 0 ? light : dark}
        />,
      );
    }
  }
  return squares;
}

/** Ripples on a river, at fixed spots per river so they never jump around between renders. */
function ripples(row: WorldRow, layout: WorldLayout, northY: number, southY: number, color: string) {
  const random = seededRandom(hashText(`ripples:${row.firstTile}`));
  const top = northY + BANK_VOXELS * VIEW.height * layout.voxel;
  return Array.from({ length: 5 }, (_, index) => (
    <Rect
      key={`ripple-${index}`}
      x={random() * layout.viewWidth}
      y={top + (0.15 + random() * 0.7) * (southY - top)}
      width={layout.tile * (0.3 + random() * 0.3)}
      height={Math.max(1.5, layout.voxel * 0.5)}
      rx={1}
      fill={color}
      opacity={0.8}
    />
  ));
}

interface RowProps extends Palette {
  row: WorldRow;
  layout: WorldLayout;
  /** The row's lesson or quiz is complete. */
  done: boolean;
}

/**
 * One row of the world as one SVG: its ground, its markings and the models standing on it. The SVG reaches
 * above the row as far as its tallest model, so a tree's crown can overlap the row behind it.
 */
const WorldRowView = memo(function WorldRowView({ row, layout, done, palette, paletteKey }: RowProps) {
  const southY = tileSouthY(layout, row.firstTile);
  const northY = tileSouthY(layout, row.firstTile + row.tiles);
  // No useMemo: the component is memoised and these are all its props, so it only re-renders when they change.
  const models = placeRowModels(row, layout, done, palette, paletteKey);
  const top = Math.floor(Math.min(northY, ...models.map((item) => item.y + drawModel(item.model).minY * layout.voxel)));
  const height = Math.ceil(southY - top);
  const width = layout.viewWidth;

  let ground;
  if (row.kind === 'road') {
    ground = (
      <>
        <Rect x={0} y={northY} width={width} height={southY - northY} fill={palette.road} />
        {roadDashes(layout, (northY + southY) / 2, done ? CROSSING_COLUMN : null, palette.roadLine)}
        {done && zebra(layout, northY, palette.zebra)}
      </>
    );
  } else if (row.kind === 'river') {
    ground = (
      <>
        <Rect x={0} y={northY} width={width} height={southY - northY} fill={palette.water} />
        <Rect x={0} y={northY} width={width} height={BANK_VOXELS * VIEW.height * layout.voxel} fill={palette.bank} />
        {ripples(row, layout, northY, southY, palette.waterLine)}
      </>
    );
  } else {
    const fill = row.alternate ? palette.groundAlt : palette.ground;
    const lip = GROUND_LIP_VOXELS * VIEW.height * layout.voxel;
    ground = (
      <>
        <Rect x={0} y={northY} width={width} height={southY - northY} fill={fill} />
        <Rect x={0} y={southY - lip} width={width} height={lip} fill={shadeColor(fill, FACE_SHADE.front)} />
        {row.kind === 'finish' && finishLine(layout, tileSouthY(layout, row.firstTile + 1), palette.zebra, palette.road)}
      </>
    );
  }

  return (
    <Svg style={[styles.layer, { top }]} width={width} height={height} viewBox={`0 ${top} ${width} ${height}`}>
      {ground}
      {models.map((item, index) => (
        <PlacedModel key={index} model={item.model} x={item.x} y={item.y} voxel={layout.voxel} />
      ))}
    </Svg>
  );
});

interface VehicleProps extends Palette {
  vehicle: TrafficVehicle;
  traffic: Traffic;
  southY: number;
  layout: WorldLayout;
  clock: SharedValue<number>;
}

/** One vehicle driving its lane in a loop. Its position is worked out from the shared clock on the UI thread. */
function Vehicle({ vehicle, traffic, southY, layout, clock, palette, paletteKey }: VehicleProps) {
  const body = palette.vehicleBodies[vehicle.colorIndex] ?? palette.road;
  const model = vehicleModel(vehicle.kind, body, traffic.westbound, palette, paletteKey);
  const frame = spriteFrame(model, layout.voxel);
  const top = southY - modelInset(model).y * VIEW.depth * layout.voxel + frame.offsetY;
  const runoff = VEHICLE_RUNOFF_VOXELS * layout.voxel;
  const travel = layout.viewWidth + 2 * runoff;
  const { offset } = vehicle;
  const { loopSeconds, westbound } = traffic;

  const style = useAnimatedStyle(() => {
    const progress = (offset + clock.value / loopSeconds) % 1;
    const along = westbound ? 1 - progress : progress;
    return { transform: [{ translateX: along * travel - runoff }] };
  });

  return (
    <Animated.View style={[styles.vehicle, { top, width: frame.width, height: frame.height }, style]}>
      <VoxelSprite model={model} voxel={layout.voxel} />
    </Animated.View>
  );
}

interface SceneryProps extends Palette {
  rows: readonly WorldRow[];
  layout: WorldLayout;
  /** Ids of the completed lessons and quizzes. */
  doneSteps: ReadonlySet<string>;
  /** Seconds of traffic time; stands still while the world is off screen. */
  clock: SharedValue<number>;
}

/**
 * Everything that is only to look at: rows from the far end down to the start, so nearer rows (and their tall
 * props) cover farther ones, and each road's traffic between its own row and the row in front of it.
 * Roads whose lesson is done are quiet: the traffic stops and a zebra crossing marks where the character crossed.
 */
export const WorldScenery = memo(function WorldScenery({ rows, layout, doneSteps, clock, palette, paletteKey }: SceneryProps) {
  const farToNear = useMemo(() => [...rows].reverse(), [rows]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {farToNear.map((row) => {
        const done = row.step ? doneSteps.has(row.step.id) : false;
        const southY = tileSouthY(layout, row.firstTile);
        return (
          <Fragment key={row.firstTile}>
            <WorldRowView row={row} layout={layout} done={done} palette={palette} paletteKey={paletteKey} />
            {row.traffic && !done
              ? row.traffic.vehicles.map((vehicle, index) => (
                  <Vehicle
                    key={`${row.firstTile}-${index}`}
                    vehicle={vehicle}
                    traffic={row.traffic as Traffic}
                    southY={southY}
                    layout={layout}
                    clock={clock}
                    palette={palette}
                    paletteKey={paletteKey}
                  />
                ))
              : null}
          </Fragment>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0 },
  vehicle: { position: 'absolute', left: 0 },
});
