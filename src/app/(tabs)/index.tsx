import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NoCourseState } from '@/components/courses/NoCourseState';
import { HomeHeader } from '@/components/home/HomeHeader';
import { NEXT_STEP_CARD_HEIGHT, NextStepCard } from '@/components/home/NextStepCard';
import { tabBarTop } from '@/components/navigation/FloatingTabBar';
import { HomeSkeleton } from '@/components/skeletons/HomeSkeleton';
import { Screen } from '@/components/ui/Screen';
import { CrossingWorld } from '@/components/world/CrossingWorld';
import type { Course } from '@/lib/curriculum';
import { useAuthStore } from '@/store/authStore';
import { useProgress } from '@/store/progressStore';
import { showToast } from '@/store/toastStore';
import type { Step } from '@/types';

/** Space between the next-step card and the tab bar. */
const CARD_GAP = 10;

/** Home: the selected course as a world to cross, with the progress header on top and the next step below. */
export default function HomeScreen() {
  const { course } = useProgress();
  const ready = useAuthStore((s) => s.progressReady);
  return <Screen>{!ready ? <HomeSkeleton /> : course ? <CourseWorld course={course} /> : <NoCourseState />}</Screen>;
}

function CourseWorld({ course }: { course: Course }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { states, activeStep, xp, streak, completedSteps, totalSteps, percent, characterId } = useProgress();
  const userId = useAuthStore((s) => s.user?.id ?? '');

  const cardBottom = tabBarTop(insets.bottom) + CARD_GAP;
  // The world is laid out under the header, so its covered strip is measured from the bottom of the screen.
  const bottomOverlay = cardBottom + NEXT_STEP_CARD_HEIGHT;
  // The character stands in front of the first unfinished step (or at the finish once there is none).
  const standingIndex = activeStep ? activeStep.index : course.steps.length;

  const open = useCallback(
    (step: Step) => router.push(step.kind === 'lesson' ? `/lesson/${step.id}` : `/quiz/${step.id}`),
    [router],
  );
  const locked = useCallback(() => showToast('Өмнөх хичээлээ эхлээд дуусгана уу'), []);
  const chooseCourse = useCallback(() => router.navigate('/courses'), [router]);

  return (
    <>
      <HomeHeader
        courseTitle={course.title}
        xp={xp}
        streak={streak}
        completed={completedSteps}
        total={totalSteps}
        percent={percent}
        onChangeCourse={chooseCourse}
      />
      <View style={styles.fill}>
        <CrossingWorld
          key={course.id}
          course={course}
          states={states}
          standingIndex={standingIndex}
          characterId={characterId}
          memoryKey={`${userId}:${course.id}`}
          bottomOverlay={bottomOverlay}
          onOpenStep={open}
          onLockedStep={locked}
        />
        <NextStepCard step={activeStep} bottom={cardBottom} onStart={open} onChooseCourse={chooseCourse} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
