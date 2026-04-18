import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

type Props = {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  length: number;
  thickness?: number;
  orientation?: 'horizontal' | 'vertical';
};

export function RangeSlider({
  value,
  min,
  max,
  step,
  onChange,
  length,
  thickness = 6,
  orientation = 'horizontal',
}: Props) {
  const isVertical = orientation === 'vertical';

  const updateFromCoord = (coord: number) => {
    const clamped = Math.max(0, Math.min(length, coord));
    const pos = isVertical ? length - clamped : clamped;
    let v = min + (pos / length) * (max - min);
    if (step && step > 0) v = Math.round(v / step) * step;
    v = Math.max(min, Math.min(max, v));
    onChange(v);
  };

  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => runOnJS(updateFromCoord)(isVertical ? e.y : e.x))
    .onUpdate((e) => runOnJS(updateFromCoord)(isVertical ? e.y : e.x));

  const pct = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const thumbPos = isVertical ? (1 - pct) * length : pct * length;

  const hitSize = thickness + 24;
  const wrapW = isVertical ? hitSize : length;
  const wrapH = isVertical ? length : hitSize;
  const trackW = isVertical ? thickness : length;
  const trackH = isVertical ? length : thickness;
  const trackCross = (hitSize - thickness) / 2;

  const fillStyle = isVertical
    ? {
        left: trackCross,
        top: thumbPos,
        width: thickness,
        height: length - thumbPos,
      }
    : {
        left: 0,
        top: trackCross,
        width: thumbPos,
        height: thickness,
      };

  const thumbSize = 18;
  const thumbStyle = isVertical
    ? {
        left: (hitSize - thumbSize) / 2,
        top: thumbPos - thumbSize / 2,
      }
    : {
        left: thumbPos - thumbSize / 2,
        top: (hitSize - thumbSize) / 2,
      };

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width: wrapW, height: wrapH }]}
        pointerEvents="box-only"
      >
        <View
          style={[
            styles.track,
            {
              width: trackW,
              height: trackH,
              left: isVertical ? trackCross : 0,
              top: isVertical ? 0 : trackCross,
              backgroundColor: '#3d2a22',
            },
          ]}
        />
        <View
          style={[styles.trackFill, { backgroundColor: '#8a5a3a' }, fillStyle]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            { width: thumbSize, height: thumbSize },
            thumbStyle,
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    borderRadius: 3,
  },
  trackFill: {
    position: 'absolute',
    borderRadius: 3,
  },
  thumb: {
    position: 'absolute',
    borderRadius: 9,
    backgroundColor: '#f0e3d0',
    borderWidth: 2,
    borderColor: '#8a5a3a',
  },
});
