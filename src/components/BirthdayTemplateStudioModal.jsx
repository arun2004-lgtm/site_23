import React, { useState, useRef } from 'react';
import {
  X, Scissors, Upload, Download, Check, Loader2,
  RotateCcw, ZoomIn, ZoomOut, Move, Sparkles, Type,
  Save, Image as ImageIcon, AlertCircle, Shuffle, Palette
} from 'lucide-react';
import {
  POSTER_PRESETS,
  getPresetById,
  SKETCH_TEMPLATE_LAYOUT,
  FILMSTRIP_TEMPLATE_LAYOUT,
  getBirthdayPosterConfig,
  getDefaultPosterDisplayName,
  downloadBirthdayStoryImage
} from '../utils/birthdayStoryGenerator';
import { removeImageBackground, optimizeCutoutForStorage } from '../utils/backgroundRemoval';
import { processImageFile } from '../utils/imageUtils';
import { useAuth } from '../context/AuthContext';
import BirthdayPosterCanvasPreview from './BirthdayPosterCanvasPreview';

export default function BirthdayTemplateStudioModal({ isOpen, onClose, member }) {
  const { currentUser, isAdmin, updateProfile, updateMemberAsAdmin } = useAuth();

  const saved = getBirthdayPosterConfig(member);
  const [templateId, setTemplateId] = useState(saved.templateId || 'keepsake');
  const [cutoutUrl, setCutoutUrl] = useState(saved.cutoutUrl || member?.photo || '');
  const [originalSource, setOriginalSource] = useState(member?.photo || '');
  const [nameScale, setNameScale] = useState(saved.nameScale);
  const [displayName, setDisplayName] = useState(getDefaultPosterDisplayName(member));
  const [scale, setScale] = useState(saved.scale || 1);
  const [offsetX, setOffsetX] = useState(saved.offsetX || 0);
  const [offsetY, setOffsetY] = useState(saved.offsetY || 0);
  const [grayscale, setGrayscale] = useState(saved.grayscale);
  const [stickerBorder, setStickerBorder] = useState(saved.stickerBorder);
  const [shuffleSeed, setShuffleSeed] = useState(saved.shuffleSeed || 101);
  const [hasRemovedBg, setHasRemovedBg] = useState(Boolean(saved.cutoutUrl));

  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgProgressMsg, setBgProgressMsg] = useState('');
  const [bgProgressPct, setBgProgressPct] = useState(0);
  const [bgError, setBgError] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const previewRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startOffsetX: 0, startOffsetY: 0 });

  // Sync editor state whenever a different member is opened
  const memberKey = isOpen && member
    ? `${member.id}:${member.social?.birthdayPoster?.cutoutUrl || ''}:${member.social?.birthdayPoster?.templateId || ''}:${member.social?.birthdayPoster?.displayName || ''}`
    : null;
  const [prevMemberKey, setPrevMemberKey] = useState(memberKey);

  if (memberKey !== prevMemberKey) {
    setPrevMemberKey(memberKey);
    if (isOpen && member) {
      const cfg = getBirthdayPosterConfig(member);
      setTemplateId(cfg.templateId || 'keepsake');
      setCutoutUrl(cfg.cutoutUrl || member.photo || '');
      setOriginalSource(member.photo || '');
      setNameScale(cfg.nameScale);
      setDisplayName(getDefaultPosterDisplayName(member));
      setScale(cfg.scale || 1);
      setOffsetX(cfg.offsetX || 0);
      setOffsetY(cfg.offsetY || 0);
      setGrayscale(cfg.grayscale);
      setStickerBorder(cfg.stickerBorder);
      setShuffleSeed(cfg.shuffleSeed || getPresetById(cfg.templateId || 'keepsake').seed || 101);
      setHasRemovedBg(Boolean(cfg.cutoutUrl));
      setBgError('');
      setSaveSuccess(false);
    }
  }

  if (!isOpen || !member) return null;

  const canSave = isAdmin || (currentUser && currentUser.id === member.id);
  const activePreset = getPresetById(templateId);
  const isFilmstrip = activePreset.type === 'filmstrip';
  const activeLayout = isFilmstrip ? FILMSTRIP_TEMPLATE_LAYOUT : SKETCH_TEMPLATE_LAYOUT;

  const handleUploadNewPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBgError('');
    try {
      const processed = await processImageFile(file, null, 1200);
      if (processed) {
        setOriginalSource(processed);
        setCutoutUrl(processed);
        setHasRemovedBg(false);
        setOffsetX(0);
        setOffsetY(0);
        setScale(1);
      }
    } catch (err) {
      setBgError(err.message || 'Could not read image file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCutBackground = async () => {
    const source = originalSource || cutoutUrl;
    if (!source) {
      setBgError('Please upload or select a photo first.');
      return;
    }

    setIsRemovingBg(true);
    setBgError('');
    setBgProgressPct(5);
    setBgProgressMsg('Starting AI background removal...');

    try {
      const transparentPng = await removeImageBackground(source, (msg, pct) => {
        setBgProgressMsg(msg);
        if (typeof pct === 'number') setBgProgressPct(pct);
      });
      setCutoutUrl(transparentPng);
      setHasRemovedBg(true);
      setOffsetX(0);
      setOffsetY(0);
      setScale(1);
    } catch (err) {
      console.error('Background removal failed:', err);
      setBgError(
        err.message || 'Background removal failed. You can also upload a transparent PNG cutout directly.'
      );
    } finally {
      setIsRemovingBg(false);
    }
  };

  const handleShufflePhotos = () => {
    setShuffleSeed(Math.floor(Math.random() * 100000) + 1);
  };

  const handlePointerDown = (e) => {
    if (!cutoutUrl || isRemovingBg) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      startOffsetX: offsetX,
      startOffsetY: offsetY
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const ratioX = activeLayout.width / rect.width;
    const ratioY = activeLayout.height / rect.height;

    const dx = (clientX - dragRef.current.startX) * ratioX;
    const dy = (clientY - dragRef.current.startY) * ratioY;

    setOffsetX(Math.round(Math.max(-420, Math.min(420, dragRef.current.startOffsetX + dx))));
    setOffsetY(Math.round(Math.max(-520, Math.min(520, dragRef.current.startOffsetY + dy))));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleSaveToProfile = async () => {
    if (!canSave) return;
    setIsSaving(true);
    setBgError('');
    setSaveSuccess(false);

    try {
      let storedCutout = cutoutUrl;
      if (hasRemovedBg && cutoutUrl?.startsWith('data:image/png')) {
        storedCutout = await optimizeCutoutForStorage(cutoutUrl, 520);
      }

      const nextSocial = {
        ...(member.social || {}),
        birthdayPoster: {
          templateId,
          cutoutUrl: hasRemovedBg ? storedCutout : (saved.cutoutUrl || storedCutout),
          nameScale,
          displayName: displayName.trim().toUpperCase(),
          scale,
          offsetX,
          offsetY,
          grayscale,
          stickerBorder,
          shuffleSeed
        }
      };

      if (isAdmin && currentUser?.id !== member.id) {
        await updateMemberAsAdmin(member.id, { social: nextSocial });
      } else {
        await updateProfile({ social: nextSocial });
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err) {
      console.error('Failed to save birthday template config:', err);
      setBgError(err.message || 'Could not save poster settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    setBgError('');
    try {
      await downloadBirthdayStoryImage(member, {
        templateId,
        cutoutUrl,
        nameScale,
        displayName,
        scale,
        offsetX,
        offsetY,
        grayscale,
        stickerBorder,
        shuffleSeed
      });
    } catch (err) {
      setBgError(err.message || 'Failed to generate download.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      <div className="relative w-full max-w-5xl bg-slate-900 border-2 border-amber-500/40 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                Birthday Template Studio — {member.name}
              </h3>
              <p className="text-[11px] text-slate-400">
                Choose a Film Strip collage mix (or Sketch template), cut out the background & save for automatic birthday release.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-5 sm:p-6">
          {/* LEFT: Live 9:16 Template Preview */}
          <div className="md:col-span-5 flex flex-col items-center">
            <div
              ref={previewRef}
              onMouseDown={handlePointerDown}
              onTouchStart={handlePointerDown}
              className="relative w-full max-w-[290px] rounded-2xl overflow-hidden border-2 border-amber-400/50 shadow-2xl cursor-grab active:cursor-grabbing"
              title="Drag to reposition portrait"
            >
              <BirthdayPosterCanvasPreview
                birthday={member.birthday}
                templateId={templateId}
                cutoutUrl={cutoutUrl}
                nameScale={nameScale}
                displayName={displayName}
                scale={scale}
                offsetX={offsetX}
                offsetY={offsetY}
                grayscale={grayscale}
                stickerBorder={stickerBorder}
                shuffleSeed={shuffleSeed}
              />

              {/* Subtle Drag Hint */}
              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-amber-300 text-[9px] font-semibold flex items-center gap-1 pointer-events-none z-10">
                <Move className="w-2.5 h-2.5" />
                <span>Drag photo</span>
              </div>

              {/* Processing Overlay */}
              {isRemovingBg && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center z-20">
                  <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
                  <div className="space-y-1 w-full">
                    <p className="text-xs font-bold text-white">{bgProgressMsg}</p>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-300"
                        style={{ width: `${bgProgressPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-slate-400">
                      First run downloads the AI model (~15–20s), then it stays cached.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {isFilmstrip && (
              <button
                type="button"
                onClick={handleShufflePhotos}
                className="mt-3 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-amber-400/30 text-amber-300 text-xs font-semibold transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle Film Strip Batch Photos</span>
              </button>
            )}
          </div>

          {/* RIGHT: Controls */}
          <div className="md:col-span-7 flex flex-col justify-between space-y-3.5">
            <div className="space-y-3.5">
              {/* Step 0: Poster Style Selector (3 Film Strip Mixes + Sketch) */}
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Poster Style (Pre-made Mixes)</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {POSTER_PRESETS.map((preset) => {
                    const active = templateId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setTemplateId(preset.id);
                          if (preset.seed) setShuffleSeed(preset.seed);
                        }}
                        className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border transition-all text-left ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow-sm'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                        }`}
                        title={preset.description}
                      >
                        <div className="truncate">{preset.shortLabel}</div>
                        {preset.type === 'filmstrip' && (
                          <div className="mt-1 h-1.5 w-full rounded-full overflow-hidden flex">
                            <span className="flex-1" style={{ background: preset.bgTop }} />
                            <span className="flex-1" style={{ background: preset.bgMid }} />
                            <span className="flex-1" style={{ background: preset.bgBottom }} />
                          </div>
                        )}
                        {preset.type === 'sketch' && (
                          <div className="mt-1 h-1.5 w-full rounded-full bg-[#faf7ef] border border-amber-400/50" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 1: Photo Source & Cut Background */}
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Photo & Background Cutout</span>
                  </div>
                  {isFilmstrip && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGrayscale(!grayscale)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          grayscale
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                      >
                        {grayscale ? 'B&W Classic' : 'Full Color'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setStickerBorder(!stickerBorder)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                          stickerBorder
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                      >
                        {stickerBorder ? 'Sticker Edge On' : 'Edge Off'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="cursor-pointer flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors">
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span>Upload Birthday Photo</span>
                    <input
                      type="file"
                      accept="image/*,.heic,.HEIC,.heif,.HEIF"
                      onChange={handleUploadNewPhoto}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleCutBackground}
                    disabled={isRemovingBg || (!originalSource && !cutoutUrl)}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
                  >
                    {isRemovingBg ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Scissors className="w-4 h-4" />
                    )}
                    <span>{hasRemovedBg ? 'Re-Cut Background (AI)' : 'Cut Background (AI)'}</span>
                  </button>
                </div>

                {hasRemovedBg && !isRemovingBg && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    <span>Background removed cleanly! Transparent cutout active.</span>
                  </div>
                )}

                {bgError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{bgError}</span>
                  </div>
                )}
              </div>

              {/* Step 2: Bottom Display Name */}
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                  <Type className="w-3.5 h-3.5" />
                  <span>Name on Poster</span>
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.toUpperCase())}
                  placeholder="e.g. VISHAL"
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-400 text-white font-bold tracking-widest uppercase text-sm outline-none"
                />
                <label className="flex items-center gap-3 text-xs text-slate-200">
                  <span className="w-28">Name font size</span>
                  <input type="range" min="0.5" max="1.5" step="0.05" value={nameScale}
                    aria-label="Name font size" onChange={e => setNameScale(Number(e.target.value))}
                    className="min-w-0 flex-1 accent-amber-400" />
                  <span className="w-11 text-right font-mono text-amber-300">{Math.round(nameScale * 100)}%</span>
                </label>
              </div>

              {/* Step 3: Zoom & Position */}
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Size & Position</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setScale(1);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                    className="text-[11px] text-slate-400 hover:text-amber-300 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <ZoomOut className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    type="range"
                    min="0.5"
                    max="2.2"
                    step="0.02"
                    value={scale}
                    onChange={(e) => setScale(parseFloat(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                  <ZoomIn className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="text-xs font-mono text-amber-300 w-12 text-right">
                    {Math.round(scale * 100)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              {saveSuccess && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center justify-center gap-2 font-semibold">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Saved to cloud! This poster will automatically appear on {member.name}'s birthday 🎉</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {canSave && (
                  <button
                    type="button"
                    onClick={handleSaveToProfile}
                    disabled={isSaving || isRemovingBg}
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Save for Birthday Release</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading || isRemovingBg}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-700 transition-colors disabled:opacity-50"
                >
                  {isDownloading ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <Download className="w-4 h-4 text-amber-400" />}
                  <span>Download 1080×1920 HD</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
