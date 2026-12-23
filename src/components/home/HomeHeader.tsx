import { type ReactNode, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/ui/AppText';
import { Icon } from '@/components/ui/Icon';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { motion, useTheme } from '@/theme';

/** Makes its children briefly grow whenever `value` changes, to draw the eye to the new number. */
function Bump({ value, children }: { value: number; children: ReactNode }) {
  const scale = useSharedValue(1);
  const previous = useRef(value);
  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    scale.value = withSequence(withSpring(1.12, motion.spring), withSpring(1, motion.spring));
  }, [value, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

interface HomeHeaderProps {
  courseTitle: string;
  xp: number;
  streak: number;
  completed: number;
  total: number;
  percent: number;
  /** Tapping the course name opens the course list, to switch course. */
  onChangeCourse: () => void;
}

/** Top of Home: the current course (tap to switch), the streak and XP, and how far through the course you are. */
export function HomeHeader({ courseTitle, xp, streak, completed, total, percent, onChangeCourse }: HomeHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.bg, borderBottomColor: colors.border }]}>
      <View style={styles.row}>
        <PressableScale
          onPress={onChangeCourse}
          feedback="select"
          scaleTo={0.98}
          accessibilityLabel={`${courseTitle}. Курс солих`}
          style={styles.course}
        >
          {/* The "switch" chevron sits on the small line, so the course name gets the whole width. */}
          <View style={styles.overlineRow}>
            <AppText variant="overline" color="textMuted">
              ОДООГИЙН КУРС
            </AppText>
            <Icon name="down" size={14} color={colors.textMuted} strokeWidth={2.8} />
          </View>
          <AppText variant="heading" numberOfLines={1} accessibilityRole="header">
            {courseTitle}
          </AppText>
        </PressableScale>
        {/* Numbers only, so the course name keeps its room; the icons say what they count, and so do the labels. */}
        <Bump value={streak}>
          <View accessible accessibilityLabel={`${streak} өдөр дараалан суралцсан`}>
            <Pill icon="flame" tone="reward" label={`${streak}`} />
          </View>
        </Bump>
        <Bump value={xp}>
          <View accessible accessibilityLabel={`${xp} XP`}>
            <Pill icon="xp" tone="accent" label={`${xp}`} />
          </View>
        </Bump>
      </View>
      <View style={styles.progress}>
        <ProgressBar value={percent / 100} height={6} label="Курсийн ахиц" style={styles.bar} />
        <AppText variant="caption" color="textMuted">
          {completed} / {total}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  course: { flex: 1, minWidth: 0 },
  overlineRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { flex: 1, width: undefined },
});
