import { useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CharacterFigure } from '@/components/voxel/CharacterFigure';
import type { CharacterId } from '@/lib/characters';

const HOPS = 3;
const UP_MS = 170;
const DOWN_MS = 150;

/** The learner's character doing a few happy hops on a result screen. Stands still if motion is reduced. */
export function CelebratingCharacter({ id, size }: { id: CharacterId; size: number }) {
  const reducedMotion = useReducedMotion();
  const lift = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    lift.value = withDelay(
      350,
      withRepeat(
        withSequence(
          withTiming(1, { duration: UP_MS, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: DOWN_MS, easing: Easing.in(Easing.quad) }),
        ),
        HOPS,
      ),
    );
  }, [lift, reducedMotion]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.value * size * 0.22 }, { scaleY: 1 + lift.value * 0.06 }],
  }));

  return (
    <Animated.View style={[{ transformOrigin: 'center bottom' }, style]}>
      <CharacterFigure id={id} size={size} pedestal={false} />
    </Animated.View>
  );
}
