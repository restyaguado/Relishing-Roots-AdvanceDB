import { AppError } from './errors.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_COMPRESSED_BYTES = 64 * 1024;
export const MAX_IMAGE_URL_LENGTH = 23 + Math.ceil(MAX_COMPRESSED_BYTES / 3) * 4;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const JPEG_DATA = /^data:image\/jpeg;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
function boundedJpeg(value) {
  if (value.length <= 23 || value.length > MAX_IMAGE_URL_LENGTH || !JPEG_DATA.test(value)) return false;
  const encoded = value.slice(23);
  return encoded.length * 3 / 4 - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0) <= MAX_COMPRESSED_BYTES;
}
const LOCAL_IMAGE = /^\/?(?:ImagesForRecipe|images\/recipes)\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$/i;

export function isRecipeImage(value, allowLocal = true) {
  return typeof value === 'string' && (
    boundedJpeg(value) ||
    (allowLocal && LOCAL_IMAGE.test(value))
  );
}

export async function compressRecipeImage(file) {
  if (!TYPES.includes(file?.type)) throw new AppError('Photo must be a JPEG, PNG or WebP image.');
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new AppError('Photo must be 5 MB or smaller.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h || w * h > 40_000_000) throw new AppError('Photo dimensions are too large.');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new AppError('Image compression is unavailable in this browser.');
    for (const edge of [960, 800, 640, 480, 320, 240, 160]) {
      const scale = Math.min(1, edge / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.82, 0.68, 0.52, 0.38]) {
        const data = canvas.toDataURL('image/jpeg', quality);
        if (isRecipeImage(data, false)) {
          const encoded = data.slice(23);
          const bytes = encoded.length * 3 / 4 - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0);
          if (bytes <= MAX_COMPRESSED_BYTES) return data;
        }
      }
    }
    throw new AppError('Photo could not be compressed. Choose a smaller image.');
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Could not read this photo. Choose another image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
