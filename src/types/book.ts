export type Tool = 'pen' | 'select';

export type Stroke = {
  id: string;
  pathSvg: string;
  color: string;
  width: number;
  tool: Tool;
};

export type StickerType = 'emoji' | 'image' | 'text';

export type Sticker = {
  id: string;
  type: StickerType;
  content: string; // emoji char or image URI or text content
  x: number;
  y: number;
  scale: number;
  rotation: number; // radians
  width?: number; // native pixel width (images only)
  height?: number; // native pixel height (images only)
  color?: string; // text color
  fontFamily?: string; // text font
  fontSize?: number; // text base font size before scale
};

export type PageFace = {
  id: string;
  label: string;
  color: string;
  strokes: Stroke[];
  stickers: Sticker[];
};

export type Sheet = {
  id: string;
  front: PageFace;
  back: PageFace;
};

export type Book = {
  id: string;
  title: string;
  sheets: Sheet[];
};

export type CustomSticker = {
  id: string;
  uri: string;
  width: number;
  height: number;
};

export type DrawToolState = {
  tool: Tool;
  color: string; // base #RRGGBB, no alpha
  opacity: number; // 0..1
  width: number;
};

export const PALETTE = ['#2b2b2b', '#c94f4f', '#e0a64a', '#4a7d6b', '#3d6691'] as const;
export const BRUSH_SIZES = [3, 6, 12] as const;
export const EMOJI_STICKERS = [
  '⭐',
  '❤️',
  '🌸',
  '✨',
  '📍',
  '🎈',
  '🍜',
  '🗺️',
  '📷',
  '🌙',
] as const;

export const TEXT_FONTS = [
  { label: 'handwrite', family: 'Noteworthy' },
  { label: 'sans', family: 'System' },
  { label: 'serif', family: 'Georgia' },
  { label: 'typewriter', family: 'American Typewriter' },
  { label: 'marker', family: 'Marker Felt' },
] as const;

export const TEXT_DEFAULT_FONT_SIZE = 22;
