import { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { spriteFrame, VoxelSprite } from '@/components/voxel/VoxelSprite';
import type { CharacterId } from '@/lib/characters';
import { VIEW } from '@/lib/voxel/drawing';
import { CHARACTER_MODELS } from '@/lib/voxel/models/characters';
import { turnAround } from '@/lib/voxel/types';
import { CROSSING_COLUMN } from '@/lib/world/buildWorld';
import { anchorOnTile, modelInset, tileSouthY, type WorldLayout } from '@/lib/world/layout';
import { characterEveningTone } from '@/theme/world';

/** Peak height of a hop, in rows. */
const HOP_HEIGHT_ROWS = 0.9;
/** How much the character stretches at the top of a hop (and how much thinner it gets), for a springy feel. */
const STRETCH = 0.08;
const THIN = 0.05;

/** Turned-around models, made once per character (the drawing cache is keyed by their id). */
const backViews = new Map<CharacterId, ReturnType<typeof turnAround>>();
function backViewOf(id: CharacterId) {
  let model = backViews.get(id);
  if (!model) {
    model = turnAround(CHARACTER_MODELS[id]);
    backViews.set(id, model);
  }
  return model;
}

interface HopperProps {
  characterId: CharacterId;
  layout: WorldLayout;
  /** The tile it stands on. Fractions mean mid-hop: the hop's arc is worked out from the fraction. */
  tile: SharedValue<number>;
  /** Facing away while it hops forward, towards the camera while it waits. */
  facingAway: boolean;
  evening: boolean;
}

/**
 * The learner's character in the crossing column. Its position comes from one number, `tile`, so a hop is just
 * that number moving from one whole tile to the next: the arc, the stretch and the shadow all follow from it.
 */
export const Hopper = memo(function Hopper({ characterId, layout, tile, facingAway, evening }: HopperProps) {
  const model = facingAway ? backViewOf(characterId) : CHARACTER_MODELS[characterId];
  const frame = spriteFrame(model, layout.voxel);
  const { voxel } = layout;

  const geometry = useMemo(() => {
    const inset = modelInset(model);
    const anchor = anchorOnTile(layout, model, CROSSING_COLUMN, 0);
    const footprintDepth = model.depth * VIEW.depth * voxel;
    return {
      left: anchor.x + frame.offsetX,
      /** From a tile's front edge to the model's 0,0,0 corner. */
      inset: inset.y * VIEW.depth * voxel,
      shadowWidth: model.width * voxel * 0.95,
      shadowHeight: footprintDepth * 0.8,
      shadowLeft: anchor.x + (model.depth / 2) * VIEW.skew * voxel + model.width * voxel * 0.025,
      shadowRise: footprintDepth * 0.6,
    };
  }, [model, layout, voxel, frame.offsetX]);

  const hopHeight = layout.rowHeight * HOP_HEIGHT_ROWS;
  const { offsetY } = frame;

  const bodyStyle = useAnimatedStyle(() => {
    const phase = tile.value - Math.floor(tile.value);
    const lift = Math.sin(Math.PI * phase);
    return {
      transform: [
        { translateY: tileSouthY(layout, tile.value) - geometry.inset + offsetY - lift * hopHeight },
        { scaleY: 1 + STRETCH * lift },
        { scaleX: 1 - THIN * lift },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const phase = tile.value - Math.floor(tile.value);
    const lift = Math.sin(Math.PI * phase);
    return {
      opacity: 0.22 - 0.1 * lift,
      transform: [
        { translateY: tileSouthY(layout, tile.value) - geometry.inset - geometry.shadowRise },
        { scale: 1 - 0.3 * lift },
      ],
    };
  });

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.shadow,
          {
            left: geometry.shadowLeft,
            width: geometry.shadowWidth,
            height: geometry.shadowHeight,
            borderRadius: geometry.shadowWidth / 2,
          },
          shadowStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[styles.body, { left: geometry.left, width: frame.width, height: frame.height }, bodyStyle]}
      >
        <VoxelSprite model={model} voxel={voxel} tone={evening ? characterEveningTone : undefined} />
      </Animated.View>
    </>
  );
});

const styles = StyleSheet.create({
  body: { position: 'absolute', top: 0, transformOrigin: 'center bottom' },
  shadow: { position: 'absolute', top: 0, backgroundColor: '#000000' },
});
