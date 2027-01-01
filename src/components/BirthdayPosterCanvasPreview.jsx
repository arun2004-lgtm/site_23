import React, { useMemo } from 'react';
import {
  TEMPLATE_BG_PATH,
  SKETCH_TEMPLATE_LAYOUT,
  FILMSTRIP_TEMPLATE_LAYOUT,
  getPresetById,
  getFilmStripPhotos
} from '../utils/birthdayStoryGenerator';

/**
 * Reusable live 9:16 preview for both the Film Strip Kraft Paper posters
 * (3 pre-made batch photo mixes) and the E/23 Engineering Sketch poster.
 */
export default function BirthdayPosterCanvasPreview({
  templateId = 'filmstrip-trips',
  cutoutUrl = '',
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

  const filmPhotos = useMemo(() => {
    if (isSketch) return [];
    return getFilmStripPhotos(templateId, shuffleSeed);
  }, [isSketch, templateId, shuffleSeed]);

  if (isSketch) {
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

  // --- KRAFT PAPER & 35mm FILM STRIP PREVIEW ---
  const cutoutBottomPct = (FILMSTRIP_TEMPLATE_LAYOUT.cutoutBottomY / FILMSTRIP_TEMPLATE_LAYOUT.height) * 100;
  const nameCenterPct = (FILMSTRIP_TEMPLATE_LAYOUT.nameCenterY / FILMSTRIP_TEMPLATE_LAYOUT.height) * 100;
  const nameSize =
    displayName.length >= 14 ? 'text-[17px]' :
    displayName.length >= 11 ? 'text-[21px]' :
    displayName.length >= 8 ? 'text-[25px]' :
    'text-[30px]';

  // Crisp CSS drop-shadow approximation of the thick cream sticker outline
  const stickerDropShadow = stickerBorder
    ? `drop-shadow(2px 0 0 ${preset.stickerColor}) drop-shadow(-2px 0 0 ${preset.stickerColor}) drop-shadow(0 2px 0 ${preset.stickerColor}) drop-shadow(0 -2px 0 ${preset.stickerColor}) drop-shadow(1.5px 1.5px 0 ${preset.stickerColor}) drop-shadow(-1.5px -1.5px 0 ${preset.stickerColor}) drop-shadow(1.5px -1.5px 0 ${preset.stickerColor}) drop-shadow(-1.5px 1.5px 0 ${preset.stickerColor})`
    : 'none';

  const photoFilter = [
    grayscale ? 'grayscale(100%) contrast(1.08) brightness(1.03)' : '',
    stickerDropShadow !== 'none' ? stickerDropShadow : ''
  ].filter(Boolean).join(' ') || 'none';

  return (
    <div
      className={`relative w-full aspect-[9/16] overflow-hidden select-none ${className}`}
      style={{
        background: `linear-gradient(165deg, ${preset.bgTop} 0%, ${preset.bgMid} 55%, ${preset.bgBottom} 100%)`
      }}
    >
      {/* Subtle paper grain overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-25 mix-blend-multiply"
        style={{
          backgroundImage:
            'radial-gradient(rgba(60,36,16,0.35) 0.7px, transparent 0.7px), radial-gradient(rgba(255,245,225,0.25) 0.6px, transparent 0.6px)',
          backgroundSize: '14px 14px, 19px 19px',
          backgroundPosition: '0 0, 7px 9px'
        }}
      />

      {/* Diagonal 35mm Film Strip #1 (Upper) */}
      <div
        className="absolute left-1/2 -translate-x-1/2 w-[155%] bg-[#0e0c0a] shadow-2xl pointer-events-none py-[6px]"
        style={{ top: '24%', transform: 'translateX(-50%) rotate(-10deg)' }}
      >
        <div className="flex justify-around px-2 mb-1">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={`t1-${i}`} className="w-[7px] h-[9px] rounded-[2px] bg-[#b49272]/90" />
          ))}
        </div>
        <div className="grid grid-cols-5 gap-1.5 px-2">
          {filmPhotos.slice(0, 5).map((url, idx) => (
            <div key={`p1-${idx}`} className="aspect-[4/3] rounded-[3px] overflow-hidden bg-stone-800">
              <img
                src={url}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover opacity-90 sepia-[0.18]"
              />
            </div>
          ))}
        </div>
        <div className="flex justify-around px-2 mt-1">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={`b1-${i}`} className="w-[7px] h-[9px] rounded-[2px] bg-[#b49272]/90" />
          ))}
        </div>
      </div>

      {/* Diagonal 35mm Film Strip #2 (Lower) */}
      <div
        className="absolute left-1/2 -translate-x-1/2 w-[155%] bg-[#0e0c0a] shadow-2xl pointer-events-none py-[6px]"
        style={{ top: '49%', transform: 'translateX(-50%) rotate(-10deg)' }}
      >
        <div className="flex justify-around px-2 mb-1">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={`t2-${i}`} className="w-[7px] h-[9px] rounded-[2px] bg-[#b49272]/90" />
          ))}
        </div>
        <div className="grid grid-cols-5 gap-1.5 px-2">
          {filmPhotos.slice(5, 10).map((url, idx) => (
            <div key={`p2-${idx}`} className="aspect-[4/3] rounded-[3px] overflow-hidden bg-stone-800">
              <img
                src={url}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover opacity-90 sepia-[0.18]"
              />
            </div>
          ))}
        </div>
        <div className="flex justify-around px-2 mt-1">
          {Array.from({ length: 18 }).map((_, i) => (
            <span key={`b2-${i}`} className="w-[7px] h-[9px] rounded-[2px] bg-[#b49272]/90" />
          ))}
        </div>
      </div>

      {/* Bottom warm dark vignette for bold name contrast */}
      <div
        className="absolute inset-x-0 bottom-0 h-[34%] pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(30,18,10,0) 0%, rgba(28,16,8,0.58) 55%, rgba(22,13,6,0.9) 100%)'
        }}
      />

      {/* Top "Happy Birthday" header (NO "We will Miss you" bubble) */}
      <div
        className="absolute top-[5%] left-[7%] pointer-events-none"
        style={{ transform: 'rotate(-6deg)', textShadow: `2px 3px 8px ${preset.textShadow}` }}
      >
        <div
          className="font-black text-[28px] leading-none tracking-tight"
          style={{ color: preset.accentCream, fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif' }}
        >
          Happy
        </div>
        <div
          className="italic font-bold text-[33px] leading-[0.88] pl-2"
          style={{ color: preset.accentCream, fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          Birthday
        </div>
      </div>

      {/* Center Hero Cutout (clipped cleanly above bottom name) */}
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
              maxHeight: `${(FILMSTRIP_TEMPLATE_LAYOUT.cutoutMaxHeight / FILMSTRIP_TEMPLATE_LAYOUT.cutoutBottomY) * 100}%`,
              maxWidth: `${(FILMSTRIP_TEMPLATE_LAYOUT.cutoutMaxWidth / FILMSTRIP_TEMPLATE_LAYOUT.width) * 100}%`,
              transform: `translate(calc(-50% + ${(offsetX / FILMSTRIP_TEMPLATE_LAYOUT.width) * 100}%), ${(offsetY / FILMSTRIP_TEMPLATE_LAYOUT.cutoutBottomY) * 100}%) scale(${scale})`,
              transformOrigin: 'bottom center',
              filter: photoFilter
            }}
          />
        )}
      </div>

      {/* Bottom Bold Name (replaces paragraph!) */}
      <div
        className="absolute inset-x-0 px-3 flex items-center justify-center pointer-events-none"
        style={{ top: `${nameCenterPct}%`, transform: 'translateY(-50%)' }}
      >
        <span
          className={`font-black uppercase tracking-[0.09em] text-center leading-none truncate ${nameSize}`}
          style={{
            color: preset.accentCream,
            fontFamily: '"Trebuchet MS", "Arial Black", sans-serif',
            textShadow: '0 4px 12px rgba(18, 10, 4, 0.85)'
          }}
        >
          {displayName || 'NAME'}
        </span>
      </div>

      {/* Small subtle Tamil signature: "UOP நண்பர்கள் • E23" */}
      <div
        className="absolute inset-x-0 bottom-[2.2%] text-center text-[8px] font-semibold tracking-wider pointer-events-none"
        style={{
          color: 'rgba(243, 231, 211, 0.82)',
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.7)'
        }}
      >
        UOP நண்பர்கள் • E23
      </div>
    </div>
  );
}
