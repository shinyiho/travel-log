import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import BgRemover from '../../modules/bg-remover';

const STICKERS_DIR = `${FileSystem.documentDirectory}stickers/`;

async function persistToDocuments(tempUri: string): Promise<string> {
  try {
    await FileSystem.makeDirectoryAsync(STICKERS_DIR, { intermediates: true });
  } catch {
    // ignore — dir may already exist
  }
  const ext = tempUri.split('.').pop() ?? 'webp';
  const dest = `${STICKERS_DIR}sticker-${Date.now()}-${Math.floor(
    Math.random() * 1e6,
  )}.${ext}`;
  await FileSystem.copyAsync({ from: tempUri, to: dest });
  return dest;
}

export type ProcessedPhoto = {
  uri: string;
  width: number;
  height: number;
  hadBackgroundRemoved: boolean;
};

type Options = {
  removeBackground?: boolean;
  maxDimension?: number;
  compressQuality?: number;
  selectionLimit?: number;
};

/**
 * Pick up to N photos, optionally run Vision background removal on each, then
 * resize + WebP-compress. Returns file URIs ready for rendering as stickers.
 */
export async function pickAndProcessPhotos(
  opts: Options = {},
): Promise<ProcessedPhoto[]> {
  const {
    removeBackground = true,
    maxDimension = 1024,
    compressQuality = 0.82,
    selectionLimit = 10,
  } = opts;

  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Photo library permission was denied.');
  }

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit,
    quality: 1,
    exif: false,
  });
  if (picked.canceled || picked.assets.length === 0) return [];

  const supportsBgRemoval =
    removeBackground && (await BgRemover.isSupported().catch(() => false));

  const out: ProcessedPhoto[] = [];
  for (const asset of picked.assets) {
    let workingUri = asset.uri;
    let hadBackgroundRemoved = false;

    if (supportsBgRemoval) {
      try {
        workingUri = await BgRemover.removeBackground(workingUri);
        hadBackgroundRemoved = true;
      } catch (e) {
        console.warn('[bg-remover] falling back to original:', e);
      }
    }

    const resized = await ImageManipulator.manipulateAsync(
      workingUri,
      [{ resize: { width: maxDimension } }],
      {
        compress: compressQuality,
        format: ImageManipulator.SaveFormat.WEBP,
      },
    );

    const persistentUri = await persistToDocuments(resized.uri);

    out.push({
      uri: persistentUri,
      width: resized.width,
      height: resized.height,
      hadBackgroundRemoved,
    });
  }
  return out;
}
