const MAX_RAW_MEAL_PHOTO_BYTES = 15 * 1024 * 1024;
const MAX_UPLOAD_MEAL_PHOTO_BYTES = 4 * 1024 * 1024;
const TARGET_COMPRESSED_BYTES = 900 * 1024;
const MAX_DIMENSION_PX = 1600;

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SUPPORTED_EXT_RE = /\.(jpe?g|png|webp)$/i;

/**
 * Validates user-selected meal photo types (normalizing image/jpg and filename extensions).
 */
export function validateMealPhotoFile(file: File): string | null {
  const mime = file.type.toLowerCase().trim();
  const hasSupportedMime = mime ? ALLOWED_IMAGE_MIME.has(mime) : false;
  const hasSupportedExt = SUPPORTED_EXT_RE.test(file.name);

  if (!hasSupportedMime && !(mime === '' && hasSupportedExt)) {
    return 'Only JPEG, PNG, or WebP meal photos are supported.';
  }
  if (file.size > MAX_RAW_MEAL_PHOTO_BYTES) {
    return 'Photo exceeds 15 MB raw limit. Please select a smaller image.';
  }
  return null;
}

export function needsMealPhotoPreparation(file: File): boolean {
  const mime = file.type.toLowerCase().trim();
  if (mime === 'image/jpg' || mime === '') {
    return true;
  }
  return file.size > TARGET_COMPRESSED_BYTES;
}

function replaceExtensionWithJpg(filename: string): string {
  const stripped = filename.replace(/\.[^.]+$/, '');
  return `${stripped || 'meal-photo'}.jpg`;
}

function loadHtmlImage(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    const timer = setTimeout(
      () => reject(new Error('Image decode timed out')),
      2000,
    );
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Failed to decode meal image'));
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

/**
 * Downscales and compresses high-resolution smartphone photos to a fast JPEG
 * well below Vercel's 4.5 MB serverless payload ceiling.
 * Falls back cleanly to the original file in non-canvas environments (e.g. unit tests).
 */
export async function prepareMealPhotoUpload(file: File): Promise<File> {
  const validationError = validateMealPhotoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const normalizedOriginal =
    file.type === 'image/jpg' || file.type === ''
      ? new File([file], replaceExtensionWithJpg(file.name), {
          type: 'image/jpeg',
          lastModified: file.lastModified,
        })
      : file;

  const isJsdom =
    typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

  if (
    isJsdom ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    if (normalizedOriginal.size > MAX_UPLOAD_MEAL_PHOTO_BYTES) {
      throw new Error('Photo exceeds 4 MB upload limit. Please select a smaller image.');
    }
    return normalizedOriginal;
  }

  const objectUrl = URL.createObjectURL(normalizedOriginal);
  try {
    const img = await loadHtmlImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return normalizedOriginal;
    }

    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    if (scale === 1 && normalizedOriginal.size <= TARGET_COMPRESSED_BYTES) {
      return normalizedOriginal;
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return normalizedOriginal;
    }
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    let blob = await canvasToJpegBlob(canvas, 0.82);
    if (blob && blob.size > TARGET_COMPRESSED_BYTES) {
      const smallerBlob = await canvasToJpegBlob(canvas, 0.68);
      if (smallerBlob) blob = smallerBlob;
    }

    if (!blob) {
      if (normalizedOriginal.size > MAX_UPLOAD_MEAL_PHOTO_BYTES) {
        throw new Error('Photo exceeds 4 MB upload limit. Please select a smaller image.');
      }
      return normalizedOriginal;
    }

    const compressedFile = new File(
      [blob],
      replaceExtensionWithJpg(normalizedOriginal.name),
      { type: 'image/jpeg', lastModified: Date.now() },
    );

    const bestFile =
      compressedFile.size < normalizedOriginal.size || scale < 1
        ? compressedFile
        : normalizedOriginal;

    if (bestFile.size > MAX_UPLOAD_MEAL_PHOTO_BYTES) {
      throw new Error('Photo exceeds 4 MB upload limit after compression.');
    }

    return bestFile;
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes('upload limit')
    ) {
      throw err;
    }
    if (normalizedOriginal.size > MAX_UPLOAD_MEAL_PHOTO_BYTES) {
      throw new Error('Photo exceeds 4 MB upload limit. Please select a smaller image.');
    }
    return normalizedOriginal;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
