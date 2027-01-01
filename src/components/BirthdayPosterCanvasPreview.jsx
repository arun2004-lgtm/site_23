import React, { useRef, useEffect, useState } from 'react';
import {
  getFilmStripPhotos,
  generateFilmStripBirthdayCanvas,
  loadSafeImage,
  TEMPLATE_BG_PATH,
  SKETCH_TEMPLATE_LAYOUT,
  getPresetById,
} from '../utils/birthdayStoryGenerator';

/**
 * Reusable live 9:16 preview for both the Film Strip Kraft Paper posters
 * (3 pre-made batch photo mixes) and the E/23 Engineering Sketch poster.
 */
export default function BirthdayPosterCanvasPreview({
  birthday,
  templateId = 'keepsake',
  cutoutUrl = '',
  nameScale = 1,
  displayName = '',
  scale = 1,
  offsetX = 0,
  offsetY = 0,
  grayscale = true,
  stickerBorder = true,
  shuffleSeed = null,
  className = ''
}) {
  const preset = getPresetById(templateId);
  const isSketch = preset.type === 'sketch';
  if (!isSketch) {
    return <FilmPreview key={shuffleSeed} {...{ birthday, templateId, cutoutUrl, displayName, nameScale, scale, offsetX,
      offsetY, grayscale, stickerBorder, shuffleSeed, className }} />;
  }

  {
    const cutoutBottomPct = (SKETCH_TEMPLATE_LAYOUT.cutoutBottomY / SKETCH_TEMPLATE_LAYOUT.height) * 100;
    const nameCenterPct = (SKETCH_TEMPLATE_LAYOUT.nameCenterY / SKETCH_TEMPLATE_LAYOUT.height) * 100;
    const nameSize =
      displayName.length >= 14 ? 'text-[17px]' :
      displayName.length >= 11 ? 'text-[20px]' :
      displayName.length >= 8 ? 'text-[23px]' :
      'text-[26px]';

    return (
      <div className={`relative w-full aspect-[9/16] overflow-hidden bg-[#faf7ef] select-none ${className}`}>
        <img
          src={TEMPLATE_BG_PATH}
          alt="E/23 Birthday Template"
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
        />

        <div
          className="absolute inset-x-0 top-0 overflow-hidden pointer-events-none"
          style={{ height: `${cutoutBottomPct}%` }}
        >
          {cutoutUrl && (
            <img
              src={cutoutUrl}
              alt={displayName}
              draggable={false}
              className="absolute left-1/2 bottom-0 max-w-none pointer-events-none"
              style={{
                maxHeight: `${(SKETCH_TEMPLATE_LAYOUT.cutoutMaxHeight / SKETCH_TEMPLATE_LAYOUT.cutoutBottomY) * 100}%`,
                maxWidth: `${(SKETCH_TEMPLATE_LAYOUT.cutoutMaxWidth / SKETCH_TEMPLATE_LAYOUT.width) * 100}%`,
                transform: `translate(calc(-50% + ${(offsetX / SKETCH_TEMPLATE_LAYOUT.width) * 100}%), ${(offsetY / SKETCH_TEMPLATE_LAYOUT.cutoutBottomY) * 100}%) scale(${scale})`,
                transformOrigin: 'bottom center'
              }}
            />
          )}
        </div>

        <div
          className="absolute inset-x-0 px-4 flex items-center justify-center pointer-events-none"
          style={{ top: `${nameCenterPct}%`, transform: 'translateY(-50%)' }}
        >
          <span
            className={`font-black uppercase tracking-[0.12em] text-center leading-none truncate ${nameSize}`}
            style={{
              transform: `scale(${nameScale})`,
              fontFamily: 'Georgia, "Times New Roman", serif',
              background: 'linear-gradient(180deg, #DF9D19 0%, #C9850B 55%, #AE6C05 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent'
            }}
          >
            {displayName || 'NAME'}
          </span>
        </div>
      </div>
    );
  }

}

function FilmPreview({ className, ...settings }) {
  const canvas = useRef(null);
  const cache = useRef(new Map());
  const [status, setStatus] = useState('');
  const serialized = JSON.stringify(settings);

  useEffect(() => {
    const images = cache.current;
    let active = true;
    const options = JSON.parse(serialized);
    const urls = getFilmStripPhotos(options.templateId, options.shuffleSeed);
    if (options.cutoutUrl) urls.unshift(options.cutoutUrl);
    let timer;
    // Paint the layout first. A slow Drive response must never block other frames.
    async function paint() {
      timer = undefined;
      try {
        const rendered = await generateFilmStripBirthdayCanvas({ birthday: options.birthday }, {
          ...options, loadImage: url => images.get(url)?.image || null
        });
        if (!active) return;
        canvas.current.getContext('2d').drawImage(rendered, 0, 0);
        setStatus('');
      } catch {
        if (active) setStatus('Unable to render poster');
      }
    }
    for (const url of new Set(urls)) {
      if (!images.has(url)) {
        for (const old of images.keys()) {
          if (!urls.includes(old)) images.delete(old);
        }
        const entry = {};
        entry.pending = loadSafeImage(url).then(image => {
          entry.image = image;
        }).catch(() => {}).finally(() => { entry.pending = null; });
        images.set(url, entry);
      }
      images.get(url).pending?.then(() => {
        if (active && timer === undefined) timer = setTimeout(paint, 100);
      });
    }
    timer = setTimeout(paint, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [serialized]);

  return (
    <div className={`relative aspect-[9/16] w-full bg-[#bc906d] ${className}`}>
      <canvas ref={canvas} width={1080} height={1920} className="block w-full"
        aria-label={`Birthday poster for ${settings.displayName}`} />
      {status && <span className="absolute inset-0 grid place-items-center text-sm text-black">{status}</span>}
    </div>
  );
}
