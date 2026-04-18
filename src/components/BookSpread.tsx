import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { FontSizeSlider } from '@/components/FontSizeSlider';
import { PageSkiaCanvas } from '@/components/PageSkiaCanvas';
import { SpreadDrawLayer } from '@/components/SpreadDrawLayer';
import { Sheet } from '@/components/Sheet';
import { Sticker } from '@/components/Sticker';
import { TextPreview } from '@/components/TextPreview';
import { Toolbar, type TextDraft } from '@/components/Toolbar';
import {
  addCustomSticker as dbAddCustomSticker,
  loadBook,
  loadCustomStickers,
  removeCustomSticker as dbRemoveCustomSticker,
  saveBook,
} from '@/db/bookRepo';
import { useFlipGesture } from '@/hooks/useFlipGesture';
import { pickAndProcessPhotos } from '@/services/photoPipeline';
import type {
  Book,
  CustomSticker,
  DrawToolState,
  PageFace,
  Sticker as StickerData,
  Stroke,
} from '@/types/book';
import { PALETTE, TEXT_DEFAULT_FONT_SIZE } from '@/types/book';

type Props = {
  initialBook: Book;
};

const HISTORY_LIMIT = 40;

function injectDefaultTitles(book: Book, pageWidth: number): Book {
  const xCenter = pageWidth / 2;
  return {
    ...book,
    sheets: book.sheets.map((sh) => ({
      ...sh,
      front: injectTitleIfMissing(sh.front, xCenter),
      back: injectTitleIfMissing(sh.back, xCenter),
    })),
  };
}

function injectTitleIfMissing(face: PageFace, xCenter: number): PageFace {
  const id = `title-${face.id}`;
  if (face.stickers.some((s) => s.id === id)) return face;
  const title: StickerData = {
    id,
    type: 'text',
    content: face.label,
    x: xCenter,
    y: 32,
    scale: 1,
    rotation: 0,
    color: '#2b2b2b',
    fontFamily: 'Noteworthy',
    fontSize: 16,
  };
  return { ...face, stickers: [title, ...face.stickers] };
}

export function BookSpread({ initialBook }: Props) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const pageWidth = Math.min(screenW * 0.42, 360);
  const pageHeight = Math.min(screenH * 0.62, pageWidth * 1.35);
  const bookWidth = pageWidth * 2;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const [tool, setTool] = useState<DrawToolState>({
    tool: 'pen',
    color: PALETTE[0],
    opacity: 1,
    width: 6,
  });
  const [book, setBook] = useState<Book>(initialBook);
  const [loaded, setLoaded] = useState(false);
  const [past, setPast] = useState<Book[]>([]);
  const [future, setFuture] = useState<Book[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [customStickers, setCustomStickers] = useState<CustomSticker[]>([]);
  const [customBusy, setCustomBusy] = useState(false);
  const [activeFaceId, setActiveFaceId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const textFontSizeSV = useSharedValue<number>(TEXT_DEFAULT_FONT_SIZE);
  const textScaleSV = useSharedValue<number>(1);
  const textRotSV = useSharedValue<number>(0);
  const textTxSV = useSharedValue<number>(0);
  const textTySV = useSharedValue<number>(0);

  const handleTextDraftChange = useCallback(
    (next: TextDraft | null) => {
      setTextDraft((prev) => {
        if (next && !prev) {
          textFontSizeSV.value = TEXT_DEFAULT_FONT_SIZE;
          textScaleSV.value = 1;
          textRotSV.value = 0;
          textTxSV.value = 0;
          textTySV.value = 0;
          setSelectedStickerId(null);
        }
        return next;
      });
    },
    [textFontSizeSV, textScaleSV, textRotSV, textTxSV, textTySV],
  );

  const editableFrontId =
    currentIndex < book.sheets.length
      ? book.sheets[currentIndex]!.front.id
      : null;
  const editableBackId =
    currentIndex > 0 ? book.sheets[currentIndex - 1]!.back.id : null;
  const editableTarget = editMode ? editableFrontId : null;
  const editableBackTarget = editMode ? editableBackId : null;
  // Where new stickers/text/photos get placed. Defaults to the right (front)
  // page but switches whenever the user interacts with the left (back) page.
  const stickerTarget = editMode
    ? activeFaceId === editableBackId && editableBackId
      ? editableBackId
      : editableFrontId
    : null;

  const sheetsCount = book.sheets.length;

  const { progress, gesture, animateTo } = useFlipGesture({
    pageWidth,
    currentIndex,
    sheetsCount,
    onIndexChange: setCurrentIndex,
    enabled: !editMode,
  });

  // Load book + custom stickers from SQLite on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadBook(initialBook.id);
        if (cancelled) return;
        if (saved) {
          setBook(saved);
        } else {
          const seeded = injectDefaultTitles(initialBook, pageWidth);
          setBook(seeded);
          saveBook(seeded).catch((err) =>
            console.warn('[db] save seed:', err),
          );
        }
        const stickers = await loadCustomStickers();
        if (cancelled) return;
        setCustomStickers(stickers);
      } catch (e) {
        console.warn('[db] load failed:', e);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced save whenever the book changes (after initial load).
  useEffect(() => {
    if (!loaded) return;
    const handle = setTimeout(() => {
      saveBook(book).catch((err) => console.warn('[db] save book:', err));
    }, 500);
    return () => clearTimeout(handle);
  }, [book, loaded]);

  const pushHistory = useCallback((snapshot: Book) => {
    setPast((p) => {
      const next = [...p, snapshot];
      return next.length > HISTORY_LIMIT ? next.slice(-HISTORY_LIMIT) : next;
    });
    setFuture([]);
  }, []);

  const updateFace = useCallback(
    (
      pageFaceId: string,
      mut: (face: PageFace) => PageFace,
      pushHist: boolean,
    ) => {
      setBook((prev) => {
        if (pushHist) pushHistory(prev);
        return {
          ...prev,
          sheets: prev.sheets.map((s) => ({
            ...s,
            front: s.front.id === pageFaceId ? mut(s.front) : s.front,
            back: s.back.id === pageFaceId ? mut(s.back) : s.back,
          })),
        };
      });
    },
    [pushHistory],
  );

  const handleAddStroke = useCallback(
    (pageFaceId: string, stroke: Stroke) => {
      updateFace(
        pageFaceId,
        (f) => ({ ...f, strokes: [...f.strokes, stroke] }),
        true,
      );
      setActiveFaceId(pageFaceId);
    },
    [updateFace],
  );

  const handleAddSticker = useCallback(
    (pageFaceId: string, sticker: StickerData) => {
      updateFace(
        pageFaceId,
        (f) => ({ ...f, stickers: [...f.stickers, sticker] }),
        true,
      );
      setSelectedStickerId(sticker.id);
    },
    [updateFace],
  );

  const handleUpdateSticker = useCallback(
    (pageFaceId: string, sticker: StickerData) => {
      updateFace(
        pageFaceId,
        (f) => ({
          ...f,
          stickers: f.stickers.map((s) => (s.id === sticker.id ? sticker : s)),
        }),
        true,
      );
      setActiveFaceId(pageFaceId);
    },
    [updateFace],
  );

  const handleDeleteSticker = useCallback(
    (pageFaceId: string, stickerId: string) => {
      updateFace(
        pageFaceId,
        (f) => ({
          ...f,
          stickers: f.stickers.filter((s) => s.id !== stickerId),
        }),
        true,
      );
      setSelectedStickerId(null);
    },
    [updateFace],
  );

  const handleAddEmojiAtCenter = useCallback(
    (emoji: string) => {
      if (!stickerTarget) return;
      const sticker: StickerData = {
        id: `sticker-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        type: 'emoji',
        content: emoji,
        x: pageWidth / 2,
        y: pageHeight / 2,
        scale: 1.2,
        rotation: 0,
      };
      handleAddSticker(stickerTarget, sticker);
      setTool((t) => ({ ...t, tool: 'select' }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stickerTarget, pageWidth, pageHeight, handleAddSticker],
  );

  const placeImageStickerAtCenter = useCallback(
    (custom: CustomSticker) => {
      if (!stickerTarget) return;
      // Sticker renders image at IMAGE_MAX_SIDE (180) longest side at scale 1.
      const targetLongest = pageWidth / 4;
      const initialScale = targetLongest / 180;
      const sticker: StickerData = {
        id: `sticker-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        type: 'image',
        content: custom.uri,
        x: pageWidth / 2,
        y: pageHeight / 2,
        scale: initialScale,
        rotation: 0,
        width: custom.width,
        height: custom.height,
      };
      handleAddSticker(stickerTarget, sticker);
      setTool((t) => ({ ...t, tool: 'select' }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stickerTarget, pageWidth, pageHeight, handleAddSticker],
  );

  const handleAddCustomSticker = useCallback(
    async (opts: { removeBackground: boolean }) => {
      if (customBusy) return;
      setCustomBusy(true);
      try {
        const results = await pickAndProcessPhotos({
          removeBackground: opts.removeBackground,
          selectionLimit: 10,
        });
        if (results.length === 0) return;
        const customs: CustomSticker[] = results.map((r, i) => ({
          id: `custom-${Date.now()}-${i}-${Math.floor(Math.random() * 1e6)}`,
          uri: r.uri,
          width: r.width,
          height: r.height,
        }));
        setCustomStickers((prev) => [...prev, ...customs]);
        for (const c of customs) {
          placeImageStickerAtCenter(c);
          dbAddCustomSticker(c).catch((err) =>
            console.warn('[db] save custom sticker:', err),
          );
        }
      } catch (e) {
        console.warn('[custom sticker] pick failed:', e);
      } finally {
        setCustomBusy(false);
      }
    },
    [customBusy, placeImageStickerAtCenter],
  );

  const handleUseCustomSticker = useCallback(
    (id: string) => {
      const found = customStickers.find((c) => c.id === id);
      if (found) placeImageStickerAtCenter(found);
    },
    [customStickers, placeImageStickerAtCenter],
  );

  const handleRemoveCustomSticker = useCallback((id: string) => {
    setCustomStickers((prev) => prev.filter((c) => c.id !== id));
    dbRemoveCustomSticker(id).catch((err) =>
      console.warn('[db] remove custom sticker:', err),
    );
  }, []);

  const reOpenTextEditor = useCallback(
    (sticker: StickerData) => {
      if (sticker.type !== 'text') return;
      let faceId: string | null = null;
      for (const sh of book.sheets) {
        if (sh.front.stickers.some((s) => s.id === sticker.id)) {
          faceId = sh.front.id;
          break;
        }
        if (sh.back.stickers.some((s) => s.id === sticker.id)) {
          faceId = sh.back.id;
          break;
        }
      }
      if (faceId) {
        updateFace(
          faceId,
          (f) => ({
            ...f,
            stickers: f.stickers.filter((s) => s.id !== sticker.id),
          }),
          true,
        );
      }
      textFontSizeSV.value = sticker.fontSize ?? TEXT_DEFAULT_FONT_SIZE;
      textScaleSV.value = sticker.scale;
      textRotSV.value = sticker.rotation;
      textTxSV.value = sticker.x - pageWidth / 2;
      textTySV.value = sticker.y - pageHeight / 2;
      setSelectedStickerId(null);
      setTextDraft({
        text: sticker.content,
        fontFamily: sticker.fontFamily ?? '',
        color: sticker.color ?? '#2b2b2b',
      });
    },
    [
      book,
      updateFace,
      pageWidth,
      pageHeight,
      textFontSizeSV,
      textScaleSV,
      textRotSV,
      textTxSV,
      textTySV,
    ],
  );

  const handleSelectSticker = useCallback(
    (id: string | null) => {
      if (id === null) {
        setSelectedStickerId(null);
        return;
      }
      let found: StickerData | null = null;
      for (const sh of book.sheets) {
        found =
          sh.front.stickers.find((s) => s.id === id) ??
          sh.back.stickers.find((s) => s.id === id) ??
          null;
        if (found) break;
      }
      if (found && found.type === 'text' && editMode) {
        reOpenTextEditor(found);
        return;
      }
      setSelectedStickerId(id);
    },
    [book, editMode, reOpenTextEditor],
  );

  const handleCommitText = useCallback(() => {
    if (!textDraft || !textDraft.text.trim() || !stickerTarget) return;
    const sticker: StickerData = {
      id: `sticker-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      type: 'text',
      content: textDraft.text.trim(),
      x: pageWidth / 2 + textTxSV.value,
      y: pageHeight / 2 + textTySV.value,
      scale: textScaleSV.value,
      rotation: textRotSV.value,
      color: textDraft.color,
      fontFamily: textDraft.fontFamily,
      fontSize: textFontSizeSV.value,
    };
    handleAddSticker(stickerTarget, sticker);
    setTool((t) => ({ ...t, tool: 'select' }));
    setTextDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textDraft, stickerTarget, pageWidth, pageHeight, handleAddSticker]);

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const last = p[p.length - 1]!;
      setFuture((f) => [...f, book]);
      setBook(last);
      setSelectedStickerId(null);
      return p.slice(0, -1);
    });
  }, [book]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[f.length - 1]!;
      setPast((p) => [...p, book]);
      setBook(next);
      setSelectedStickerId(null);
      return f.slice(0, -1);
    });
  }, [book]);

  const demoNext = () => animateTo(Math.min(currentIndex + 1, sheetsCount));
  const demoPrev = () => animateTo(Math.max(currentIndex - 1, 0));

  const sliderLen = Math.min(pageHeight * 0.75, 260);

  if (!loaded) {
    return (
      <View style={styles.stage}>
        <Text style={styles.caption}>Loading…</Text>
      </View>
    );
  }

  return (
    <View style={styles.stage}>
      {editMode && (
        <View style={styles.topRightDock} pointerEvents="box-none">
          <Pressable
            style={[styles.cornerBtn, past.length === 0 && styles.cornerBtnDim]}
            onPress={past.length > 0 ? handleUndo : undefined}
          >
            <Text style={styles.cornerBtnLabel}>↶</Text>
          </Pressable>
          <Pressable
            style={[
              styles.cornerBtn,
              future.length === 0 && styles.cornerBtnDim,
            ]}
            onPress={future.length > 0 ? handleRedo : undefined}
          >
            <Text style={styles.cornerBtnLabel}>↷</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.bookRow}>
        <View style={[styles.sideGutter, { height: pageHeight }]}>
          {editMode && textDraft && (
            <FontSizeSlider
              valueSV={textFontSizeSV}
              min={12}
              max={20}
              step={1}
              length={sliderLen}
            />
          )}
        </View>

        <View style={[styles.bookWrap, { width: bookWidth, height: pageHeight }]}>
          <View
            style={[styles.base, { width: bookWidth, height: pageHeight }]}
          />

          <BookLayer
            bookWidth={bookWidth}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            flipGesture={gesture}
          >
            {book.sheets.map((sheet, i) => (
              <Sheet
                key={sheet.id}
                progress={progress}
                index={i}
                width={pageWidth}
                height={pageHeight}
                front={
                  <PageFaceView
                    face={sheet.front}
                    width={pageWidth}
                    height={pageHeight}
                    editable={
                      editableTarget === sheet.front.id && !textDraft
                    }
                    tool={tool}
                    onAddStroke={handleAddStroke}
                    selectedStickerId={selectedStickerId}
                    onSelectSticker={handleSelectSticker}
                    onUpdateSticker={handleUpdateSticker}
                    onDeleteSticker={handleDeleteSticker}
                    textPreview={
                      stickerTarget === sheet.front.id && textDraft
                        ? {
                            text: textDraft.text,
                            fontFamily: textDraft.fontFamily,
                            color: textDraft.color,
                            fontSizeSV: textFontSizeSV,
                            scaleSV: textScaleSV,
                            rotSV: textRotSV,
                            txSV: textTxSV,
                            tySV: textTySV,
                            onChangeText: (t: string) =>
                              setTextDraft((d) =>
                                d ? { ...d, text: t } : d,
                              ),
                            onSubmit: handleCommitText,
                            onDelete: () => setTextDraft(null),
                          }
                        : null
                    }
                  />
                }
                back={
                  <PageFaceView
                    face={sheet.back}
                    width={pageWidth}
                    height={pageHeight}
                    editable={
                      editableBackTarget === sheet.back.id && !textDraft
                    }
                    tool={tool}
                    onAddStroke={handleAddStroke}
                    selectedStickerId={selectedStickerId}
                    onSelectSticker={handleSelectSticker}
                    onUpdateSticker={handleUpdateSticker}
                    onDeleteSticker={handleDeleteSticker}
                    textPreview={
                      stickerTarget === sheet.back.id && textDraft
                        ? {
                            text: textDraft.text,
                            fontFamily: textDraft.fontFamily,
                            color: textDraft.color,
                            fontSizeSV: textFontSizeSV,
                            scaleSV: textScaleSV,
                            rotSV: textRotSV,
                            txSV: textTxSV,
                            tySV: textTySV,
                            onChangeText: (t: string) =>
                              setTextDraft((d) =>
                                d ? { ...d, text: t } : d,
                              ),
                            onSubmit: handleCommitText,
                            onDelete: () => setTextDraft(null),
                          }
                        : null
                    }
                  />
                }
              />
            ))}
          </BookLayer>

          {editMode && (
            <SpreadDrawLayer
              width={bookWidth}
              height={pageHeight}
              pageWidth={pageWidth}
              tool={tool}
              editableFrontId={editableTarget}
              editableBackId={editableBackTarget}
              onAddStroke={handleAddStroke}
            />
          )}
        </View>

        <View style={[styles.sideGutter, { height: pageHeight }]} />
      </View>

      <Text style={styles.caption}>
        {currentIndex} / {sheetsCount}
      </Text>

      {!editMode && (
        <View style={styles.demoRow}>
          <Pressable style={styles.demoBtn} onPress={demoPrev}>
            <Text style={styles.demoLabel}>◀ prev</Text>
          </Pressable>
          <Pressable style={styles.demoBtn} onPress={demoNext}>
            <Text style={styles.demoLabel}>next ▶</Text>
          </Pressable>
        </View>
      )}

      <Toolbar
        editMode={editMode}
        onToggleEdit={() => {
          setEditMode((e) => !e);
          setSelectedStickerId(null);
        }}
        tool={tool}
        onToolChange={setTool}
        onAddEmoji={handleAddEmojiAtCenter}
        customStickers={customStickers}
        onAddCustomSticker={handleAddCustomSticker}
        onUseCustomSticker={handleUseCustomSticker}
        onRemoveCustomSticker={handleRemoveCustomSticker}
        customBusy={customBusy}
        textDraft={textDraft}
        onTextDraftChange={handleTextDraftChange}
        onCommitText={handleCommitText}
      />
    </View>
  );
}

function BookLayer({
  bookWidth,
  pageWidth,
  pageHeight,
  flipGesture,
  children,
}: {
  bookWidth: number;
  pageWidth: number;
  pageHeight: number;
  flipGesture: ReturnType<typeof useFlipGesture>['gesture'];
  children: React.ReactNode;
}) {
  const inner = (
    <View
      style={{
        width: bookWidth,
        height: pageHeight,
        position: 'absolute',
        left: 0,
        top: 0,
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: pageWidth,
          top: 0,
          width: pageWidth,
          height: pageHeight,
        }}
      >
        {children}
      </View>
    </View>
  );

  return <GestureDetector gesture={flipGesture}>{inner}</GestureDetector>;
}

function PageFaceView({
  face,
  width,
  height,
  editable,
  tool,
  onAddStroke,
  selectedStickerId,
  onSelectSticker,
  onUpdateSticker,
  onDeleteSticker,
  textPreview,
}: {
  face: PageFace;
  width: number;
  height: number;
  editable: boolean;
  tool: DrawToolState;
  onAddStroke: (pageFaceId: string, stroke: Stroke) => void;
  selectedStickerId: string | null;
  onSelectSticker: (id: string | null) => void;
  onUpdateSticker: (pageFaceId: string, sticker: StickerData) => void;
  onDeleteSticker: (pageFaceId: string, stickerId: string) => void;
  textPreview: {
    text: string;
    fontFamily: string;
    color: string;
    fontSizeSV: import('react-native-reanimated').SharedValue<number>;
    scaleSV: import('react-native-reanimated').SharedValue<number>;
    rotSV: import('react-native-reanimated').SharedValue<number>;
    txSV: import('react-native-reanimated').SharedValue<number>;
    tySV: import('react-native-reanimated').SharedValue<number>;
    onChangeText: (text: string) => void;
    onSubmit: () => void;
    onDelete: () => void;
  } | null;
}) {
  return (
    <View
      style={[
        styles.page,
        { backgroundColor: face.color, width, height },
      ]}
    >
      <PageSkiaCanvas
        width={width}
        height={height}
        bg={face.color}
        strokes={face.strokes}
        editable={editable}
        tool={tool}
        onAddStroke={(s) => onAddStroke(face.id, s)}
        drawingEnabled={false}
      />
      <View
        style={[styles.stickerLayer, { width, height }]}
        pointerEvents="box-none"
      >
        {face.stickers.map((s) => (
          <Sticker
            key={s.id}
            data={s}
            editable={editable}
            selected={selectedStickerId === s.id}
            onSelect={onSelectSticker}
            onChange={(next) => onUpdateSticker(face.id, next)}
            onDelete={(id) => onDeleteSticker(face.id, id)}
          />
        ))}
        {textPreview && (
          <TextPreview
            text={textPreview.text}
            fontFamily={textPreview.fontFamily}
            color={textPreview.color}
            fontSizeSV={textPreview.fontSizeSV}
            scaleSV={textPreview.scaleSV}
            rotSV={textPreview.rotSV}
            txSV={textPreview.txSV}
            tySV={textPreview.tySV}
            pageWidth={width}
            pageHeight={height}
            onChangeText={textPreview.onChangeText}
            onSubmit={textPreview.onSubmit}
            onDelete={textPreview.onDelete}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1210',
    gap: 14,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topRightDock: {
    position: 'absolute',
    top: 54,
    left: 14,
    flexDirection: 'row',
    gap: 8,
    zIndex: 100,
  },
  cornerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#26181380',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cornerBtnDim: {
    opacity: 0.35,
  },
  cornerBtnLabel: {
    color: '#f0e3d0',
    fontSize: 18,
    fontWeight: '500',
    lineHeight: 20,
  },
  sideGutter: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookWrap: {},
  base: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#2b1c17',
    borderRadius: 6,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  page: {
    padding: 24,
    borderRadius: 2,
  },
  stickerLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  caption: {
    color: '#c8b9aa',
    fontSize: 13,
  },
  demoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  demoBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#3d2a22',
    borderRadius: 6,
  },
  demoLabel: {
    color: '#f0e3d0',
    fontSize: 13,
  },
});
