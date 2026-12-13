function drawAndCompress(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): string {
  const { naturalWidth, naturalHeight } = img;
  let targetW = naturalWidth;
  let targetH = naturalHeight;

  if (naturalWidth > maxDim || naturalHeight > maxDim) {
    if (naturalWidth >= naturalHeight) {
      targetW = maxDim;
      targetH = Math.round((naturalHeight / naturalWidth) * maxDim);
    } else {
      targetH = maxDim;
      targetW = Math.round((naturalWidth / naturalHeight) * maxDim);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetW);
  canvas.height = Math.max(1, targetH);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas for image compression.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', quality);
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

/**
 * Resizes and compresses any uploaded photo via Canvas to max 1280px JPEG (0.8 quality)
 * before base64 encoding so large phone photos never lag or hit payload limits.
 */
export async function compressImageFile(
  file: File,
  maxDim = 1280,
  quality = 0.8
): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const dataUrl = drawAndCompress(img, maxDim, quality);
    return {
      dataUrl,
      mimeType: 'image/jpeg',
      name: file.name || 'crisis-photo.jpg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Loads a local bundled sample image URL and compresses it cleanly to JPEG base64.
 */
export async function compressImageUrl(
  url: string,
  name: string,
  maxDim = 1280,
  quality = 0.8
): Promise<{ dataUrl: string; mimeType: string; name: string }> {
  const img = await loadImageElement(url);
  const dataUrl = drawAndCompress(img, maxDim, quality);
  return {
    dataUrl,
    mimeType: 'image/jpeg',
    name,
  };
}

/**
 * Generates compact thumbnails for browser localStorage history so storage quota stays healthy.
 */
export async function createThumbnailDataUrl(
  dataUrl: string,
  maxDim = 320,
  quality = 0.65
): Promise<string> {
  try {
    const img = await loadImageElement(dataUrl);
    return drawAndCompress(img, maxDim, quality);
  } catch {
    return '';
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read audio recording.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to encode audio file.'));
    reader.readAsDataURL(blob);
  });
}
