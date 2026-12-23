import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { type Course, stepLabel } from '@/lib/curriculum';
import { CROSSING_COLUMN, type WorldRow } from '@/lib/world/buildWorld';
import { columnX, tileSouthY, type WorldLayout } from '@/lib/world/layout';
import { cardShadow, fonts, radius, useTheme } from '@/theme';
import type { NodeState, Step } from '@/types';

/** Gap between a label and the edges of the space it may use. */
const EDGE = 8;

const STATE_WORD: Record<NodeState, string> = {
  completed: 'дууссан',
  active: 'идэвхтэй',
  locked: 'түгжээтэй',
};

function stepIcon(step: Step, state: NodeState): IconName {
  if (state === 'completed') return 'check';
  if (state === 'locked') return 'lock';
  return step.kind === 'quiz' ? 'trophy' : 'play';
}

interface LaneChipProps {
  step: Step;
  state: NodeState;
  centerY: number;
  left: number;
  maxWidth: number;
  height: number;
  onPress: () => void;
}

/** The name of a road's lesson (or a river's quiz), on the road itself. Tapping it opens the lesson. */
function LaneChip({ step, state, centerY, left, maxWidth, height, onPress }: LaneChipProps) {
  const { colors } = useTheme();
  const active = state === 'active';
  const background = active ? colors.accent : colors.surface;
  const text = active ? colors.onAccent : state === 'locked' ? colors.textMuted : colors.text;
  const iconColor = active ? colors.onAccent : state === 'completed' ? colors.success : colors.lockedIcon;
  const kindWord = step.kind === 'quiz' ? 'Шалгалт' : 'Хичээл';
  // Spoken as "Шалгалт: Бүлэг 1: Танилцах", so a quiz needs no extra word here.
  const title = step.lesson?.title ?? step.unit.title;
  return (
    <PressableScale
      onPress={onPress}
      feedback={state === 'locked' ? false : 'tap'}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityLabel={`${kindWord}: ${title}, ${STATE_WORD[state]}`}
      accessibilityHint={state === 'locked' ? 'Өмнөх хичээлээ эхлээд дуусгана уу' : undefined}
      style={[
        styles.chip,
        {
          top: centerY - height / 2,
          left,
          maxWidth,
          height,
          borderRadius: height / 2,
          backgroundColor: background,
          borderColor: active ? colors.accent : colors.border,
          opacity: state === 'locked' ? 0.92 : 1,
        },
        cardShadow(colors.shadow, active ? 1.4 : 0.8),
      ]}
    >
      <Icon name={stepIcon(step, state)} size={13} color={iconColor} strokeWidth={3} />
      <AppText
        variant="caption"
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
        style={[styles.chipText, { color: text }]}
      >
        {stepLabel(step)}
      </AppText>
    </PressableScale>
  );
}

interface BannerProps {
  /** First line, bold: the unit's name, or "БАРИА" at the finish. */
  title: string;
  /** Second line, muted: what the unit covers, or what the finish means. */
  detail: string;
  /** Reached (or passed): the title is in the accent colour; still ahead: muted. */
  reached: boolean;
  icon?: IconName;
  centerY: number;
  left: number;
  maxWidth: number;
}

/** A unit's sign at the start of its stretch of road, and the sign at the finish. */
function Banner({ title, detail, reached, icon, centerY, left, maxWidth }: BannerProps) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${detail}`}
      style={[
        styles.banner,
        { left, maxWidth, top: centerY, backgroundColor: colors.surface, borderColor: colors.border },
        cardShadow(colors.shadow),
      ]}
    >
      <View style={styles.bannerTop}>
        {icon ? <Icon name={icon} size={13} color={reached ? colors.accent : colors.textMuted} strokeWidth={2.8} /> : null}
        <AppText
          variant="caption"
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          style={[styles.bannerTitle, { color: reached ? colors.accent : colors.text }]}
        >
          {title}
        </AppText>
      </View>
      <AppText variant="caption" color="textMuted" numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {detail}
      </AppText>
    </View>
  );
}

interface WorldLabelsProps {
  course: Course;
  rows: readonly WorldRow[];
  layout: WorldLayout;
  states: ReadonlyMap<string, NodeState>;
  /** Steps finished in order; the character has reached the unit banners before this point. */
  standingIndex: number;
  onOpenStep: (step: Step) => void;
  onLockedStep: () => void;
}

/**
 * Words on the world: each road and river carries its lesson's or quiz's name, each unit starts with a sign,
 * and the finish has its own. They sit left of the crossing so they never cover the character.
 */
export const WorldLabels = memo(function WorldLabels({
  course,
  rows,
  layout,
  states,
  standingIndex,
  onOpenStep,
  onLockedStep,
}: WorldLabelsProps) {
  const left = columnX(layout, 0) + EDGE;
  const maxWidth = columnX(layout, CROSSING_COLUMN) - EDGE - left;
  const chipHeight = Math.min(30, Math.max(24, layout.rowHeight - 6));
  const finished = standingIndex >= course.steps.length;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {rows.map((row) => {
        const centerY = tileSouthY(layout, row.firstTile + row.tiles / 2);
        if (row.step) {
          const step = row.step;
          const state = states.get(step.id) ?? 'locked';
          return (
            <LaneChip
              key={row.firstTile}
              step={step}
              state={state}
              centerY={centerY}
              left={left}
              maxWidth={maxWidth}
              height={chipHeight}
              onPress={() => (state === 'locked' ? onLockedStep() : onOpenStep(step))}
            />
          );
        }
        if (row.bannerUnitIndex !== null) {
          const unit = course.units[row.bannerUnitIndex];
          if (!unit) return null;
          const firstStep = course.steps.find((step) => step.unitIndex === row.bannerUnitIndex);
          return (
            <Banner
              key={row.firstTile}
              title={unit.title}
              detail={unit.subtitle}
              reached={(firstStep?.index ?? 0) <= standingIndex}
              centerY={centerY}
              left={left}
              maxWidth={maxWidth}
            />
          );
        }
        if (row.kind === 'finish') {
          return (
            <Banner
              key={row.firstTile}
              title="Бариа"
              detail={finished ? 'Курс дууслаа!' : 'Курсийн төгсгөл'}
              reached={finished}
              icon="finish"
              centerY={centerY}
              left={left}
              maxWidth={maxWidth}
            />
          );
        }
        return null;
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  chipText: { fontFamily: fonts.bold, flexShrink: 1 },
  banner: {
    position: 'absolute',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 1,
    // Centred on its row: `top` is the row's middle, and the banner is pulled up by half its own height.
    transform: [{ translateY: '-50%' }],
  },
  bannerTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  bannerTitle: { fontFamily: fonts.heavy, flexShrink: 1 },
});
