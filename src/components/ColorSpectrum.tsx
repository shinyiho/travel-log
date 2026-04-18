import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  LinearGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { hslToHex } from '@/utils/color';

type Props = {
  hue: number;
  onChange: (hue: number) => void;
  width: number;
  height?: number;
};

const RAINBOW = [
  '#ff0000',
  '#ffff00',
  '#00ff00',
  '#00ffff',
  '#0000ff',
  '#ff00ff',
  '#ff0000',
];

export function ColorSpectrum({ hue, onChange, width, height = 20 }: Props) {
  const updateFromX = (x: number) => {
    const clamped = Math.max(0, Math.min(width, x));
    onChange((clamped / width) * 360);
  };

  const gesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => runOnJS(updateFromX)(e.x))
    .onUpdate((e) => runOnJS(updateFromX)(e.x));

  const thumbX = (hue / 360) * width;

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.wrap, { width, height: height + 12 }]} pointerEvents="box-only">
        <Canvas style={{ width, height }}>
          <Rect x={0} y={0} width={width} height={height}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(width, 0)}
              colors={RAINBOW}
            />
          </Rect>
        </Canvas>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbX - 8,
              height: height + 8,
              backgroundColor: hslToHex(hue, 1, 0.5),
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
  thumb: {
    position: 'absolute',
    top: 2,
    width: 16,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#f0e3d0',
  },
});
