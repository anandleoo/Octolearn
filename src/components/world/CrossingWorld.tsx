import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Confetti } from '@/components/feedback/Confetti';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import type { CharacterId } from '@/lib/characters';
import type { Course } from '@/lib/curriculum';
import { haptic } from '@/lib/haptics';
import { buildWorld } from '@/lib/world/buildWorld';
import { cameraScrollFor, makeWorldLayout } from '@/lib/world/layout';
import { cardShadow, HIT, useTheme } from '@/theme';
import { worldPalette } from '@/theme/world';
import type { NodeState, Step } from '@/types';

import { Hopper } from './Hopper';
import { WorldLabels } from './WorldLabels';
import { WorldScenery } from './WorldScenery';

/** Time for one hop from a tile to the next, and the pause before the next one. */
const HOP_MS = 190;
const LANDING_PAUSE_MS = 50;
/** Wait after the screen appears before the first hop, so the learner sees where the character starts from. */
const HOPS_START_AFTER_MS = 450;
/** Where the camera keeps the character: this many rows above whatever covers the bottom of the world. */
const CAMERA_ROWS_ABOVE_OVERLAY = 1.4;
/** Show the "back to the character" button once the learner has scrolled this far away (in screen heights). */
const RECENTER_AFTER = 0.6;

/**
 * Where the character was last seen, per account and course, for this run of the app. When Home comes back
 * into view after a lesson, the character starts from here and hops to its new place.
 */
const lastShownStep = new Map<string, number>();

/** A clock (in seconds) that runs only while `running` is true. The traffic reads it on the UI thread. */
function useTrafficClock(running: boolean) {
  const clock = useSharedValue(0);
  const frames = useFrameCallback((frame) => {
    // Capped, so a long stall (the app in the background) doesn't make every car jump.
    clock.value += Math.min(frame.timeSincePreviousFrame ?? 0, 100) / 1000;
  }, false);
  useEffect(() => {
    frames.setActive(running);
  }, [frames, running]);
  return clock;
}

interface CrossingWorldProps {
  course: Course;
  states: ReadonlyMap<string, NodeState>;
  /** Steps finished in order: 0 at the start, `course.steps.length` at the finish. */
  standingIndex: number;
  characterId: CharacterId;
  /** Names whose progress this is (account and course), for remembering where the character was last seen. */
  memoryKey: string;
  /** Height of whatever floats over the bottom of the world (the tab bar and the next-step card). */
  bottomOverlay: number;
  onOpenStep: (step: Step) => void;
  onLockedStep: () => void;
}

/**
 * The course as a world to cross. Every lesson is a road and every unit quiz a river; the character waits on the
 * grass in front of the next one. Finishing a lesson clears its road and passing a quiz builds a bridge, and the
 * next time Home is on screen the character hops across, tile by tile, with the camera following.
 */
export function CrossingWorld({
  course,
  states,
  standingIndex,
  characterId,
  memoryKey,
  bottomOverlay,
  onOpenStep,
  onLockedStep,
}: CrossingWorldProps) {
  const { colors, isDark } = useTheme();
  // The window's width is only a first guess: on the web the app sits in a narrower column, so the world's own
  // measured size is what counts.
  const { width: windowWidth } = useWindowDimensions();
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const width = viewport.width || windowWidth;
  const viewportHeight = viewport.height;
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();

  const world = useMemo(
    () => buildWorld({ id: course.id, biome: course.biome, steps: course.steps, unitCount: course.units.length }),
    [course],
  );
  const palette = worldPalette(world.biome, isDark);
  const paletteKey = `${world.biome}-${isDark ? 'evening' : 'day'}`;

  const layout = useMemo(() => makeWorldLayout(width, world.totalTiles, bottomOverlay), [width, world.totalTiles, bottomOverlay]);
  const anchorY = viewportHeight - bottomOverlay - layout.rowHeight * CAMERA_ROWS_ABOVE_OVERLAY;

  const lastIndex = world.standingTiles.length - 1;
  const targetIndex = Math.min(Math.max(0, standingIndex), lastIndex);
  const targetTile = world.standingTiles[targetIndex] ?? 0;

  const doneSteps = useMemo(() => {
    const done = new Set<string>();
    states.forEach((state, id) => state === 'completed' && done.add(id));
    return done;
  }, [states]);

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const characterTile = useSharedValue(targetTile);
  const cameraFollows = useSharedValue(false);
  const opacity = useSharedValue(0);
  const [facingAway, setFacingAway] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [recenterVisible, setRecenterVisible] = useState(false);
  const scrollYRef = useRef(0);

  const clock = useTrafficClock(focused && !reducedMotion);

  // While hopping, the camera follows the character on the UI thread, frame by frame.
  useAnimatedReaction(
    () => characterTile.value,
    (tile) => {
      if (!cameraFollows.value || viewportHeight === 0) return;
      scrollTo(scrollRef, 0, cameraScrollFor(layout, tile, viewportHeight, anchorY), false);
    },
    [layout, viewportHeight, anchorY],
  );

  const cameraFor = useCallback(
    (tile: number) => cameraScrollFor(layout, tile, viewportHeight, anchorY),
    [layout, viewportHeight, anchorY],
  );

  // Each time Home comes into view: place the character where the learner last saw it, then hop to where it is now.
  useEffect(() => {
    if (!focused || viewportHeight === 0) return;
    const remembered = lastShownStep.get(memoryKey);
    lastShownStep.set(memoryKey, targetIndex);
    const startIndex = remembered !== undefined && remembered < targetIndex ? remembered : targetIndex;
    const startTile = world.standingTiles[startIndex] ?? targetTile;
    const firstShow = opacity.value === 0;

    cancelAnimation(characterTile);
    cameraFollows.value = false;
    characterTile.value = startTile;
    scrollRef.current?.scrollTo({ y: cameraFor(startTile), animated: !firstShow });
    if (firstShow) opacity.value = withTiming(1, { duration: 220 });

    if (startTile === targetTile) return;
    if (reducedMotion) {
      characterTile.value = targetTile;
      scrollRef.current?.scrollTo({ y: cameraFor(targetTile), animated: true });
      return;
    }

    // One hop per tile: the tile number glides to the next whole number (the Hopper draws the arc from it).
    const hops: number[] = [];
    for (let tile = startTile + 1; tile <= targetTile; tile++) {
      hops.push(withDelay(LANDING_PAUSE_MS, withTiming(tile, { duration: HOP_MS, easing: Easing.linear })));
    }
    const hopsTime = hops.length * (HOP_MS + LANDING_PAUSE_MS);
    let landed: ReturnType<typeof setTimeout> | undefined;
    const takeOff = setTimeout(() => {
      setFacingAway(true);
      cameraFollows.value = true;
      characterTile.value = withSequence(...hops);
      landed = setTimeout(() => {
        cameraFollows.value = false;
        setFacingAway(false);
        haptic('select');
        if (targetIndex === lastIndex) setCelebrate(true);
      }, hopsTime + 60);
    }, HOPS_START_AFTER_MS);

    return () => {
      // Leaving mid-hop: finish the move at once, so the next visit starts from the right place.
      clearTimeout(takeOff);
      if (landed) clearTimeout(landed);
      cancelAnimation(characterTile);
      characterTile.value = targetTile;
      cameraFollows.value = false;
      setFacingAway(false);
    };
  }, [
    focused,
    viewportHeight,
    memoryKey,
    targetIndex,
    targetTile,
    lastIndex,
    world,
    reducedMotion,
    cameraFor,
    characterTile,
    cameraFollows,
    opacity,
    scrollRef,
  ]);

  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(false), 3500);
    return () => clearTimeout(timer);
  }, [celebrate]);

  const onLayout = (event: LayoutChangeEvent) => {
    const measured = { width: Math.round(event.nativeEvent.layout.width), height: Math.round(event.nativeEvent.layout.height) };
    setViewport((current) => (current.width === measured.width && current.height === measured.height ? current : measured));
  };

  const showRecenter = useCallback(
    (y: number) => {
      const far = viewportHeight > 0 && Math.abs(y - cameraFor(targetTile)) > viewportHeight * RECENTER_AFTER;
      setRecenterVisible((visible) => (visible === far ? visible : far));
    },
    [viewportHeight, cameraFor, targetTile],
  );
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = event.nativeEvent.contentOffset.y;
    showRecenter(scrollYRef.current);
  };
  // The character moved (a hop finished, or a lesson was completed elsewhere): re-check from where we are.
  useEffect(() => showRecenter(scrollYRef.current), [showRecenter]);

  const recenter = () => scrollRef.current?.scrollTo({ y: cameraFor(characterTile.value), animated: true });
  const fadeIn = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View style={styles.fill}>
      <Animated.ScrollView
        ref={scrollRef}
        onLayout={onLayout}
        onScroll={onScroll}
        scrollEventThrottle={32}
        showsVerticalScrollIndicator={false}
        style={[styles.fill, { backgroundColor: palette.ground }]}
        contentContainerStyle={{ height: layout.contentHeight }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, fadeIn]}>
          <WorldScenery
            rows={world.rows}
            layout={layout}
            doneSteps={doneSteps}
            clock={clock}
            palette={palette}
            paletteKey={paletteKey}
          />
          <Hopper characterId={characterId} layout={layout} tile={characterTile} facingAway={facingAway} evening={isDark} />
          <WorldLabels
            course={course}
            rows={world.rows}
            layout={layout}
            states={states}
            standingIndex={targetIndex}
            onOpenStep={onOpenStep}
            onLockedStep={onLockedStep}
          />
        </Animated.View>
      </Animated.ScrollView>

      {recenterVisible ? (
        <PressableScale
          onPress={recenter}
          accessibilityLabel="Дүр рүүгээ буцах"
          style={[
            styles.recenter,
            { bottom: bottomOverlay + 12, backgroundColor: colors.surface, borderColor: colors.border },
            cardShadow(colors.shadow),
          ]}
        >
          <Icon name="locate" size={22} color={colors.accent} strokeWidth={2.4} />
        </PressableScale>
      ) : null}

      {celebrate ? <Confetti /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  recenter: {
    position: 'absolute',
    right: 16,
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
