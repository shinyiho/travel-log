import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { Text } from 'react-native';

const AnimatedText = Animated.createAnimatedComponent(Text);

type Props = {
  valueSV: SharedValue<number>;
  min: number;
  max: number;
  step?: number;
  length: number;
  thickness?: number;
};

export function FontSizeSlider({
  valueSV,
  min,
  max,
  step,
  length,
  thickness = 6,
}: Props) {
  const hitSize = thickness + 24;
  const thumbSize = 18;
  const trackCross = (hitSize - thickness) / 2;

  const gesture = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .onBegin((e) => {
      const clamped = Math.max(0, Math.min(length, e.y));
      const pos = length - clamped;
      let v = min + (pos / length) * (max - min);
      if (step && step > 0) v = Math.round(v / step) * step;
      valueSV.value = Math.max(min, Math.min(max, v));
    })
    .onUpdate((e) => {
      const clamped = Math.max(0, Math.min(length, e.y));
      const pos = length - clamped;
      let v = min + (pos / length) * (max - min);
      if (step && step > 0) v = Math.round(v / step) * step;
      valueSV.value = Math.max(min, Math.min(max, v));
    });

  const fillStyle = useAnimatedStyle(() => {
    const pct = Math.max(0, Math.min(1, (valueSV.value - min) / (max - min)));
    const pos = (1 - pct) * length;
    return {
      top: pos,
      height: length - pos,
    };
  });

  const thumbStyle = useAnimatedStyle(() => {
    const pct = Math.max(0, Math.min(1, (valueSV.value - min) / (max - min)));
    const pos = (1 - pct) * length;
    return {
      transform: [{ translateY: pos - thumbSize / 2 }],
    };
  });

  const valueTextProps = useAnimatedProps(() => {
    return { text: String(Math.round(valueSV.value)) } as object;
  });

  return (
    <View style={styles.stack}>
      <AnimatedText
        animatedProps={valueTextProps as never}
        style={styles.value}
      >
        {''}
      </AnimatedText>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          style={{ width: hitSize, height: length }}
        >
          <View
            style={[
              styles.track,
              {
                left: trackCross,
                width: thickness,
                height: length,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.fill,
              {
                left: trackCross,
                width: thickness,
              },
              fillStyle,
            ]}
          />
          <Animated.View
            style={[
              styles.thumb,
              {
                left: (hitSize - thumbSize) / 2,
                width: thumbSize,
                height: thumbSize,
              },
              thumbStyle,
            ]}
          />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    alignItems: 'center',
    gap: 6,
  },
  value: {
    color: '#f0e3d0',
    fontSize: 12,
    fontWeight: '600',
  },
  track: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#3d2a22',
    borderRadius: 3,
  },
  fill: {
    position: 'absolute',
    backgroundColor: '#8a5a3a',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    borderRadius: 9,
    backgroundColor: '#f0e3d0',
    borderWidth: 2,
    borderColor: '#8a5a3a',
  },
});
