import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { stepLabel } from '@/lib/curriculum';
import { cardShadow, fonts, radius, useTheme } from '@/theme';
import type { Step } from '@/types';

/** Height of the card, so Home can keep the character above it. */
export const NEXT_STEP_CARD_HEIGHT = 76;

interface NextStepCardProps {
  /** The step to do next, or undefined once the course is finished. */
  step: Step | undefined;
  /** Distance from the bottom of the screen. */
  bottom: number;
  onStart: (step: Step) => void;
  onChooseCourse: () => void;
}

/** Floats over the bottom of the world: what is next, and one button to start it. */
export function NextStepCard({ step, bottom, onStart, onChooseCourse }: NextStepCardProps) {
  const { colors } = useTheme();
  const overline = !step ? 'КУРС ДУУСЛАА' : step.kind === 'quiz' ? 'ДАРААГИЙН ШАЛГАЛТ' : 'ДАРААГИЙН ХИЧЭЭЛ';
  // A quiz is already named by the overline, so the title gives its unit's name instead.
  const title = !step ? 'Шинэ курс сонгоод үргэлжлүүлээрэй' : step.kind === 'quiz' ? step.unit.title : stepLabel(step);
  return (
    <View
      style={[
        styles.card,
        { bottom, backgroundColor: colors.surface, borderColor: colors.border },
        cardShadow(colors.shadow, 1.5),
      ]}
    >
      <View style={[styles.icon, { backgroundColor: step ? colors.accentSoft : colors.successSoft }]}>
        <Icon
          name={!step ? 'finish' : step.kind === 'quiz' ? 'trophy' : 'play'}
          size={20}
          color={step ? colors.accent : colors.success}
          strokeWidth={2.4}
        />
      </View>
      <View style={styles.texts}>
        <AppText variant="overline" color="textMuted" maxFontSizeMultiplier={1.15}>
          {overline}
        </AppText>
        <AppText variant="body" numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.title}>
          {title}
        </AppText>
      </View>
      <Button
        label={step ? 'Эхлэх' : 'Курсууд'}
        onPress={() => (step ? onStart(step) : onChooseCourse())}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: NEXT_STEP_CARD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 12,
    paddingRight: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold },
  button: { minHeight: 48, paddingHorizontal: 18 },
});
