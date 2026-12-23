import { StyleSheet, View } from 'react-native';

import type { CharacterId } from '@/lib/characters';
import { useTheme } from '@/theme';

import { CharacterFigure } from '../voxel/CharacterFigure';
import { AppText } from './AppText';

interface AvatarProps {
  name: string;
  size?: number;
  /** Shows the learner's character instead of the first letter of their name. */
  characterId?: CharacterId;
}

/** A circle with the learner's character, or the first letter of their name. */
export function Avatar({ name, size = 88, characterId }: AvatarProps) {
  const { colors } = useTheme();
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <View
      accessibilityLabel={`${name} аватар`}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSoft }]}
    >
      {characterId ? (
        <CharacterFigure id={characterId} size={size * 0.72} pedestal={false} />
      ) : (
        <AppText variant="display" color="accent" style={{ fontSize: size * 0.42, lineHeight: size * 0.55 }}>
          {initial}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
