import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  runOnJS,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';

import type { DrawToolState, Stroke } from '@/types/book';
import { applyAlpha } from '@/utils/color';

type Props = {
  width: number;
  height: number;
  pageWidth: number;
  tool: DrawToolState;
  editableFrontId: string | null;
  editableBackId: string | null;
  onAddStroke: (pageFaceId: string, stroke: Stroke) => void;
};

/**
 * Overlays both visible pages during pen mode. Captures one pan gesture that
 * can cross the page fold. The live preview renders across the full spread;
 * on release the stroke commits to the face where the gesture started (with
 * x translated into that face's local coords).
 */
export function SpreadDrawLayer({
  width,
  height,
  pageWidth,
  tool,
  editableFrontId,
  editableBackId,
  onAddStroke,
}: Props) {
  const canDraw =
    tool.tool === 'pen' && (!!editableFrontId || !!editableBackId);

  const points = useSharedValue<number[]>([]);
  const drawingColor = useSharedValue(applyAlpha(tool.color, tool.opacity));
  const drawingWidth = useSharedValue(tool.width);
  const startSide = useSharedValue<'left' | 'right' | null>(null);
  const aborted = useSharedValue(false);

  const liveColor = applyAlpha(tool.color, tool.opacity);
  const liveWidth = tool.width;

  useEffect(() => {
    points.value = [];
  }, [canDraw, points]);

  const livePath = useDerivedValue(() => {
    const pts = points.value;
    const p = Skia.Path.Make();
    if (pts.length >= 2) {
      p.moveTo(pts[0]!, pts[1]!);
      for (let i = 2; i < pts.length; i += 2) {
        p.lineTo(pts[i]!, pts[i + 1]!);
      }
    }
    return p;
  });

  const commitSegmented = (pts: number[], color: string, strokeWidth: number) => {
    if (pts.length < 4) return;
    type Seg = { faceId: string | null; points: number[] };
    const segs: Seg[] = [];
    const sideOf = (x: number): 'left' | 'right' =>
      x < pageWidth ? 'left' : 'right';
    const faceOf = (s: 'left' | 'right') =>
      s === 'left' ? editableBackId : editableFrontId;

    let side = sideOf(pts[0]!);
    let cur: Seg = { faceId: faceOf(side), points: [pts[0]!, pts[1]!] };

    for (let i = 2; i < pts.length; i += 2) {
      const px = pts[i - 2]!;
      const py = pts[i - 1]!;
      const x = pts[i]!;
      const y = pts[i + 1]!;
      const ns = sideOf(x);
      if (ns !== side) {
        const dx = x - px;
        const t = dx === 0 ? 0 : (pageWidth - px) / dx;
        const cy = py + t * (y - py);
        cur.points.push(pageWidth, cy);
        segs.push(cur);
        side = ns;
        cur = { faceId: faceOf(side), points: [pageWidth, cy, x, y] };
      } else {
        cur.points.push(x, y);
      }
    }
    segs.push(cur);

    for (let i = 0; i < segs.length; i++) {
      const s = segs[i]!;
      if (!s.faceId || s.points.length < 4) continue;
      const xOffset = s.faceId === editableBackId ? 0 : pageWidth;
      const p = Skia.Path.Make();
      p.moveTo(s.points[0]! - xOffset, s.points[1]!);
      for (let j = 2; j < s.points.length; j += 2) {
        p.lineTo(s.points[j]! - xOffset, s.points[j + 1]!);
      }
      const svg = p.toSVGString();
      if (!svg) continue;
      onAddStroke(s.faceId, {
        id: `stroke-${Date.now()}-${i}-${Math.floor(Math.random() * 1e6)}`,
        pathSvg: svg,
        color,
        width: strokeWidth,
        tool: tool.tool,
      });
    }
  };

  const gesture = Gesture.Pan()
    .enabled(canDraw)
    .maxPointers(1)
    .minDistance(0)
    .averageTouches(false)
    .onBegin((e) => {
      aborted.value = false;
      const side: 'left' | 'right' = e.x < pageWidth ? 'left' : 'right';
      const faceId = side === 'left' ? editableBackId : editableFrontId;
      if (!faceId) {
        aborted.value = true;
        return;
      }
      drawingColor.value = liveColor;
      drawingWidth.value = liveWidth;
      startSide.value = side;
      points.value = [e.x, e.y];
    })
    .onUpdate((e) => {
      if (aborted.value) return;
      points.value = [...points.value, e.x, e.y];
    })
    .onEnd(() => {
      if (aborted.value) {
        points.value = [];
        startSide.value = null;
        return;
      }
      const pts = points.value;
      if (pts.length < 4) {
        points.value = [];
        startSide.value = null;
        return;
      }
      runOnJS(commitSegmented)(
        pts.slice(),
        drawingColor.value,
        drawingWidth.value,
      );
      // Leave points alone — the live path stays on screen until the next
      // onBegin clears it. This masks the ~1-frame gap while React commits the
      // new stroke to the face canvas.
      startSide.value = null;
    });

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width, height }]}
        pointerEvents={canDraw ? 'box-only' : 'box-none'}
      >
        <Canvas style={{ width, height }}>
          <Path
            path={livePath}
            color={drawingColor}
            style="stroke"
            strokeWidth={drawingWidth}
            strokeCap="round"
            strokeJoin="round"
          />
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
