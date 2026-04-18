import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Path,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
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
  bg: string;
  strokes: Stroke[];
  editable?: boolean;
  tool?: DrawToolState;
  onAddStroke?: (stroke: Stroke) => void;
  drawingEnabled?: boolean;
};

type ParsedStroke = Stroke & { skPath: SkPath | null };

export function PageSkiaCanvas({
  width,
  height,
  bg,
  strokes,
  editable,
  tool,
  onAddStroke,
  drawingEnabled = true,
}: Props) {
  // Stable SkPath cache keyed by stroke id so existing strokes aren't
  // re-uploaded to Skia whenever a new one is added.
  const pathCacheRef = useRef<Map<string, SkPath>>(new Map());
  const parsed: ParsedStroke[] = useMemo(() => {
    const cache = pathCacheRef.current;
    const seen = new Set<string>();
    const out = strokes.map((s) => {
      seen.add(s.id);
      let skPath = cache.get(s.id) ?? null;
      if (!skPath) {
        skPath = Skia.Path.MakeFromSVGString(s.pathSvg);
        if (skPath) cache.set(s.id, skPath);
      }
      return { ...s, skPath };
    });
    for (const id of cache.keys()) if (!seen.has(id)) cache.delete(id);
    return out;
  }, [strokes]);

  const liveColor = applyAlpha(tool?.color ?? '#2b2b2b', tool?.opacity ?? 1);
  const liveWidth = tool?.width ?? 6;

  const points = useSharedValue<number[]>([]);
  // Snapshot of color/width taken at stroke start so mid-stroke tool changes
  // can never repaint the preview with a stale look.
  const drawingColor = useSharedValue(liveColor);
  const drawingWidth = useSharedValue(liveWidth);

  useEffect(() => {
    points.value = [];
  }, [editable, points]);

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

  const commit = (pathSvg: string, color: string, strokeWidth: number) => {
    if (!tool || !onAddStroke || !pathSvg) return;
    onAddStroke({
      id: `stroke-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      pathSvg,
      color,
      width: strokeWidth,
      tool: tool.tool,
    });
  };

  const canDraw = tool?.tool === 'pen' && drawingEnabled;
  const gesture = Gesture.Pan()
    .enabled(!!editable && canDraw)
    .maxPointers(1)
    .minDistance(0)
    .averageTouches(false)
    .onBegin((e) => {
      drawingColor.value = liveColor;
      drawingWidth.value = liveWidth;
      points.value = [e.x, e.y];
    })
    .onUpdate((e) => {
      points.value = [...points.value, e.x, e.y];
    })
    .onEnd(() => {
      const pts = points.value;
      if (pts.length < 4) {
        points.value = [];
        return;
      }
      const p = Skia.Path.Make();
      p.moveTo(pts[0]!, pts[1]!);
      for (let i = 2; i < pts.length; i += 2) {
        p.lineTo(pts[i]!, pts[i + 1]!);
      }
      const svg = p.toSVGString();
      runOnJS(commit)(svg, drawingColor.value, drawingWidth.value);
    });

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={[styles.wrap, { width, height }]}
        pointerEvents={canDraw ? 'box-only' : 'box-none'}
      >
        <Canvas style={{ width, height }}>
          {parsed.map(
            (s) =>
              s.skPath && (
                <Path
                  key={s.id}
                  path={s.skPath}
                  color={s.color}
                  style="stroke"
                  strokeWidth={s.width}
                  strokeCap="round"
                  strokeJoin="round"
                />
              ),
          )}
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
