import { StyleSheet, View } from 'react-native';

import { VoxelSprite } from '@/components/voxel/VoxelSprite';
import { drawModel } from '@/lib/voxel/drawing';
import { CHARACTER_MODELS } from '@/lib/voxel/models/characters';
import { radius, useTheme } from '@/theme';

/** Share of the tile the mascot fills. The app icon (assets/icon.png) is drawn from the same model and ratio. */
const MASCOT_SCALE = 0.68;

/** The Hopwise logo: Хоп, the white block mascot, on an accent-coloured tile. */
export function BrandMark({ size = 56 }: { size?: number }) {
  const { colors } = useTheme();
  const model = CHARACTER_MODELS.hop;
  const drawing = drawModel(model);
  const voxel = (size * MASCOT_SCALE) / Math.max(drawing.width, drawing.height);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.tile, { width: size, height: size, borderRadius: size * (radius.md / 56), backgroundColor: colors.accent }]}
    >
      <VoxelSprite model={model} voxel={voxel} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });
