import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import type { Sticker as StickerData } from '@/types/book';

type Props = {
  data: StickerData;
  editable: boolean;
  selected: boolean;
  onSelect: (id: string) => void;
  onChange: (next: StickerData) => void;
  onDelete: (id: string) => void;
};

const EMOJI_BASE_SIZE = 60;
const IMAGE_MAX_SIDE = 180; // longest side at scale 1.0 on page
const HANDLE_SIZE = 22;
const SCALE_DRAG_UNIT = 80;
const ROT_DRAG_UNIT = 100;

function resolveSize(
  data: StickerData,
  textMeasure: { w: number; h: number },
) {
  if (data.type === 'emoji') {
    return { width: EMOJI_BASE_SIZE, height: EMOJI_BASE_SIZE };
  }
  if (data.type === 'text') {
    return {
      width: Math.max(textMeasure.w, 1),
      height: Math.max(textMeasure.h, 1),
    };
  }
  const w = data.width ?? IMAGE_MAX_SIDE;
  const h = data.height ?? IMAGE_MAX_SIDE;
  const longest = Math.max(w, h);
  const factor = IMAGE_MAX_SIDE / longest;
  return {
    width: Math.round(w * factor),
    height: Math.round(h * factor),
  };
}

export function Sticker({
  data,
  editable,
  selected,
  onSelect,
  onChange,
  onDelete,
}: Props) {
  const [textMeasure, setTextMeasure] = useState({ w: 0, h: 0 });
  const { width, height } = resolveSize(data, textMeasure);

  const tx = useSharedValue(data.x);
  const ty = useSharedValue(data.y);
  const scale = useSharedValue(data.scale);
  const rot = useSharedValue(data.rotation);

  useEffect(() => {
    tx.value = data.x;
    ty.value = data.y;
    scale.value = data.scale;
    rot.value = data.rotation;
  }, [data.x, data.y, data.scale, data.rotation, tx, ty, scale, rot]);

  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startRot = useSharedValue(0);

  const commit = () => {
    onChange({
      ...data,
      x: tx.value,
      y: ty.value,
      scale: scale.value,
      rotation: rot.value,
    });
  };
  const selectJS = () => onSelect(data.id);

  const tap = Gesture.Tap()
    .enabled(editable)
    .maxDuration(250)
    .onEnd(() => runOnJS(selectJS)());

  const dragPan = Gesture.Pan()
    .enabled(editable)
    .maxPointers(1)
    .onBegin(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      tx.value = startX.value + e.translationX;
      ty.value = startY.value + e.translationY;
    })
    .onEnd(() => runOnJS(commit)());

  const bodyGesture = Gesture.Simultaneous(tap, dragPan);

  const scalePan = Gesture.Pan()
    .enabled(editable && selected)
    .maxPointers(1)
    .onBegin(() => {
      startScale.value = scale.value;
    })
    .onUpdate((e) => {
      const diag = e.translationX + e.translationY;
      const factor = 1 + diag / SCALE_DRAG_UNIT;
      scale.value = Math.max(0.25, Math.min(6, startScale.value * factor));
    })
    .onEnd(() => runOnJS(commit)());

  const rotPan = Gesture.Pan()
    .enabled(editable && selected)
    .maxPointers(1)
    .onBegin(() => {
      startRot.value = rot.value;
    })
    .onUpdate((e) => {
      rot.value = startRot.value + e.translationX / ROT_DRAG_UNIT;
    })
    .onEnd(() => runOnJS(commit)());

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { rotate: `${rot.value}rad` },
    ],
  }));

  return (
    <GestureDetector gesture={bodyGesture}>
      <Animated.View
        style={[
          styles.wrap,
          data.type === 'text'
            ? {
                left: -width / 2,
                top: -height / 2,
              }
            : {
                width,
                height,
                left: -width / 2,
                top: -height / 2,
              },
          wrapStyle,
        ]}
      >
        {data.type === 'emoji' && (
          <Text style={styles.emoji}>{data.content}</Text>
        )}
        {data.type === 'image' && (
          <Image
            source={{ uri: data.content }}
            style={{ width, height }}
            resizeMode="contain"
          />
        )}
        {data.type === 'text' && (
          <Text
            onLayout={(e) => {
              const { width: w, height: h } = e.nativeEvent.layout;
              if (w !== textMeasure.w || h !== textMeasure.h) {
                setTextMeasure({ w, h });
              }
            }}
            style={{
              fontSize: data.fontSize ?? 22,
              fontFamily: data.fontFamily,
              color: data.color ?? '#2b2b2b',
              includeFontPadding: false,
            }}
          >
            {data.content}
          </Text>
        )}
        {editable && selected && (
          <>
            <Animated.View style={styles.selectRing} pointerEvents="none" />
            <Pressable
              onPress={() => onDelete(data.id)}
              style={[styles.handle, styles.deleteBtn]}
              hitSlop={8}
            >
              <Text style={styles.handleLabel}>×</Text>
            </Pressable>
            <GestureDetector gesture={rotPan}>
              <Animated.View style={[styles.handle, styles.rotHandle]}>
                <Text style={styles.handleLabel}>↻</Text>
              </Animated.View>
            </GestureDetector>
            <GestureDetector gesture={scalePan}>
              <Animated.View style={[styles.handle, styles.scaleHandle]}>
                <Text style={styles.handleLabel}>↔</Text>
              </Animated.View>
            </GestureDetector>
          </>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 40,
    textAlign: 'center',
    lineHeight: 48,
  },
  selectRing: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1.5,
    borderColor: '#f0e3d0',
    borderRadius: 4,
    borderStyle: 'dashed',
  },
  handle: {
    position: 'absolute',
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: HANDLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  handleLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 16,
  },
  deleteBtn: {
    top: -HANDLE_SIZE / 2,
    left: -HANDLE_SIZE / 2,
    backgroundColor: '#c94f4f',
  },
  rotHandle: {
    top: -HANDLE_SIZE / 2,
    right: -HANDLE_SIZE / 2,
    backgroundColor: '#4a7d6b',
  },
  scaleHandle: {
    bottom: -HANDLE_SIZE / 2,
    right: -HANDLE_SIZE / 2,
    backgroundColor: '#3d6691',
  },
});
