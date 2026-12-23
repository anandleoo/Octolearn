import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CharacterCard } from '@/components/characters/CharacterCard';
import { CollapsingHeader } from '@/components/navigation/CollapsingHeader';
import { TAB_BAR_CLEARANCE } from '@/components/navigation/FloatingTabBar';
import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { Reveal } from '@/components/ui/Reveal';
import { Screen } from '@/components/ui/Screen';
import { CharacterFigure } from '@/components/voxel/CharacterFigure';
import { useScreenScroll } from '@/hooks/useTabBarCollapse';
import { type CharacterInfo, CHARACTERS, getCharacter, unlockHint, unlockProgress } from '@/lib/characters';
import { haptic } from '@/lib/haptics';
import { useProgress, useProgressStore } from '@/store/progressStore';
import { showToast } from '@/store/toastStore';

const SCREEN = 'characters';
const COLUMNS = 2;

/** Splits a list into rows of `size` items, for a grid that keeps every card the same width. */
function inRows<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) rows.push(items.slice(index, index + size));
  return rows;
}

/** The character collection: who crosses the world for you, and what it takes to earn the others. */
export default function CharactersScreen() {
  const { onScroll, scrollY } = useScreenScroll();
  const { unlockStats, characterId } = useProgress();
  const selectCharacter = useProgressStore((s) => s.selectCharacter);
  const active = getCharacter(characterId);

  const cards = useMemo(
    () => CHARACTERS.map((character) => ({ character, ...unlockProgress(character.rule, unlockStats) })),
    [unlockStats],
  );
  const unlockedCount = cards.filter((card) => card.unlocked).length;

  const choose = useCallback(
    (character: CharacterInfo) => {
      const card = cards.find((item) => item.character.id === character.id);
      if (!card?.unlocked) {
        haptic('error');
        showToast(unlockHint(character.rule));
        return;
      }
      if (character.id === characterId) return;
      if (selectCharacter(character.id)) showToast(`${character.name} одоо таны дүр`, 'success');
    },
    [cards, characterId, selectCharacter],
  );

  return (
    <Screen>
      <CollapsingHeader title="Дүрүүд" scrollY={scrollY} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_CLEARANCE }]}
      >
        <Reveal once={SCREEN} index={1}>
          <Card style={styles.hero}>
            <CharacterFigure id={active.id} size={112} />
            <View style={styles.heroText}>
              <Pill label={`${unlockedCount} / ${CHARACTERS.length} нээгдсэн`} tone="accent" icon="characters" />
              <AppText variant="title" numberOfLines={1}>
                {active.name}
              </AppText>
              <AppText variant="body" color="textMuted">
                {active.blurb}
              </AppText>
            </View>
          </Card>
        </Reveal>

        <Reveal once={SCREEN} index={2}>
          <AppText variant="body" color="textMuted" style={styles.intro}>
            Дүр бүрийг суралцаж байж нээнэ. Сонгосон дүр тань хичээл бүрийн дараа нэг зам туулна.
          </AppText>
        </Reveal>

        <Reveal once={SCREEN} index={3} style={styles.grid}>
          {inRows(cards, COLUMNS).map((row) => (
            <View key={row[0]?.character.id} style={styles.gridRow}>
              {row.map(({ character, unlocked, current, target }) => (
                <CharacterCard
                  key={character.id}
                  character={character}
                  unlocked={unlocked}
                  selected={character.id === characterId}
                  progress={{ current, target }}
                  onPress={choose}
                />
              ))}
              {row.length < COLUMNS ? <View style={styles.filler} /> : null}
            </View>
          ))}
        </Reveal>
      </Animated.ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 16 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroText: { flex: 1, gap: 6 },
  intro: { paddingHorizontal: 2 },
  grid: { gap: 12 },
  gridRow: { flexDirection: 'row', gap: 12 },
  filler: { flex: 1 },
});
