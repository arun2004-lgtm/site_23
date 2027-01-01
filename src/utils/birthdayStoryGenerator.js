import { getTurningAge } from './birthdayUtils';
import { loadSafeImageBlob, formatGoogleDriveImageUrl } from './imageUtils';
import { photoAlbums } from '../data/batchData';

export const TEMPLATE_BG_PATH = '/templates/birthday-e23-template.jpg';

// Exact layout metrics on the 1080x1920 E/23 Sketch Template (matched to Vishal reference)
export const SKETCH_TEMPLATE_LAYOUT = {
  width: 1080,
  height: 1920,
  centerX: 540,
  cutoutBottomY: 1645,
  cutoutMaxWidth: 860,
  cutoutMaxHeight: 830,
  nameCenterY: 1758,
  nameMaxWidth: 920
};

// Layout metrics for the 1080x1920 Kraft Paper & 35mm Film Strip posters
export const FILMSTRIP_TEMPLATE_LAYOUT = {
  width: 1080,
  height: 1920,
  centerX: 540,
  cutoutBottomY: 1540,
  cutoutMaxWidth: 920,
  cutoutMaxHeight: 1140,
  nameCenterY: 1715,
  nameMaxWidth: 940
};

// Available poster presets (3 pre-made film strip mixes + original engineering sketch)
export const POSTER_PRESETS = [
  {
    id: 'keepsake',
    label: 'E/23 Birthday Keepsake',
    shortLabel: 'Keepsake',
    type: 'filmstrip',
    description: 'Three film strips, a portrait sticker and the upcoming age',
    bgTop: '#c99e7e', bgMid: '#aa805f', bgBottom: '#73503c',
    stickerColor: '#eed0af', seed: 423
  },
  {
    id: 'filmstrip-trips',
    label: 'Film Strip: Trips Mix',
    shortLabel: 'Film Mix 1',
    type: 'filmstrip',
    description: 'Kraft paper & 35mm strips with Batch Trips & campus highlights',
    bgTop: '#c4a482',
    bgMid: '#a98460',
    bgBottom: '#6a4b34',
    accentCream: '#f3e7d3',
    stickerColor: '#efe1c9',
    textShadow: 'rgba(35, 20, 8, 0.65)',
    seed: 101
  },
  {
    id: 'filmstrip-celebrations',
    label: 'Film Strip: Vibes Mix',
    shortLabel: 'Film Mix 2',
    type: 'filmstrip',
    description: 'Warm sepia kraft with Birthdays, Kovil & Cricket Match frames',
    bgTop: '#b49274',
    bgMid: '#8e6a4f',
    bgBottom: '#513726',
    accentCream: '#f5e8d0',
    stickerColor: '#f0e2c8',
    textShadow: 'rgba(28, 16, 6, 0.72)',
    seed: 202
  },
  {
    id: 'filmstrip-shuffle',
    label: 'Film Strip: Shuffle All',
    shortLabel: 'Shuffle Mix',
    type: 'filmstrip',
    description: 'Dark vintage cardboard with randomly shuffled batch memories',
    bgTop: '#9c8570',
    bgMid: '#735c49',
    bgBottom: '#3e2e23',
    accentCream: '#f6ecdb',
    stickerColor: '#f3e6d0',
    textShadow: 'rgba(18, 12, 8, 0.8)',
    seed: 303
  },
  {
    id: 'sketch',
    label: 'E/23 Engineering Sketch',
    shortLabel: 'Sketch',
    type: 'sketch',
    description: 'Classic cream graph paper with UoP Engineering building sketch'
  }
];

export function getPresetById(id) {
  return POSTER_PRESETS.find(p => p.id === id) || POSTER_PRESETS[0];
}

/**
 * Collects all real batch photo URLs from photoAlbums, grouped cleanly for the 3 mixes.
 */
export function getAllBatchPhotoUrls() {
  const seen = new Set();
  const urls = [];

  for (const album of photoAlbums || []) {
    const candidates = [
      album.coverImage,
      ...((album.samplePhotos || []).map(p => p.url))
    ];
    for (const raw of candidates) {
      if (!raw || typeof raw !== 'string') continue;
      const formatted = formatGoogleDriveImageUrl(raw);
      if (formatted && !seen.has(formatted)) {
        seen.add(formatted);
        urls.push({ url: formatted, type: album.type || 'Random', year: album.year || '' });
      }
    }
  }
  return urls;
}

/**
 * Deterministic shuffle helper using a numeric seed so saved posters look identical everywhere
 */
function seededShuffle(list, seed = 101) {
  const arr = [...list];
  let s = Math.abs(Math.floor(seed)) || 1;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Returns the list of batch photo URLs for a given filmstrip preset & shuffle seed.
 */
export function getFilmStripPhotos(presetId = 'filmstrip-trips', shuffleSeed = null) {
  const all = getAllBatchPhotoUrls();
  if (all.length === 0) return [];

  let pool = all;
  if (presetId === 'filmstrip-trips') {
    const preferred = all.filter(item => item.type === 'Trips' || item.type === 'Random');
    const rest = all.filter(item => item.type !== 'Trips' && item.type !== 'Random');
    pool = [...preferred, ...rest];
  } else if (presetId === 'filmstrip-celebrations') {
    const preferred = all.filter(item => item.type === 'Birthdays' || item.type === 'Kovil' || item.type === 'Matches');
    const rest = all.filter(item => !(item.type === 'Birthdays' || item.type === 'Kovil' || item.type === 'Matches'));
    pool = [...preferred, ...rest];
  }

  const preset = getPresetById(presetId);
  const seed = typeof shuffleSeed === 'number' ? shuffleSeed : (preset.seed || 101);
  const shuffled = seededShuffle(pool, seed).map(x => x.url);

  const slots = 15;
  const result = [];
  for (let i = 0; i < slots; i++) {
    result.push(shuffled[i % shuffled.length]);
  }
  return result;
}

/**
 * Reads saved birthday poster settings from a member's profile (stored in social JSONB)
 */
export function getBirthdayPosterConfig(member) {
  const saved = member?.social?.birthdayPoster || {};
  return {
    templateId: saved.templateId || 'keepsake',
    cutoutUrl: saved.cutoutUrl || '',
    nameScale: saved.nameScale || 1,
    displayName: saved.displayName || '',
    scale: typeof saved.scale === 'number' ? saved.scale : 1,
    offsetX: typeof saved.offsetX === 'number' ? saved.offsetX : 0,
    offsetY: typeof saved.offsetY === 'number' ? saved.offsetY : 0,
    grayscale: typeof saved.grayscale === 'boolean' ? saved.grayscale : true,
    stickerBorder: typeof saved.stickerBorder === 'boolean' ? saved.stickerBorder : true,
    shuffleSeed: typeof saved.shuffleSeed === 'number' ? saved.shuffleSeed : null,
    hasCustomCutout: Boolean(saved.cutoutUrl)
  };
}

/**
 * Gets the clean uppercase name to display on the birthday poster (e.g., "VISHAL")
 */
export function getDefaultPosterDisplayName(member) {
  if (!member) return 'BATCHMATE';
  const saved = member.social?.birthdayPoster?.displayName;
  if (saved && saved.trim()) return saved.trim().toUpperCase();

  if (member.nickname && member.nickname.trim() && member.nickname.trim().length <= 16) {
    return member.nickname.trim().toUpperCase();
  }

  const rawName = (member.name || 'E/23').trim();
  const parts = rawName.split(/\s+/).filter(p => p.replace(/[^a-zA-Z]/g, '').length > 1);
  if (parts.length > 0) {
    return parts[0].replace(/[^a-zA-Z0-9\s'-]/g, '').toUpperCase();
  }
  return rawName.toUpperCase();
}

/**
 * Draws the NEW Kraft Paper & 35mm Film Strip Birthday Poster (1080x1920)
 * - Textured vintage kraft paper background
 * - Two sweeping diagonal black 35mm film strips with real shuffled batch photos
 * - Top "Happy Birthday" script header (no "We will Miss you" bubble!)
 * - Center hero cutout with crisp warm-cream sticker border (B&W classic or Full Color)
 * - Bottom bold matching name (NO paragraph!)
 * - Small subtle Tamil signature: "UOP நண்பர்கள் • E23"
 */
export async function generateFilmStripBirthdayCanvas(celebrant, options = {}) {
  const { width, height, centerX, cutoutBottomY, cutoutMaxWidth, cutoutMaxHeight } = FILMSTRIP_TEMPLATE_LAYOUT;

  const saved = getBirthdayPosterConfig(celebrant);
  const presetId = options.templateId || saved.templateId || 'filmstrip-trips';
  const preset = getPresetById(presetId);
  const shuffleSeed = options.shuffleSeed !== undefined ? options.shuffleSeed : saved.shuffleSeed;
  const grayscale = options.grayscale !== undefined ? options.grayscale : saved.grayscale;
  const stickerBorder = options.stickerBorder !== undefined ? options.stickerBorder : saved.stickerBorder;
  const photoSource = options.cutoutUrl !== undefined ? options.cutoutUrl : (saved.cutoutUrl || celebrant?.photo);
  const scale = typeof options.scale === 'number' ? options.scale : saved.scale;
  const offsetX = typeof options.offsetX === 'number' ? options.offsetX : saved.offsetX;
  const offsetY = typeof options.offsetY === 'number' ? options.offsetY : saved.offsetY;
  const displayName = (options.displayName !== undefined ? options.displayName : getDefaultPosterDisplayName(celebrant)).trim().toUpperCase();

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.drawImage(kraftStock(), 0, 0);

  // Keep image requests scoped to the mounted editor during drag and scale changes.
  const loadImage = options.loadImage || loadSafeImage;
  const stripPhotoUrls = getFilmStripPhotos(presetId, shuffleSeed);
  const loadedStripImages = await Promise.all(
    stripPhotoUrls.map(async (url) => {
      try {
        return await loadImage(url);
      } catch {
        return null;
      }
    })
  );

  if (loadedStripImages.some(Boolean)) {
    const available = loadedStripImages.filter(Boolean);
    loadedStripImages.forEach((img, i) => {
      if (!img) loadedStripImages[i] = available[i % available.length];
    });
  }
  // Overscan both ends of each reel, including the staggered middle row.
  for (let row = 0; row < 3; row++) {
    drawFilmStripBand(ctx, {
      cx: row === 1 ? 465 : 565, cy: 494 + row * 437,
      angleDeg: -9, stripWidth: 1350, stripHeight: 405,
      photos: loadedStripImages.slice(row * 5, row * 5 + 5),
      labels: ['4', '4A', '5', '5A', '6']
    });
  }
  drawKeepsakeHeader(ctx, getTurningAge(celebrant?.birthday));

  // 4. Center Hero Cutout with Optional Vintage Cream Sticker Outline
  if (photoSource) {
    try {
      const personImg = await loadImage(photoSource);
      const imgW = personImg?.naturalWidth || personImg?.width || 0;
      const imgH = personImg?.naturalHeight || personImg?.height || 0;

      if (imgW > 0 && imgH > 0) {
        const fitScale = Math.min(cutoutMaxWidth / imgW, cutoutMaxHeight / imgH);
        const drawW = Math.round(imgW * fitScale * scale);
        const drawH = Math.round(imgH * fitScale * scale);

        const drawX = Math.round(centerX - drawW / 2 + offsetX);
        const drawY = Math.round(cutoutBottomY - drawH + offsetY);

        // Prepare filtered cutout (B&W classic or full color)
        const preparedCutout = renderCutoutWithSticker(personImg, drawW, drawH, {
          grayscale,
          stickerBorder,
          stickerColor: preset.stickerColor,
          thickness: 14
        });

        ctx.save();
        // Clip cleanly above the name zone
        ctx.beginPath();
        ctx.rect(0, 0, width, cutoutBottomY + 12);
        ctx.clip();

        ctx.drawImage(preparedCutout.canvas, drawX - preparedCutout.pad, drawY - preparedCutout.pad);
        ctx.restore();
      }
    } catch (err) {
      console.warn('Could not load cutout image for filmstrip poster:', err);
    }
  }

  drawKeepsakeName(ctx, displayName, options.nameScale ?? saved.nameScale);
  return canvas;
}

/**
 * Draws the classic E/23 Engineering Sketch birthday template (1080x1920)
 * matching the Vishal example.
 */
export async function generateE23SketchStoryCanvas(celebrant, options = {}) {
  const { width, height, centerX, cutoutBottomY, cutoutMaxWidth, cutoutMaxHeight, nameCenterY, nameMaxWidth } = SKETCH_TEMPLATE_LAYOUT;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#faf7ef';
  ctx.fillRect(0, 0, width, height);

  try {
    const bgImg = await loadSafeImage(TEMPLATE_BG_PATH);
    drawImageCover(ctx, bgImg, 0, 0, width, height);
  } catch (err) {
    console.warn('Could not load E/23 sketch template image:', err);
  }

  const saved = getBirthdayPosterConfig(celebrant);
  const photoSource = options.cutoutUrl !== undefined ? options.cutoutUrl : (saved.cutoutUrl || celebrant?.photo);
  const scale = typeof options.scale === 'number' ? options.scale : saved.scale;
  const offsetX = typeof options.offsetX === 'number' ? options.offsetX : saved.offsetX;
  const offsetY = typeof options.offsetY === 'number' ? options.offsetY : saved.offsetY;
  const displayName = (options.displayName !== undefined ? options.displayName : getDefaultPosterDisplayName(celebrant)).trim().toUpperCase();

  if (photoSource) {
    try {
      const personImg = await loadSafeImage(photoSource);
      const imgW = personImg.naturalWidth || personImg.width;
      const imgH = personImg.naturalHeight || personImg.height;

      if (imgW > 0 && imgH > 0) {
        const fitScale = Math.min(cutoutMaxWidth / imgW, cutoutMaxHeight / imgH);
        const drawW = imgW * fitScale * scale;
        const drawH = imgH * fitScale * scale;

        const drawX = centerX - drawW / 2 + offsetX;
        const drawY = cutoutBottomY - drawH + offsetY;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, cutoutBottomY);
        ctx.clip();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(personImg, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
    } catch (err) {
      console.warn('Could not load person image for sketch birthday template:', err);
    }
  }

  if (displayName) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let fontSize = 114;
    if (displayName.length >= 9) fontSize = 96;
    if (displayName.length >= 12) fontSize = 78;
    if (displayName.length >= 15) fontSize = 64;

    const fontFamily = 'Georgia, "Times New Roman", "Liberation Serif", serif';
    ctx.font = `900 ${fontSize}px ${fontFamily}`;

    while (ctx.measureText(displayName).width > nameMaxWidth && fontSize > 44) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px ${fontFamily}`;
    }

    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = displayName.length <= 8 ? '12px' : '6px';
    }

    fontSize *= options.nameScale ?? saved.nameScale;
    ctx.font = `900 ${fontSize}px ${fontFamily}`;
    const nameGrad = ctx.createLinearGradient(0, nameCenterY - fontSize / 2, 0, nameCenterY + fontSize / 2);
    nameGrad.addColorStop(0, '#DF9D19');
    nameGrad.addColorStop(0.55, '#C9850B');
    nameGrad.addColorStop(1, '#AE6C05');

    ctx.fillStyle = nameGrad;
    ctx.fillText(displayName, centerX, nameCenterY, nameMaxWidth);
    ctx.restore();
  }

  return canvas;
}

/**
 * Generates the high-resolution 1080x1920 WhatsApp Status / Instagram Story image
 * according to the member's saved poster preset (defaults to Film Strip Trips Mix).
 */
export async function generateBirthdayStoryCanvas(celebrant, options = {}) {
  const saved = getBirthdayPosterConfig(celebrant);
  const templateId = options.templateId || saved.templateId || 'filmstrip-trips';

  if (options.theme === 'midnight') {
    return generateMidnightStoryCanvas(celebrant);
  }
  if (templateId === 'sketch') {
    return generateE23SketchStoryCanvas(celebrant, options);
  }
  return generateFilmStripBirthdayCanvas(celebrant, { ...options, templateId });
}

/**
 * Draws a crisp thick cream sticker outline around a transparent PNG cutout
 * and optionally applies classy warm monochrome (B&W) tone.
 */
function drawKeepsakeHeader(ctx, age) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#21160f';
  ctx.save();
  ctx.translate(540, 57);
  ctx.font = '900 43px "Nirmala UI", "Noto Sans Tamil", sans-serif';
  ctx.fillText('E23 நண்பர்கள்', 0, 0, 315);
  ctx.font = '900 29px Georgia, serif';
  ctx.fillText('UOP', 0, 42);
  ctx.restore();
  ctx.translate(36, 210);
  ctx.rotate(-0.145);
  ctx.textAlign = 'left';
  ctx.shadowColor = '#492a1c';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#f6dec3';
  ctx.font = '900 108px Georgia, serif';
  ctx.fillText('Happy', 0, 53);
  ctx.font = 'italic bold 115px "Brush Script MT", "Segoe Script", cursive';
  ctx.fillText('Birthday', 8, 151, 505);
  ctx.restore();

  if (!age || age < 1) return;
  ctx.save();
  ctx.translate(1042, 180);
  ctx.rotate(-0.145);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe1be';
  ctx.shadowColor = '#412013';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 4;
  ctx.font = '900 64px "Arial Black", sans-serif';
  ctx.fillText(`Turning ${age}`, 0, 0, 423);
  ctx.restore();
}

function drawKeepsakeName(ctx, name, nameScale) {
  ctx.save();
  const fade = ctx.createLinearGradient(0, 1130, 0, 1880);
  fade.addColorStop(0, 'rgba(9,6,5,0)');
  fade.addColorStop(0.55, 'rgba(9,6,5,0.94)');
  fade.addColorStop(1, '#050403');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 1130, 1080, 790);
  ctx.fillStyle = '#f9dfc5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${148 * nameScale}px Georgia, "Nirmala UI", serif`;
  ctx.fillText(name, 540, FILMSTRIP_TEMPLATE_LAYOUT.nameCenterY, FILMSTRIP_TEMPLATE_LAYOUT.nameMaxWidth);
  ctx.restore();
}

function renderCutoutWithSticker(img, drawW, drawH, { grayscale = true, stickerBorder = true, stickerColor = '#efe1c9', thickness = 14 }) {
  const pad = stickerBorder ? thickness + 4 : 4;
  const cw = drawW + pad * 2;
  const ch = drawH + pad * 2;

  // Step A: Draw source cutout with optional B&W contrast boost
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = cw;
  srcCanvas.height = ch;
  const sCtx = srcCanvas.getContext('2d');
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  if (grayscale) {
    sCtx.filter = 'grayscale(100%) contrast(1.08) brightness(1.03)';
  }
  sCtx.drawImage(img, pad, pad, drawW, drawH);
  sCtx.filter = 'none';

  if (!stickerBorder) {
    return { canvas: srcCanvas, pad };
  }

  // Step B: Create solid cream silhouette
  const silCanvas = document.createElement('canvas');
  silCanvas.width = cw;
  silCanvas.height = ch;
  const silCtx = silCanvas.getContext('2d');
  silCtx.drawImage(img, pad, pad, drawW, drawH);
  silCtx.globalCompositeOperation = 'source-in';
  silCtx.fillStyle = stickerColor;
  silCtx.fillRect(0, 0, cw, ch);

  // Step C: Stamp silhouette radially for a smooth thick sticker outline
  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  const oCtx = outCanvas.getContext('2d');

  oCtx.save();
  oCtx.shadowColor = 'rgba(20, 12, 6, 0.35)';
  oCtx.shadowBlur = 10;
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    oCtx.drawImage(
      silCanvas,
      Math.cos(angle) * thickness,
      Math.sin(angle) * thickness
    );
  }
  oCtx.restore();

  // Step D: Draw actual cutout cleanly on top
  oCtx.drawImage(srcCanvas, 0, 0);

  return { canvas: outCanvas, pad };
}

/**
 * Draws subtle vintage kraft cardboard grain & fibers
 */
// Cache the paper independently of photo shuffles and portrait movement.
let stock;
function kraftStock() {
  if (stock) return stock;
  stock = document.createElement('canvas');
  stock.width = 1080;
  stock.height = 1920;
  const ctx = stock.getContext('2d');
  let seed = 423;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  ctx.fillStyle = '#c49a7c';
  ctx.fillRect(0, 0, stock.width, stock.height);
  // Layer broad variations in pulp density with fine, irregular grain.
  for (const size of [38, 9, 3, 1]) {
    const tile = document.createElement('canvas');
    tile.width = Math.ceil(stock.width / size);
    tile.height = Math.ceil(stock.height / size);
    const layer = tile.getContext('2d');
    const pixels = layer.createImageData(tile.width, tile.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const tone = 128 + (random() + random() - 1) * 126;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = tone;
      pixels.data[i + 3] = 255;
    }
    layer.putImageData(pixels, 0, 0);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = size === 1 ? 0.24 : size === 3 ? 0.19 : 0.09;
    ctx.drawImage(tile, 0, 0, stock.width, stock.height);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  drawKraftPaperTexture(ctx, stock.width, stock.height);
  return stock;
}

function drawKraftPaperTexture(ctx, width, height, seed = 101) {
  let s = Math.abs(Math.floor(seed)) || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  ctx.save();
  // Dark & light paper specks
  for (let i = 0; i < 13000; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = rand() * 1.9 + 0.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 42, 22, 0.28)' : 'rgba(255, 244, 225, 0.24)';
    ctx.fillRect(x, y, r, r);
  }
  // Subtle organic fibers
  ctx.lineWidth = 1;
  for (let i = 0; i < 240; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = rand() * 26 + 8;
    const ang = rand() * Math.PI;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(60, 38, 18, 0.07)' : 'rgba(255, 240, 218, 0.06)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws one diagonal vintage 35mm black film strip filled with real batch photos
 */
function drawFilmStripBand(ctx, { cx, cy, angleDeg, stripWidth, stripHeight, photos, labels }) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  // Drop shadow under strip
  ctx.save();
  ctx.shadowColor = 'rgba(18, 10, 4, 0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#060505';
  ctx.fillRect(-stripWidth / 2, -stripHeight / 2, stripWidth, stripHeight);
  ctx.restore();

  // Slightly warm glossy strip edge
  ctx.strokeStyle = 'rgba(240, 222, 195, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-stripWidth / 2, -stripHeight / 2, stripWidth, stripHeight);

  // Top & Bottom Sprocket Holes
  const holeW = 24;
  const holeH = 24;
  const holeGap = 52;
  const holeYTop = -stripHeight / 2 + 16;
  const holeYBottom = stripHeight / 2 - 16 - holeH;

  ctx.fillStyle = '#b49272';
  for (let x = -stripWidth / 2 + 20; x < stripWidth / 2 - 20; x += holeGap) {
    drawRoundedRect(ctx, x, holeYTop, holeW, holeH, 5);
    ctx.fill();
    drawRoundedRect(ctx, x, holeYBottom, holeW, holeH, 5);
    ctx.fill();
  }

  // Photo frames inside strip
  const frameCount = Math.max(1, photos.length);
  const gap = 17;
  const frameW = (stripWidth - gap * (frameCount + 1)) / frameCount;
  const frameH = stripHeight - 110;
  const frameY = -frameH / 2;

  ctx.font = '700 18px "Courier New", monospace';
  ctx.textAlign = 'center';

  for (let i = 0; i < frameCount; i++) {
    const fx = -stripWidth / 2 + gap + i * (frameW + gap);

    // Subtle film frame numbers along top & bottom edges
    ctx.fillStyle = 'rgba(235, 210, 170, 0.72)';
    const lbl = labels[i % labels.length] || String(i + 1);
    ctx.fillText(lbl, fx + frameW / 2, -stripHeight / 2 + 54);
    ctx.fillText(`▸ ${lbl}`, fx + frameW / 2, stripHeight / 2 - 44);

    // Photo slot
    ctx.save();
    drawRoundedRect(ctx, fx, frameY, frameW, frameH, 8);
    ctx.clip();

    const img = photos[i];
    if (img) {
      drawImageCover(ctx, img, fx, frameY, frameW, frameH);
      // Warm nostalgic film tint overlay
      ctx.fillStyle = 'rgba(42, 26, 12, 0.14)';
      ctx.fillRect(fx, frameY, frameW, frameH);
    } else {
      ctx.fillStyle = '#2b241e';
      ctx.fillRect(fx, frameY, frameW, frameH);
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Legacy Midnight & Gold gradient template
 */
async function generateMidnightStoryCanvas(celebrant) {
  const width = 1080;
  const height = 1920;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#060a16');
  bgGrad.addColorStop(0.35, '#0d1527');
  bgGrad.addColorStop(0.7, '#080d1a');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const turningAge = getTurningAge(celebrant.birthday);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 88px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('HAPPY BIRTHDAY', 540, 335);
  ctx.font = '900 62px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(celebrant.name, 540, 1160);
  if (turningAge) {
    ctx.font = '700 28px sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.fillText(`Turning ${turningAge} Today!`, 540, 1220);
  }
  ctx.restore();

  return canvas;
}

/**
 * Downloads the high-resolution 1080x1920 Story Image
 */
export async function downloadBirthdayStoryImage(celebrant, options = {}) {
  const canvas = await generateBirthdayStoryCanvas(celebrant, options);
  const dataUrl = canvas.toDataURL('image/png');

  const safeName = (celebrant?.name || 'Batchmate').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `E23_Birthday_Story_${safeName}.png`;

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}

/**
 * Shares or prepares the story image for WhatsApp Status
 */
export async function shareStoryToWhatsAppStatus(celebrant, onProgress, options = {}) {
  if (onProgress) onProgress('Generating HD 1080x1920 story graphic...');

  const canvas = await generateBirthdayStoryCanvas(celebrant, options);

  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve({ success: false, error: 'Could not generate story image' });
        return;
      }

      const safeName = (celebrant?.name || 'Batchmate').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `E23_Birthday_Story_${safeName}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      const caption = `🎂 Happy Birthday ${celebrant.name}! 🎉 Wishing you an incredible year ahead from the Class of E/23, University of Peradeniya! 🥳✨`;

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          if (onProgress) onProgress('Opening WhatsApp Status share sheet...');
          await navigator.share({
            files: [file],
            title: `Happy Birthday ${celebrant.name}!`,
            text: caption
          });
          resolve({ success: true, method: 'native-share' });
          return;
        } catch (shareErr) {
          if (shareErr.name === 'AbortError') {
            resolve({ success: true, method: 'aborted' });
            return;
          }
          console.warn('Native file share failed, falling back to download & link:', shareErr);
        }
      }

      if (onProgress) onProgress('Downloading high-res story template...');
      const downloadLink = document.createElement('a');
      downloadLink.download = filename;
      downloadLink.href = URL.createObjectURL(blob);
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      try {
        await navigator.clipboard.writeText(caption);
      } catch (clipErr) {
        console.warn('Clipboard write failed', clipErr);
      }

      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(caption)}`;
      window.open(waUrl, '_blank');

      resolve({
        success: true,
        method: 'download-and-open',
        message: 'Story image downloaded! In WhatsApp, choose "My Status" and attach the downloaded image 📸'
      });
    }, 'image/png');
  });
}

// =========================================================================
// CANVAS DRAWING HELPERS
// =========================================================================

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function loadSafeImage(src) {
  if (!src) throw new Error('No image source');

  let targetUrl = src;
  let tempBlobUrl = null;

  const isLocalAsset = typeof src === 'string' && src.startsWith('/');
  if (!isLocalAsset && typeof src === 'string') {
    try {
      const safe = await loadSafeImageBlob(src);
      targetUrl = safe.url;
      if (safe.isBlobUrl) tempBlobUrl = safe.url;
    } catch {
      targetUrl = src;
    }
  }

  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      if (!isLocalAsset && !targetUrl.startsWith('data:') && !targetUrl.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = targetUrl;
    });
  } finally {
    if (tempBlobUrl) {
      URL.revokeObjectURL(tempBlobUrl);
    }
  }
}

function drawImageCover(ctx, img, x, y, width, height) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const imgRatio = iw / ih;
  const boxRatio = width / height;
  let sw, sh, sx, sy;

  if (imgRatio > boxRatio) {
    sh = ih;
    sw = sh * boxRatio;
    sx = (iw - sw) / 2;
    sy = 0;
  } else {
    sw = iw;
    sh = sw / boxRatio;
    sx = 0;
    sy = (ih - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, width, height);
}
