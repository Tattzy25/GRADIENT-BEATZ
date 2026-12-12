import type { UploadedPhoto } from '../types/roast';
import { stripBase64Prefix } from './roastApi';

export type PhotoProcessResult =
  | { ok: true; photo: UploadedPhoto }
  | { ok: false; error: string };

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('File reader returned an unexpected result.'));
      }
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('Browser failed to read the file.'));
    reader.readAsDataURL(file);
  });
}

function detectImageMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF: GIF87a / GIF89a
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return 'image/gif';
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }

  // ISO Base Media File Format (AVIF / HEIC / HEIF): ....ftyp<brand>
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (
      brand === 'heic' ||
      brand === 'heix' ||
      brand === 'hevc' ||
      brand === 'hevx' ||
      brand === 'mif1' ||
      brand === 'msf1'
    ) {
      return brand === 'mif1' || brand === 'msf1' ? 'image/heif' : 'image/heic';
    }
  }

  return null;
}

export async function fileToUploadedPhoto(
  file: File,
  source: 'upload' | 'camera' = 'upload',
): Promise<PhotoProcessResult> {
  const displayName = file.name || 'Unnamed file';

  if (file.size <= 0) {
    return { ok: false, error: `"${displayName}" is empty.` };
  }

  if (file.type && !file.type.startsWith('image/')) {
    return {
      ok: false,
      error: `"${displayName}" is not an image (${file.type}).`,
    };
  }

  let detectedMime: string | null = null;
  try {
    const headerBuffer = await file.slice(0, 12).arrayBuffer();
    detectedMime = detectImageMimeFromBytes(new Uint8Array(headerBuffer));
  } catch (err) {
    const reason = err instanceof Error && err.message ? err.message : 'failed to read file bytes';
    return { ok: false, error: `"${displayName}" could not be read (${reason}).` };
  }

  if (!detectedMime) {
    return {
      ok: false,
      error: `"${displayName}" is not a supported image file (JPEG, PNG, WebP, GIF, BMP, AVIF, or HEIC).`,
    };
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const rawBase64 = stripBase64Prefix(dataUrl);
    if (!rawBase64) {
      return { ok: false, error: `"${displayName}" produced empty image data.` };
    }

    const previewUrl = URL.createObjectURL(file);

    return {
      ok: true,
      photo: {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: displayName,
        mimeType: detectedMime,
        rawBase64,
        previewUrl,
        sizeBytes: file.size,
        source,
      },
    };
  } catch (err) {
    const reason = err instanceof Error && err.message ? err.message : 'file read failed';
    return { ok: false, error: `"${displayName}" could not be read (${reason}).` };
  }
}

export function canvasToUploadedPhoto(
  canvas: HTMLCanvasElement,
): Promise<PhotoProcessResult> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve({ ok: false, error: 'Failed to encode captured camera frame.' });
          return;
        }
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const rawBase64 = stripBase64Prefix(dataUrl);
          if (!rawBase64) {
            resolve({ ok: false, error: 'Captured camera frame produced empty image data.' });
            return;
          }
          const previewUrl = URL.createObjectURL(blob);
          resolve({
            ok: true,
            photo: {
              id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              name: `camera-${Date.now()}.jpg`,
              mimeType: 'image/jpeg',
              rawBase64,
              previewUrl,
              sizeBytes: blob.size,
              source: 'camera',
            },
          });
        } catch (err) {
          const reason = err instanceof Error && err.message ? err.message : 'canvas export failed';
          resolve({ ok: false, error: `Failed to capture camera frame (${reason}).` });
        }
      },
      'image/jpeg',
      0.92,
    );
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
