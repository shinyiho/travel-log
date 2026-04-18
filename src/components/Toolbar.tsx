import { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import { ColorSpectrum } from '@/components/ColorSpectrum';
import { OpacitySlider } from '@/components/OpacitySlider';
import {
  BRUSH_SIZES,
  EMOJI_STICKERS,
  PALETTE,
  TEXT_FONTS,
  type CustomSticker,
  type DrawToolState,
} from '@/types/book';
import { applyAlpha, hexToHue, hslToHex } from '@/utils/color';

export type TextDraft = {
  text: string;
  fontFamily: string;
  color: string;
};

type Props = {
  editMode: boolean;
  onToggleEdit: () => void;
  tool: DrawToolState;
  onToolChange: (t: DrawToolState) => void;
  onAddEmoji: (emoji: string) => void;
  customStickers: CustomSticker[];
  onAddCustomSticker: (opts: { removeBackground: boolean }) => void;
  onUseCustomSticker: (id: string) => void;
  onRemoveCustomSticker: (id: string) => void;
  customBusy: boolean;
  textDraft: TextDraft | null;
  onTextDraftChange: (next: TextDraft | null) => void;
  onCommitText: () => void;
};

type Panel = 'none' | 'pen' | 'sticker';
type StickerView = 'picker' | 'addPhoto';

export function Toolbar({
  editMode,
  onToggleEdit,
  tool,
  onToolChange,
  onAddEmoji,
  customStickers,
  onAddCustomSticker,
  onUseCustomSticker,
  onRemoveCustomSticker,
  customBusy,
  textDraft,
  onTextDraftChange,
  onCommitText,
}: Props) {
  const { width: screenW } = useWindowDimensions();
  const sliderW = Math.min(screenW - 60, 320);
  const [panel, setPanel] = useState<Panel>('none');
  const [stickerView, setStickerView] = useState<StickerView>('picker');

  const currentColor = applyAlpha(tool.color, tool.opacity);

  const onPressPen = () => {
    if (textDraft) onTextDraftChange(null);
    if (tool.tool === 'pen') {
      onToolChange({ ...tool, tool: 'select' });
      setPanel('none');
    } else {
      onToolChange({ ...tool, tool: 'pen' });
      setPanel('pen');
    }
  };

  const onPressSticker = () => {
    if (textDraft) onTextDraftChange(null);
    setPanel((cur) => {
      const next = cur === 'sticker' ? 'none' : 'sticker';
      if (next === 'sticker') setStickerView('picker');
      return next;
    });
  };

  const onPressText = () => {
    if (textDraft) {
      onTextDraftChange(null);
    } else {
      setPanel('none');
      onTextDraftChange({
        text: '',
        fontFamily: TEXT_FONTS[0].family,
        color: PALETTE[0],
      });
    }
  };

  const submitText = () => {
    if (!textDraft || !textDraft.text.trim()) return;
    onCommitText();
  };

  return (
    <View style={styles.container}>
      {editMode && panel === 'pen' && (
        <View style={styles.popPanel}>
          <View style={styles.sizeRow}>
            {BRUSH_SIZES.map((w) => (
              <Pressable
                key={w}
                style={[
                  styles.sizeBtn,
                  tool.width === w && styles.sizeBtnActive,
                ]}
                onPress={() =>
                  onToolChange({ ...tool, tool: 'pen', width: w })
                }
              >
                <View
                  style={{
                    width: w + 2,
                    height: w + 2,
                    borderRadius: (w + 2) / 2,
                    backgroundColor: '#f0e3d0',
                  }}
                />
              </Pressable>
            ))}
          </View>
          <View style={styles.paletteRow}>
            {PALETTE.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.swatch,
                  { backgroundColor: c },
                  tool.color === c && styles.swatchActive,
                ]}
                onPress={() =>
                  onToolChange({
                    ...tool,
                    tool: 'pen',
                    color: c,
                  })
                }
              />
            ))}
          </View>
          <ColorSpectrum
            hue={hexToHue(tool.color)}
            width={sliderW}
            onChange={(h) =>
              onToolChange({
                ...tool,
                tool: 'pen',
                color: hslToHex(h, 1, 0.5),
              })
            }
          />
          <OpacitySlider
            color={tool.color}
            opacity={tool.opacity}
            width={sliderW}
            onChange={(op) => onToolChange({ ...tool, opacity: op })}
          />
        </View>
      )}

      {editMode && panel === 'sticker' && stickerView === 'picker' && (
        <View style={styles.popPanel}>
          <View style={styles.emojiRow}>
            {EMOJI_STICKERS.map((e) => (
              <Pressable
                key={e}
                style={styles.emojiBtn}
                onPress={() => {
                  onAddEmoji(e);
                  setPanel('none');
                }}
              >
                <Text style={styles.emojiLabel}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.customRow}>
            {customStickers.map((s) => (
              <Pressable
                key={s.id}
                style={styles.customTile}
                onPress={() => {
                  onUseCustomSticker(s.id);
                  setPanel('none');
                }}
                onLongPress={() => onRemoveCustomSticker(s.id)}
                delayLongPress={450}
              >
                <Image source={{ uri: s.uri }} style={styles.customImage} />
              </Pressable>
            ))}
            <Pressable
              style={[
                styles.customTile,
                styles.addTile,
                customBusy && styles.btnDisabled,
              ]}
              onPress={
                customBusy ? undefined : () => setStickerView('addPhoto')
              }
            >
              <Text style={styles.addTileLabel}>
                {customBusy ? '…' : '+'}
              </Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            tap: add to page · long-press: delete from library
          </Text>
        </View>
      )}

      {editMode && panel === 'sticker' && stickerView === 'addPhoto' && (
        <View style={styles.popPanel}>
          <View style={styles.photoRow}>
            <Pressable
              style={styles.photoOption}
              disabled={customBusy}
              onPress={() => {
                setPanel('none');
                onAddCustomSticker({ removeBackground: true });
              }}
            >
              <Text style={styles.photoOptionIcon}>✂️</Text>
              <Text style={styles.photoOptionLabel}>cutout</Text>
            </Pressable>
            <Pressable
              style={styles.photoOption}
              disabled={customBusy}
              onPress={() => {
                setPanel('none');
                onAddCustomSticker({ removeBackground: false });
              }}
            >
              <Text style={styles.photoOptionIcon}>🖼️</Text>
              <Text style={styles.photoOptionLabel}>original</Text>
            </Pressable>
          </View>
          <Pressable
            style={styles.backBtn}
            onPress={() => setStickerView('picker')}
          >
            <Text style={styles.backLabel}>← back</Text>
          </Pressable>
        </View>
      )}

      {editMode && textDraft && (
        <View style={styles.popPanel}>
          <View style={styles.fontRow}>
            {TEXT_FONTS.map((f) => (
              <Pressable
                key={f.family}
                style={[
                  styles.fontBtn,
                  textDraft.fontFamily === f.family && styles.fontBtnActive,
                ]}
                onPress={() =>
                  onTextDraftChange({ ...textDraft, fontFamily: f.family })
                }
              >
                <Text
                  style={[
                    styles.fontSample,
                    { fontFamily: f.family },
                  ]}
                >
                  Aa
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.paletteRow}>
            {PALETTE.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.swatch,
                  { backgroundColor: c },
                  textDraft.color === c && styles.swatchActive,
                ]}
                onPress={() =>
                  onTextDraftChange({ ...textDraft, color: c })
                }
              />
            ))}
          </View>
          <Pressable
            style={[
              styles.addTextBtn,
              !textDraft.text.trim() && styles.btnDisabled,
            ]}
            onPress={submitText}
            disabled={!textDraft.text.trim()}
          >
            <Text style={styles.addTextLabel}>done</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.root}>
        <View style={styles.rowMain}>
          <Pressable
            style={[styles.btn, editMode && styles.btnActive]}
            onPress={() => {
              onToggleEdit();
              setPanel('none');
            }}
          >
            <Text style={styles.btnLabel}>{editMode ? '✕' : '✎ edit'}</Text>
          </Pressable>

          {editMode && (
            <>
              <Pressable
                style={[
                  styles.penBtn,
                  tool.tool === 'pen' && styles.btnActive,
                ]}
                onPress={onPressPen}
              >
                <Text style={styles.btnLabel}>✏️</Text>
                <View
                  style={[
                    styles.penColorDot,
                    { backgroundColor: currentColor },
                  ]}
                />
              </Pressable>

              <Pressable
                style={[
                  styles.btn,
                  panel === 'sticker' && styles.btnActive,
                ]}
                onPress={onPressSticker}
              >
                <Text style={styles.btnLabel}>🎉</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.btn,
                  !!textDraft && styles.btnActive,
                ]}
                onPress={onPressText}
              >
                <Text style={styles.textBtnLabel}>T</Text>
              </Pressable>

            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 8,
    width: '100%',
  },
  popPanel: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#26181380',
    borderRadius: 12,
    maxWidth: '94%',
  },
  sizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  paletteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emojiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    maxWidth: 320,
  },
  emojiBtn: {
    width: 44,
    height: 44,
    backgroundColor: '#3d2a22',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiLabel: {
    fontSize: 26,
    lineHeight: 32,
  },
  customRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    maxWidth: 320,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#00000030',
  },
  customTile: {
    width: 50,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#3d2a22',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  customImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  addTile: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#f0e3d0',
  },
  addTileLabel: {
    color: '#f0e3d0',
    fontSize: 26,
    fontWeight: '400',
    lineHeight: 30,
  },
  hint: {
    color: '#c8b9aa',
    fontSize: 10,
    marginTop: 2,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoOption: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: '#3d2a22',
    borderRadius: 8,
    minWidth: 88,
    gap: 2,
  },
  photoOptionIcon: {
    fontSize: 24,
    lineHeight: 28,
  },
  photoOptionLabel: {
    color: '#f0e3d0',
    fontSize: 12,
    fontWeight: '500',
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  backLabel: {
    color: '#c8b9aa',
    fontSize: 12,
  },
  root: {
    flexDirection: 'column',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#26181380',
    borderRadius: 10,
    maxWidth: '94%',
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    rowGap: 6,
    columnGap: 8,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  btn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#3d2a22',
    borderRadius: 6,
    minWidth: 36,
    alignItems: 'center',
  },
  penBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#3d2a22',
    borderRadius: 6,
  },
  penColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#f0e3d0',
  },
  btnActive: {
    backgroundColor: '#8a5a3a',
  },
  btnDisabled: {
    opacity: 0.35,
  },
  btnLabel: {
    color: '#f0e3d0',
    fontSize: 13,
    fontWeight: '500',
  },
  textBtnLabel: {
    color: '#f0e3d0',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Georgia',
  },
  fontRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    maxWidth: 320,
  },
  fontBtn: {
    minWidth: 56,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#3d2a22',
    borderRadius: 8,
    alignItems: 'center',
    gap: 2,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  fontBtnActive: {
    borderColor: '#f0e3d0',
  },
  fontSample: {
    color: '#f0e3d0',
    fontSize: 18,
    lineHeight: 22,
  },
  fontLabel: {
    color: '#c8b9aa',
    fontSize: 10,
  },
  addTextBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: '#8a5a3a',
    borderRadius: 8,
    marginTop: 4,
  },
  addTextLabel: {
    color: '#f0e3d0',
    fontSize: 14,
    fontWeight: '600',
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: '#f0e3d0',
  },
  sizeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3d2a22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sizeBtnActive: {
    backgroundColor: '#8a5a3a',
  },
});
