import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { CharacterFigure } from '@/components/voxel/CharacterFigure';
import { CHARACTERS, type UnlockStats, unlockedCharacters } from '@/lib/characters';
import { radius, useTheme } from '@/theme';

const FIGURE_SIZE = 34;

/** The profile's view of the collection: how many characters are earned, each as a small figure. */
export function CollectionPreview({ stats, onOpen }: { stats: UnlockStats; onOpen: () => void }) {
  const { colors } = useTheme();
  const unlocked = new Set(unlockedCharacters(stats));
  return (
    <PressableScale
      onPress={onOpen}
      scaleTo={0.98}
      accessibilityLabel={`Дүрүүд: ${CHARACTERS.length}-аас ${unlocked.size} нээгдсэн`}
      accessibilityHint="Дүрүүдийн цуглуулгыг нээнэ"
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.header}>
        <AppText variant="heading">Дүрүүд</AppText>
        <View style={styles.count}>
          <AppText variant="caption" color="textMuted">
            {unlocked.size} / {CHARACTERS.length}
          </AppText>
          <Icon name="next" size={18} color={colors.textMuted} />
        </View>
      </View>
      <ProgressBar value={unlocked.size / CHARACTERS.length} height={6} label="Нээгдсэн дүрүүд" />
      <View style={styles.figures}>
        {CHARACTERS.map((character) => (
          <CharacterFigure
            key={character.id}
            id={character.id}
            size={FIGURE_SIZE}
            locked={!unlocked.has(character.id)}
            pedestal={false}
          />
        ))}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 16, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
});
