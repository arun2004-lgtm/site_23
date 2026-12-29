import { getTurningAge } from './birthdayUtils';
import { loadSafeImageBlob } from './imageUtils';

export const TEMPLATE_BG_PATH = '/templates/birthday-e23-template.jpg';

// Exact layout metrics on the 1080x1920 E/23 Sketch Template (matched to Vishal reference)
export const SKETCH_TEMPLATE_LAYOUT = {
  width: 1080,
  height: 1920,
  centerX: 540,
  cutoutBottomY: 1645,   // Clean bottom edge right above the gold name
  cutoutMaxWidth: 860,
  cutoutMaxHeight: 830,  // Head sits around y ≈ 815 (just below "BIRTHDAY")
  nameCenterY: 1758,     // Gold serif uppercase name baseline center
  nameMaxWidth: 920
};

/**
 * Reads saved birthday poster settings from a member's profile (stored in social JSONB)
 */
export function getBirthdayPosterConfig(member) {
  const saved = member?.social?.birthdayPoster || {};
  return {
    cutoutUrl: saved.cutoutUrl || '',
    displayName: saved.displayName || '',
    scale: typeof saved.scale === 'number' ? saved.scale : 1,
    offsetX: typeof saved.offsetX === 'number' ? saved.offsetX : 0,
    offsetY: typeof saved.offsetY === 'number' ? saved.offsetY : 0,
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

  // Prefer single-word nickname if clean and short
  if (member.nickname && member.nickname.trim() && member.nickname.trim().length <= 16) {
    return member.nickname.trim().toUpperCase();
  }

  // Otherwise take the longest/main part or first name (skip single-letter initials like "G.")
  const rawName = (member.name || 'E/23').trim();
  const parts = rawName.split(/\s+/).filter(p => p.replace(/[^a-zA-Z]/g, '').length > 1);
  if (parts.length > 0) {
    return parts[0].replace(/[^a-zA-Z0-9\s'-]/g, '').toUpperCase();
  }
  return rawName.toUpperCase();
}

/**
 * Draws the official E/23 Engineering Sketch birthday template (1080x1920)
 * matching the Vishal example: clean cream graph paper + UoP Engineering building,
 * background-removed person cutout, and bold gold serif uppercase name.
 */
export async function generateE23SketchStoryCanvas(celebrant, options = {}) {
  const { width, height, centerX, cutoutBottomY, cutoutMaxWidth, cutoutMaxHeight, nameCenterY, nameMaxWidth } = SKETCH_TEMPLATE_LAYOUT;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // 1. Cream fallback background while template loads
  ctx.fillStyle = '#faf7ef';
  ctx.fillRect(0, 0, width, height);

  // 2. Draw clean blank E/23 template background
  try {
    const bgImg = await loadSafeImage(TEMPLATE_BG_PATH);
    drawImageCover(ctx, bgImg, 0, 0, width, height);
  } catch (err) {
    console.warn('Could not load E/23 sketch template image:', err);
  }

  // 3. Resolve poster placement settings
  const saved = getBirthdayPosterConfig(celebrant);
  const photoSource = options.cutoutUrl !== undefined ? options.cutoutUrl : (saved.cutoutUrl || celebrant?.photo);
  const scale = typeof options.scale === 'number' ? options.scale : saved.scale;
  const offsetX = typeof options.offsetX === 'number' ? options.offsetX : saved.offsetX;
  const offsetY = typeof options.offsetY === 'number' ? options.offsetY : saved.offsetY;
  const displayName = (options.displayName !== undefined ? options.displayName : getDefaultPosterDisplayName(celebrant)).trim().toUpperCase();

  // 4. Draw person cutout clipped cleanly above the name area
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
        // Clip strictly at cutoutBottomY so person's waist ends cleanly above the gold name (just like Vishal!)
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

  // 5. Draw bold gold/amber serif uppercase name centered below cutout (matching "VISHAL")
  if (displayName) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Pick font size dynamically so any name length fits cleanly
    let fontSize = 114;
    if (displayName.length >= 9) fontSize = 96;
    if (displayName.length >= 12) fontSize = 78;
    if (displayName.length >= 15) fontSize = 64;

    const fontFamily = 'Georgia, "Times New Roman", "Liberation Serif", serif';
    ctx.font = `900 ${fontSize}px ${fontFamily}`;

    // Shrink further if measured width exceeds safe margins
    while (ctx.measureText(displayName).width > nameMaxWidth && fontSize > 44) {
      fontSize -= 4;
      ctx.font = `900 ${fontSize}px ${fontFamily}`;
    }

    // Subtle letter spacing for clean serif look
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = displayName.length <= 8 ? '12px' : '6px';
    }

    // Rich metallic amber-gold gradient matching the reference template
    const nameGrad = ctx.createLinearGradient(0, nameCenterY - fontSize / 2, 0, nameCenterY + fontSize / 2);
    nameGrad.addColorStop(0, '#DF9D19');
    nameGrad.addColorStop(0.55, '#C9850B');
    nameGrad.addColorStop(1, '#AE6C05');

    ctx.fillStyle = nameGrad;
    ctx.fillText(displayName, centerX, nameCenterY);
    ctx.restore();
  }

  return canvas;
}

/**
 * Generates a high-resolution 1080x1920 WhatsApp Status / Instagram Story image.
 * Defaults to the official E/23 Engineering Sketch template (Vishal style).
 * Pass options.theme = 'midnight' for the legacy dark luxury card style.
 */
export async function generateBirthdayStoryCanvas(celebrant, options = {}) {
  if (options.theme === 'midnight') {
    return generateMidnightStoryCanvas(celebrant);
  }
  return generateE23SketchStoryCanvas(celebrant, options);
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

  // --- 1. LUXURY MIDNIGHT & GOLD GRADIENT BACKGROUND ---
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#060a16');
  bgGrad.addColorStop(0.35, '#0d1527');
  bgGrad.addColorStop(0.7, '#080d1a');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // --- 2. AMBIENT GLOW EFFECTS ---
  const glow1 = ctx.createRadialGradient(250, 350, 0, 250, 350, 500);
  glow1.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
  glow1.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(850, 1400, 0, 850, 1400, 600);
  glow2.addColorStop(0, 'rgba(244, 63, 94, 0.20)');
  glow2.addColorStop(1, 'rgba(244, 63, 94, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  const glow3 = ctx.createRadialGradient(540, 820, 0, 540, 820, 450);
  glow3.addColorStop(0, 'rgba(168, 85, 247, 0.16)');
  glow3.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glow3;
  ctx.fillRect(0, 0, width, height);

  // --- 3. ELEGANT GEOMETRIC BORDER FRAME ---
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 40);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 60, 60, width - 120, height - 120, 32);
  ctx.stroke();

  drawCornerAccents(ctx, 48, 48, width - 96, height - 96);
  ctx.restore();

  drawFestiveSparkles(ctx);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 240, 115, 600, 64, 32);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('FACULTY OF ENGINEERING • PERADENIYA', 540, 156);

  ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
  ctx.fillText('OFFICIAL CLASS OF E/23 CELEBRATION', 540, 225);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  const bdayGrad = ctx.createLinearGradient(200, 0, 880, 0);
  bdayGrad.addColorStop(0, '#fde68a');
  bdayGrad.addColorStop(0.5, '#f59e0b');
  bdayGrad.addColorStop(1, '#fb7185');
  ctx.font = '900 88px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = bdayGrad;
  ctx.shadowColor = 'rgba(245, 158, 11, 0.6)';
  ctx.shadowBlur = 30;
  ctx.fillText('HAPPY BIRTHDAY', 540, 335);

  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowBlur = 0;
  ctx.fillText("✨ TODAY'S OFFICIAL SPOTLIGHT ✨", 540, 390);
  ctx.restore();

  const photoSize = 600;
  const photoX = (width - photoSize) / 2;
  const photoY = 460;
  const photoRadius = 40;

  ctx.save();
  ctx.shadowColor = 'rgba(245, 158, 11, 0.5)';
  ctx.shadowBlur = 40;
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, photoRadius);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, photoRadius);
  ctx.clip();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(photoX, photoY, photoSize, photoSize);

  try {
    const img = await loadSafeImage(celebrant.photo);
    drawImageCover(ctx, img, photoX, photoY, photoSize, photoSize);
  } catch {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(photoX, photoY, photoSize, photoSize);
    ctx.font = 'bold 160px sans-serif';
    ctx.fillStyle = '#f59e0b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((celebrant.name || 'E23').slice(0, 2).toUpperCase(), photoX + photoSize / 2, photoY + photoSize / 2);
  }

  const photoFade = ctx.createLinearGradient(0, photoY + photoSize - 160, 0, photoY + photoSize);
  photoFade.addColorStop(0, 'rgba(2, 6, 23, 0)');
  photoFade.addColorStop(1, 'rgba(2, 6, 23, 0.85)');
  ctx.fillStyle = photoFade;
  ctx.fillRect(photoX, photoY + photoSize - 160, photoSize, 160);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#f59e0b';
  drawRoundedRect(ctx, 360, photoY + photoSize - 28, 360, 56, 28);
  ctx.fill();
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#020617';
  ctx.textAlign = 'center';
  ctx.fillText('🎂 BATCH CELEBRANT 🎂', 540, photoY + photoSize + 8);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 62px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 20;
  ctx.fillText(celebrant.name, 540, 1160);

  const turningAge = getTurningAge(celebrant.birthday);
  const metaText = [
    celebrant.regNo,
    celebrant.nickname ? `"${celebrant.nickname}"` : null,
    turningAge ? `Turning ${turningAge} Today!` : null
  ].filter(Boolean).join('  •  ');

  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#f59e0b';
  ctx.shadowBlur = 0;
  ctx.fillText(metaText, 540, 1220);

  ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(celebrant.department || 'Faculty of Engineering, University of Peradeniya', 540, 1265);
  ctx.restore();

  ctx.save();
  const cardX = 120;
  const cardY = 1320;
  const cardW = width - 240;
  const cardH = 340;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 420, cardY - 22, 240, 44, 22);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#fbbf24';
  ctx.textAlign = 'center';
  ctx.fillText('CAMPUS BLESSING', 540, cardY + 7);

  const defaultWish = `Wishing you boundless joy, academic greatness, and unforgettable engineering memories on your special day! Here's to achieving all your grandest aspirations.`;
  const message = celebrant.quote ? `"${celebrant.quote}"` : `"${defaultWish}"`;

  ctx.font = 'italic 500 27px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  wrapText(ctx, message, 540, cardY + 80, cardW - 80, 42);

  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText('— With love from the E/23 Family 🎓❤️', 540, cardY + cardH - 35);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
  ctx.fillText('PERADENIYA ENGINEERING • BATCH E/23 CELEBRATIONS', 540, 1845);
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

function drawCornerAccents(ctx, x, y, width, height) {
  const size = 30;
  ctx.save();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + size, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width - size, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + size);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x, y + height - size);
  ctx.lineTo(x, y + height);
  ctx.lineTo(x + size, y + height);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + width - size, y + height);
  ctx.lineTo(x + width, y + height);
  ctx.lineTo(x + width, y + height - size);
  ctx.stroke();
  ctx.restore();
}

function drawFestiveSparkles(ctx) {
  const sparkles = [
    { x: 180, y: 220, r: 8, color: '#fef08a' },
    { x: 920, y: 280, r: 12, color: '#f59e0b' },
    { x: 140, y: 720, r: 10, color: '#fb7185' },
    { x: 960, y: 840, r: 9, color: '#fef08a' },
    { x: 170, y: 1240, r: 14, color: '#f59e0b' },
    { x: 910, y: 1290, r: 11, color: '#fb7185' },
    { x: 220, y: 1720, r: 8, color: '#fef08a' },
    { x: 880, y: 1760, r: 10, color: '#f59e0b' }
  ];

  sparkles.forEach(s => {
    ctx.save();
    ctx.fillStyle = s.color;
    ctx.shadowColor = s.color;
    ctx.shadowBlur = 15;
    drawStar(ctx, s.x, s.y, 4, s.r, s.r / 3);
    ctx.fill();
    ctx.restore();
  });
}

function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rot = Math.PI / 2 * 3;
  let x = cx;
  let y = cy;
  const step = Math.PI / spikes;

  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    x = cx + Math.cos(rot) * outerRadius;
    y = cy + Math.sin(rot) * outerRadius;
    ctx.lineTo(x, y);
    rot += step;

    x = cx + Math.cos(rot) * innerRadius;
    y = cy + Math.sin(rot) * innerRadius;
    ctx.lineTo(x, y);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
  ctx.closePath();
}

/**
 * Loads same-origin assets or remote Google Drive images safely without tainting the canvas.
 */
async function loadSafeImage(src) {
  if (!src) throw new Error('No image source');

  let targetUrl = src;
  let tempBlobUrl = null;

  // Same-origin local public asset (like /templates/birthday-e23-template.jpg)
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
  const imgRatio = (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
  const boxRatio = width / height;
  let sw, sh, sx, sy;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;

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

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
}
