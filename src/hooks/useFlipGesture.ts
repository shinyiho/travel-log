import { Gesture } from 'react-native-gesture-handler';
import {
  runOnJS,
  useAnimatedReaction,
  useSharedValue,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';

type Options = {
  pageWidth: number;
  currentIndex: number;
  sheetsCount: number;
  onIndexChange: (next: number) => void;
  enabled?: boolean;
  debugInitialProgress?: number;
};

const SPRING = { damping: 22, stiffness: 160, mass: 0.9 } as const;
const VELOCITY_LOOKAHEAD = 0.15;

/**
 * Drives a single `progress` SharedValue representing the book's fractional
 * page position, e.g. 2.4 means "sheet 2 is 40% flipped". One SV, all sheets.
 */
export function useFlipGesture({
  pageWidth,
  currentIndex,
  sheetsCount,
  onIndexChange,
  enabled = true,
  debugInitialProgress,
}: Options) {
  const progress = useSharedValue(debugInitialProgress ?? currentIndex);
  const startProgress = useSharedValue(debugInitialProgress ?? currentIndex);

  useAnimatedReaction(
    () => currentIndex,
    (idx, prev) => {
      if (idx !== prev) progress.value = idx;
    },
  );

  const gesture = Gesture.Pan()
    .enabled(enabled)
    .activeOffsetX([-8, 8])
    .onBegin(() => {
      startProgress.value = progress.value;
    })
    .onUpdate((e) => {
      const raw = startProgress.value + -e.translationX / pageWidth;
      progress.value = Math.max(0, Math.min(sheetsCount, raw));
    })
    .onEnd((e) => {
      const velocityProgress = -e.velocityX / pageWidth;
      const projected = progress.value + velocityProgress * VELOCITY_LOOKAHEAD;
      const startIdx = Math.round(startProgress.value);
      let target = Math.round(projected);
      target = Math.max(0, Math.min(sheetsCount, target));
      if (Math.abs(target - startIdx) > 1) {
        target = startIdx + Math.sign(target - startIdx);
      }

      progress.value = withSpring(target, SPRING, (finished) => {
        if (!finished) return;
        if (target !== startIdx) runOnJS(onIndexChange)(target);
      });
    });

  const animateTo = (target: number) => {
    const startIdx = Math.round(progress.value);
    progress.value = withTiming(
      target,
      { duration: 1400, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        'worklet';
        if (finished && target !== startIdx) runOnJS(onIndexChange)(target);
      },
    );
  };

  return { progress, gesture, animateTo };
}
