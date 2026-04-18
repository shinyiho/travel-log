import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

type Props = {
  progress: SharedValue<number>;
  index: number;
  width: number;
  height: number;
  front: ReactNode;
  back: ReactNode;
};

const PERSPECTIVE = 900;
const MAX_SHADOW = 0.55;

export function Sheet({ progress, index, width, height, front, back }: Props) {
  const sheetStyle = useAnimatedStyle(() => {
    const local = progress.value - index;
    const clamped = Math.max(0, Math.min(1, local));
    const rotation = -180 * clamped;
    return {
      // perspective MUST be first in the array so rotateY gets 3D projection.
      transform: [{ perspective: PERSPECTIVE }, { rotateY: `${rotation}deg` }],
      zIndex:
        local > 0 && local < 1
          ? 1000
          : local >= 1
            ? 500 + index
            : 500 - index,
    };
  });

  const frontStyle = useAnimatedStyle(() => ({
    opacity: progress.value - index > 0.5 ? 0 : 1,
  }));
  const backStyle = useAnimatedStyle(() => ({
    opacity: progress.value - index > 0.5 ? 1 : 0,
  }));

  const shadowStyle = useAnimatedStyle(() => {
    const local = Math.max(0, Math.min(1, progress.value - index));
    return { opacity: Math.sin(local * Math.PI) * MAX_SHADOW };
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.sheet,
        { width, height, transformOrigin: 'left center' },
        sheetStyle,
      ]}
    >
      <Animated.View style={[styles.face, frontStyle]}>
        <View style={styles.faceInner}>{front}</View>
        <Animated.View style={[styles.shadow, shadowStyle]} pointerEvents="none" />
      </Animated.View>
      <Animated.View
        style={[
          styles.face,
          backStyle,
          // Back face is pre-rotated 180° so when the sheet flips to -180°
          // the content ends up right-side up for the viewer.
          { transform: [{ rotateY: '180deg' }] },
        ]}
      >
        <View style={styles.faceInner}>{back}</View>
        <Animated.View style={[styles.shadow, shadowStyle]} pointerEvents="none" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    // NOTE: no backfaceVisibility — RN struggles with nested rotateY + hidden.
    // We gate visibility via opacity based on flip progress instead.
  },
  faceInner: {
    flex: 1,
    overflow: 'hidden',
  },
  shadow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
});
