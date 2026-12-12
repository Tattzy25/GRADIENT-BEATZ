import type { UploadedPhoto } from '../types/roast';
import { stripBase64Prefix } from './roastApi';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('unreadable'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
    reader.readAsDataURL(file);
  });
}

export async function fileToUploadedPhoto(
  file: File,
  source: 'upload' | 'camera' = 'upload',
): Promise<UploadedPhoto | null> {
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const rawBase64 = stripBase64Prefix(dataUrl);
    if (!rawBase64) return null;

    const mimeType =
      file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
    const previewUrl = URL.createObjectURL(file);

    return {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: file.name || `photo-${Date.now()}.jpg`,
      mimeType,
      rawBase64,
      previewUrl,
      sizeBytes: file.size,
      source,
    };
  } catch {
    return null;
  }
}

export function canvasToUploadedPhoto(canvas: HTMLCanvasElement): Promise<UploadedPhoto | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          resolve(null);
          return;
        }
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const rawBase64 = stripBase64Prefix(dataUrl);
          if (!rawBase64) {
            resolve(null);
            return;
          }
          const previewUrl = URL.createObjectURL(blob);
          resolve({
            id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: `camera-${Date.now()}.jpg`,
            mimeType: 'image/jpeg',
            rawBase64,
            previewUrl,
            sizeBytes: blob.size,
            source: 'camera',
          });
        } catch {
          resolve(null);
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
