import { loadSafeImageBlob } from './imageUtils';

/**
 * Removes the background from any image (File, Blob, Data URL, or Google Drive URL)
 * directly in the browser using @imgly/background-removal (ONNX/WASM).
 *
 * Returns a transparent PNG Data URL with empty transparent margins trimmed
 * so the person cutout aligns cleanly on the birthday template.
 */
export async function removeImageBackground(imageSource, onProgress) {
  if (!imageSource) {
    throw new Error('No image provided for background removal.');
  }

  let inputBlobOrUrl = imageSource;
  let tempBlobUrl = null;

  try {
    // 1. Convert remote URLs (e.g. Google Drive) to a CORS-safe local Blob
    if (typeof imageSource === 'string') {
      if (onProgress) onProgress('Preparing photo...', 5);
      const safe = await loadSafeImageBlob(imageSource);
      if (safe.isBlobUrl) tempBlobUrl = safe.url;
      const res = await fetch(safe.url);
      inputBlobOrUrl = await res.blob();
    }

    // 2. Dynamically import @imgly/background-removal so main bundle stays small
    if (onProgress) onProgress('Loading AI cutout model...', 12);
    const { removeBackground } = await import('@imgly/background-removal');

    // 3. Run segmentation in browser
    const resultBlob = await removeBackground(inputBlobOrUrl, {
      model: 'isnet_fp16',
      output: {
        format: 'image/png',
        quality: 0.92
      },
      progress: (key, current, total) => {
        if (!onProgress || !total) return;
        const pct = Math.round((current / total) * 100);
        if (key.startsWith('fetch:')) {
          onProgress(`Downloading AI model (${pct}%)...`, Math.min(60, 15 + Math.round(pct * 0.45)));
        } else if (key.startsWith('compute:')) {
          onProgress(`Cutting out background (${pct}%)...`, Math.min(92, 60 + Math.round(pct * 0.32)));
        } else {
          onProgress('Processing photo...', Math.min(95, pct));
        }
      }
    });

    if (onProgress) onProgress('Trimming & optimizing cutout...', 96);

    // 4. Trim transparent edges and compress to a crisp PNG suitable for Supabase/canvas
    const trimmedDataUrl = await trimAndResizeCutout(resultBlob, 900);

    if (onProgress) onProgress('Cutout ready!', 100);
    return trimmedDataUrl;
  } finally {
    if (tempBlobUrl) {
      URL.revokeObjectURL(tempBlobUrl);
    }
  }
}

/**
 * Crops excess transparent padding around a cutout PNG and caps max dimension
 * so it fits nicely on the template and stays lightweight.
 */
async function trimAndResizeCutout(blob, maxDimension = 900) {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = w;
    scanCanvas.height = h;
    const sCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
    sCtx.drawImage(img, 0, 0);

    const { data } = sCtx.getImageData(0, 0, w, h);

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let found = false;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const alpha = data[(y * w + x) * 4 + 3];
        if (alpha > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          found = true;
        }
      }
    }

    if (!found) {
      minX = 0;
      minY = 0;
      maxX = w - 1;
      maxY = h - 1;
    }

    // Add slight breathing margin around cutout
    const pad = 6;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    // Scale down proportionally if larger than maxDimension
    let dw = sw;
    let dh = sh;
    if (dw > maxDimension || dh > maxDimension) {
      const ratio = Math.min(maxDimension / dw, maxDimension / dh);
      dw = Math.max(1, Math.round(dw * ratio));
      dh = Math.max(1, Math.round(dh * ratio));
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = dw;
    outCanvas.height = dh;
    const oCtx = outCanvas.getContext('2d');
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = 'high';
    oCtx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

    return outCanvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Helper to create a lighter version of a PNG cutout for storing in Supabase JSONB
 * (keeps aspect ratio & transparency, caps max dimension to 520px).
 */
export async function optimizeCutoutForStorage(dataUrl, maxDimension = 520) {
  if (!dataUrl || typeof dataUrl !== 'string') return dataUrl;
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const ratio = Math.min(1, maxDimension / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * ratio));
  const dh = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, dw, dh);

  return canvas.toDataURL('image/png');
}
