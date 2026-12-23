import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CharacterId } from '@/lib/characters';
import { drawModel } from '@/lib/voxel/drawing';
import { CHARACTER_MODELS } from '@/lib/voxel/models/characters';
import { onPedestal } from '@/lib/voxel/models/pedestal';
import { useTheme } from '@/theme';
import { DEFAULT_BIOME, statueTone, worldPalette } from '@/theme/world';

import { VoxelSprite } from './VoxelSprite';

interface CharacterFigureProps {
  id: CharacterId;
  /** The figure is scaled to fit a square of this many pixels. */
  size: number;
  /** Not earned yet: drawn as a grey statue, so the shape is a hint but the animal stays a surprise. */
  locked?: boolean;
  /** Stand it on a small block of ground. */
  pedestal?: boolean;
}

/** A character outside the world: in the collection, on the profile, in avatars and on result screens. */
export const CharacterFigure = memo(function CharacterFigure({ id, size, locked = false, pedestal = true }: CharacterFigureProps) {
  const { isDark } = useTheme();
  const character = CHARACTER_MODELS[id];
  const model = pedestal ? onPedestal(character, worldPalette(DEFAULT_BIOME, isDark).ground) : character;
  const drawing = drawModel(model);
  const voxel = size / Math.max(drawing.width, drawing.height);
  return (
    <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <VoxelSprite model={model} voxel={voxel} tone={locked ? statueTone(isDark) : undefined} />
    </View>
  );
});

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'flex-end' } });
