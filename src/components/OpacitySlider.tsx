import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  LinearGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { applyAlpha } from '@/utils/color';

type Props = {
  color: string;
  opacity: number;
  onChange: (opacity: number) => void;
  width: number;
  height?: number;
};

export function OpacitySlider({
  color,
  opacity,
  onChange,
  width,
  height = 20,
}: Props) {
  const updateFromX = (x: number) => {
    const clamped = Math.max(0, Math.min(width, x));
    onChange(clamped / width);
  };

  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => runOnJS(updateFromX)(e.x))
    .onUpdate((e) => runOnJS(updateFromX)(e.x));

  const thumbX = opacity * width;
  const base = color.length === 9 ? color.slice(0, 7) : color;
  const checkerCount = Math.ceil(width / 8);

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width, height: height + 12 }]}
        pointerEvents="box-only"
      >
        <View
          style={[
            styles.track,
            { width, height, flexDirection: 'row', overflow: 'hidden' },
          ]}
        >
          {Array.from({ length: checkerCount }, (_, i) => (
            <View
              key={i}
              style={{
                width: 8,
                height,
                backgroundColor: i % 2 === 0 ? '#2b1c17' : '#3d2a22',
              }}
            />
          ))}
        </View>
        <View style={[styles.track, { width, height }]} pointerEvents="none">
          <Canvas style={{ width, height }}>
            <Rect x={0} y={0} width={width} height={height}>
              <LinearGradient
                start={vec(0, 0)}
                end={vec(width, 0)}
                colors={[applyAlpha(base, 0), applyAlpha(base, 1)]}
              />
            </Rect>
          </Canvas>
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbX - 8,
              height: height + 8,
              backgroundColor: applyAlpha(base, opacity),
            },
          ]}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: 6,
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    top: 6,
    left: 0,
    borderRadius: 4,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    top: 2,
    width: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#f0e3d0',
  },
});
