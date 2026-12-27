export interface CompressImageOptions {
  maxWidth?: number;
  maxBytes?: number;
}

export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  mimeType: string;
  compressed: boolean;
  exceedsLimit: boolean;
}

export const MAX_IMAGE_BYTES = 512 * 1024; // 524,288 bytes
const MAX_DATA_URL_CHARS = 749_000; // safely below Firestore rule (< 750,000) and 1 MiB doc limit
const QUALITY_MIN = 0.35;
const QUALITY_MAX = 0.95;
const BINARY_SEARCH_ITERATIONS = 7; // 6–8 iterations gives ~0.005 quality precision
const SCALE_STEP = 0.9;
const MIN_SCALE_WIDTH = 480;
const FINAL_GUARD_WIDTH = 360;
const FINAL_GUARD_QUALITY = 0.25;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2).replace(/\.?0+$/, '')} MB`;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert image blob to Base64 data URL.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image blob.'));
    reader.readAsDataURL(blob);
  });
}

function drawToCanvas(
  img: HTMLImageElement,
  width: number,
  height: number,
  fillWhiteBackground: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create canvas 2D context.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fillWhiteBackground) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

/**
 * Binary-searches quality in [QUALITY_MIN, QUALITY_MAX] for the given canvas to
 * return the highest-quality blob whose size is <= maxBytes (closest to 512 KB).
 * Returns `smallestBlob` as fallback if even QUALITY_MIN exceeds maxBytes.
 */
async function binarySearchQuality(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  maxBytes: number
): Promise<{ fitBlob: Blob | null; smallestBlob: Blob | null }> {
  // Check top quality first: if 0.95 already fits, no need to search lower
  const highBlob = await canvasToBlob(canvas, mimeType, QUALITY_MAX);
  if (highBlob && highBlob.size <= maxBytes) {
    return { fitBlob: highBlob, smallestBlob: highBlob };
  }

  // Check bottom quality: if 0.35 still exceeds maxBytes, caller must downscale
  const lowBlob = await canvasToBlob(canvas, mimeType, QUALITY_MIN);
  if (!lowBlob || lowBlob.size > maxBytes) {
    return {
      fitBlob: null,
      smallestBlob:
        lowBlob && (!highBlob || lowBlob.size < highBlob.size) ? lowBlob : highBlob,
    };
  }

  let lo = QUALITY_MIN;
  let hi = QUALITY_MAX;
  let bestFit: Blob = lowBlob;

  for (let i = 0; i < BINARY_SEARCH_ITERATIONS; i += 1) {
    const mid = Number(((lo + hi) / 2).toFixed(4));
    const blob = await canvasToBlob(canvas, mimeType, mid);
    if (!blob) continue;

    if (blob.size <= maxBytes) {
      // Pick the highest-quality blob under maxBytes (closest to 512 KB)
      bestFit = blob;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return { fitBlob: bestFit, smallestBlob: bestFit };
}

export async function compressImage(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const maxBytes = options.maxBytes ?? MAX_IMAGE_BYTES;

  // 1. Early bypass: skip canvas re-encoding completely when strictly < 512 KB
  if (file.size < maxBytes) {
    const dataUrl = await blobToDataUrl(file);
    let width = 0;
    let height = 0;
    try {
      const img = await loadImage(file);
      width = img.naturalWidth || img.width || 0;
      height = img.naturalHeight || img.height || 0;
    } catch {
      /* metadata optional on bypass */
    }
    return {
      dataUrl,
      originalBytes: file.size,
      compressedBytes: file.size,
      width,
      height,
      mimeType: file.type || 'image/webp',
      compressed: false,
      exceedsLimit: dataUrl.length >= MAX_DATA_URL_CHARS,
    };
  }

  // 2. For files >= 512 KB: start at original dimensions (unless caller explicitly set maxWidth)
  const img = await loadImage(file);
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;

  if (!naturalWidth || !naturalHeight) {
    throw new Error('Selected image has invalid dimensions.');
  }

  let targetWidth = options.maxWidth ? Math.min(naturalWidth, options.maxWidth) : naturalWidth;
  let targetHeight = Math.max(1, Math.round((naturalHeight / naturalWidth) * targetWidth));

  // Prefer image/webp (preserves transparency); fallback to image/jpeg if unsupported
  let mimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
  let canvas = drawToCanvas(img, targetWidth, targetHeight, false);
  const probeBlob = await canvasToBlob(canvas, 'image/webp', QUALITY_MAX);

  if (!probeBlob || probeBlob.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    canvas = drawToCanvas(img, targetWidth, targetHeight, true);
  }

  let selectedBlob: Blob | null = null;
  let selectedWidth = targetWidth;
  let selectedHeight = targetHeight;

  // Try binary search at original dimensions first
  let searchResult = await binarySearchQuality(canvas, mimeType, maxBytes);
  if (searchResult.fitBlob) {
    selectedBlob = searchResult.fitBlob;
  } else {
    selectedBlob = searchResult.smallestBlob;
  }

  // Step down dimensions by 0.9x ONLY if even quality 0.35 exceeds maxBytes
  let fitFound = Boolean(searchResult.fitBlob);
  while (!fitFound && targetWidth > MIN_SCALE_WIDTH) {
    const nextWidth = Math.max(MIN_SCALE_WIDTH, Math.round(targetWidth * SCALE_STEP));
    if (nextWidth === targetWidth) break;
    targetWidth = nextWidth;
    targetHeight = Math.max(1, Math.round((naturalHeight / naturalWidth) * targetWidth));
    canvas = drawToCanvas(img, targetWidth, targetHeight, mimeType === 'image/jpeg');

    searchResult = await binarySearchQuality(canvas, mimeType, maxBytes);
    if (searchResult.fitBlob) {
      selectedBlob = searchResult.fitBlob;
      selectedWidth = targetWidth;
      selectedHeight = targetHeight;
      fitFound = true;
    } else if (
      searchResult.smallestBlob &&
      (!selectedBlob || searchResult.smallestBlob.size < selectedBlob.size)
    ) {
      selectedBlob = searchResult.smallestBlob;
      selectedWidth = targetWidth;
      selectedHeight = targetHeight;
    }
  }

  // Final guard: one last pass at 360px / 0.25 quality if still over maxBytes
  if (!fitFound && (!selectedBlob || selectedBlob.size > maxBytes)) {
    const guardWidth = Math.min(naturalWidth, FINAL_GUARD_WIDTH);
    const guardHeight = Math.max(1, Math.round((naturalHeight / naturalWidth) * guardWidth));
    const guardCanvas = drawToCanvas(img, guardWidth, guardHeight, mimeType === 'image/jpeg');
    const guardBlob = await canvasToBlob(guardCanvas, mimeType, FINAL_GUARD_QUALITY);
    if (guardBlob && (!selectedBlob || guardBlob.size < selectedBlob.size)) {
      selectedBlob = guardBlob;
      selectedWidth = guardWidth;
      selectedHeight = guardHeight;
    }
  }

  if (!selectedBlob) {
    throw new Error('Failed to encode compressed image.');
  }

  const dataUrl = await blobToDataUrl(selectedBlob);
  const exceedsLimit = selectedBlob.size > maxBytes || dataUrl.length >= MAX_DATA_URL_CHARS;

  return {
    dataUrl,
    originalBytes: file.size,
    compressedBytes: selectedBlob.size,
    width: selectedWidth,
    height: selectedHeight,
    mimeType: selectedBlob.type || mimeType,
    compressed: true,
    exceedsLimit,
  };
}
