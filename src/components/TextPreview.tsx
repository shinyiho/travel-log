import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

type Props = {
  text: string;
  fontFamily?: string;
  color: string;
  fontSizeSV: SharedValue<number>;
  scaleSV: SharedValue<number>;
  rotSV: SharedValue<number>;
  txSV: SharedValue<number>;
  tySV: SharedValue<number>;
  pageWidth: number;
  pageHeight: number;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onDelete: () => void;
};

const HANDLE_SIZE = 22;
const SCALE_DRAG_UNIT = 80;
const ROT_DRAG_UNIT = 100;

export function TextPreview({
  text,
  fontFamily,
  color,
  fontSizeSV,
  scaleSV,
  rotSV,
  txSV,
  tySV,
  pageWidth,
  pageHeight,
  onChangeText,
  onSubmit,
  onDelete,
}: Props) {
  const startScale = useSharedValue(1);
  const startRot = useSharedValue(0);
  const startTx = useSharedValue(0);
  const startTy = useSharedValue(0);

  const dragPan = Gesture.Pan()
    .maxPointers(1)
    .activeOffsetX([-8, 8])
    .activeOffsetY([-8, 8])
    .onBegin(() => {
      startTx.value = txSV.value;
      startTy.value = tySV.value;
    })
    .onUpdate((e) => {
      txSV.value = startTx.value + e.translationX;
      tySV.value = startTy.value + e.translationY;
    });

  const scalePan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(0)
    .onBegin(() => {
      startScale.value = scaleSV.value;
    })
    .onUpdate((e) => {
      const diag = e.translationX + e.translationY;
      const factor = 1 + diag / SCALE_DRAG_UNIT;
      scaleSV.value = Math.max(0.25, Math.min(6, startScale.value * factor));
    });

  const rotPan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(0)
    .onBegin(() => {
      startRot.value = rotSV.value;
    })
    .onUpdate((e) => {
      rotSV.value = startRot.value + e.translationX / ROT_DRAG_UNIT;
    });

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: txSV.value },
      { translateY: tySV.value },
      { scale: scaleSV.value },
      { rotate: `${rotSV.value}rad` },
    ],
  }));

  const inputStyle = useAnimatedStyle(() => ({
    fontSize: fontSizeSV.value,
    lineHeight: fontSizeSV.value * 1.25,
  }));

  return (
    <View
      style={[styles.container, { width: pageWidth, height: pageHeight }]}
      pointerEvents="box-none"
    >
      <GestureDetector gesture={dragPan}>
      <Animated.View style={[styles.body, wrapStyle]}>
        <View style={styles.selectRing} pointerEvents="none" />
        <AnimatedTextInput
          value={text}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          autoFocus
          multiline
          returnKeyType="done"
          placeholder=""
          style={[
            styles.input,
            { fontFamily, color, maxWidth: pageWidth - 40 },
            inputStyle,
          ]}
          selectionColor={color}
          cursorColor={color}
          underlineColorAndroid="transparent"
        />
        <Pressable
          onPress={onDelete}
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
      </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  selectRing: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1.5,
    borderColor: '#f0e3d0',
    borderRadius: 4,
    borderStyle: 'dashed',
  },
  input: {
    textAlign: 'center',
    padding: 0,
    margin: 0,
    minWidth: 40,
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
