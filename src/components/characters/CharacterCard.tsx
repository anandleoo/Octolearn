import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { CharacterFigure } from '@/components/voxel/CharacterFigure';
import { type CharacterInfo, unlockHint } from '@/lib/characters';
import { fonts, radius, useTheme } from '@/theme';

const FIGURE_SIZE = 76;

interface CharacterCardProps {
  character: CharacterInfo;
  unlocked: boolean;
  selected: boolean;
  /** Progress towards unlocking it (for locked characters). */
  progress: { current: number; target: number };
  onPress: (character: CharacterInfo) => void;
}

/** One character in the collection: the figure, its name, and either "selected", or what it takes to earn it. */
export const CharacterCard = memo(function CharacterCard({ character, unlocked, selected, progress, onPress }: CharacterCardProps) {
  const { colors } = useTheme();
  const hint = unlockHint(character.rule);
  const status = selected ? 'сонгосон' : unlocked ? 'нээлттэй' : `түгжээтэй. ${hint}`;
  return (
    <PressableScale
      onPress={() => onPress(character)}
      feedback={unlocked && !selected ? 'select' : false}
      scaleTo={0.97}
      accessibilityLabel={`${unlocked ? character.name : 'Нууц дүр'}, ${status}`}
      accessibilityState={{ selected, disabled: !unlocked }}
      style={[
        styles.card,
        {
          backgroundColor: selected ? colors.accentSoft : colors.surface,
          borderColor: selected ? colors.accent : colors.border,
        },
      ]}
    >
      {selected ? (
        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
          <Icon name="check" size={14} color={colors.onAccent} strokeWidth={3.2} />
        </View>
      ) : null}
      {!unlocked ? (
        <View style={[styles.badge, { backgroundColor: colors.locked }]}>
          <Icon name="lock" size={13} color={colors.lockedIcon} strokeWidth={2.6} />
        </View>
      ) : null}
      <CharacterFigure id={character.id} size={FIGURE_SIZE} locked={!unlocked} />
      <AppText variant="body" align="center" numberOfLines={1} style={styles.name}>
        {unlocked ? character.name : '???'}
      </AppText>
      {unlocked ? (
        <AppText variant="caption" color={selected ? 'accent' : 'textMuted'} align="center" numberOfLines={2}>
          {selected ? 'Таны дүр' : 'Сонгох'}
        </AppText>
      ) : (
        <View style={styles.locked}>
          <AppText variant="caption" color="textMuted" align="center" numberOfLines={2}>
            {hint}
          </AppText>
          {progress.target > 1 ? (
            <View style={styles.progressRow}>
              <ProgressBar value={progress.current / progress.target} height={5} label={hint} style={styles.bar} />
              <AppText variant="caption" color="textMuted" style={styles.count}>
                {progress.current}/{progress.target}
              </AppText>
            </View>
          ) : null}
        </View>
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 10,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    minHeight: 186,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontFamily: fonts.heavy, marginTop: 4 },
  locked: { alignSelf: 'stretch', gap: 6, alignItems: 'center' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'stretch' },
  bar: { flex: 1, width: undefined },
  count: { fontSize: 11, lineHeight: 14 },
});
