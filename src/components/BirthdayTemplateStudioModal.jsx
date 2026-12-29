import React, { useState, useRef } from 'react';
import {
  X, Scissors, Upload, Download, Check, Loader2,
  RotateCcw, ZoomIn, ZoomOut, Move, Sparkles, Type,
  Save, Image as ImageIcon, AlertCircle
} from 'lucide-react';
import {
  TEMPLATE_BG_PATH,
  SKETCH_TEMPLATE_LAYOUT,
  getBirthdayPosterConfig,
  getDefaultPosterDisplayName,
  downloadBirthdayStoryImage
} from '../utils/birthdayStoryGenerator';
import { removeImageBackground, optimizeCutoutForStorage } from '../utils/backgroundRemoval';
import { processImageFile } from '../utils/imageUtils';
import { useAuth } from '../context/AuthContext';

export default function BirthdayTemplateStudioModal({ isOpen, onClose, member }) {
  const { currentUser, isAdmin, updateProfile, updateMemberAsAdmin } = useAuth();

  const saved = getBirthdayPosterConfig(member);
  const [cutoutUrl, setCutoutUrl] = useState(saved.cutoutUrl || member?.photo || '');
  const [originalSource, setOriginalSource] = useState(member?.photo || '');
  const [displayName, setDisplayName] = useState(getDefaultPosterDisplayName(member));
  const [scale, setScale] = useState(saved.scale || 1);
  const [offsetX, setOffsetX] = useState(saved.offsetX || 0);
  const [offsetY, setOffsetY] = useState(saved.offsetY || 0);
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

  // Sync editor state whenever a different member is opened (without setState in useEffect)
  const memberKey = isOpen && member ? `${member.id}:${member.social?.birthdayPoster?.cutoutUrl || ''}:${member.social?.birthdayPoster?.displayName || ''}` : null;
  const [prevMemberKey, setPrevMemberKey] = useState(memberKey);

  if (memberKey !== prevMemberKey) {
    setPrevMemberKey(memberKey);
    if (isOpen && member) {
      const cfg = getBirthdayPosterConfig(member);
      setCutoutUrl(cfg.cutoutUrl || member.photo || '');
      setOriginalSource(member.photo || '');
      setDisplayName(getDefaultPosterDisplayName(member));
      setScale(cfg.scale || 1);
      setOffsetX(cfg.offsetX || 0);
      setOffsetY(cfg.offsetY || 0);
      setHasRemovedBg(Boolean(cfg.cutoutUrl));
      setBgError('');
      setSaveSuccess(false);
    }
  }

  if (!isOpen || !member) return null;

  const canSave = isAdmin || (currentUser && currentUser.id === member.id);

  // Percentage helpers mapping 1080x1920 coordinates to responsive preview box
  const cutoutBottomPct = (SKETCH_TEMPLATE_LAYOUT.cutoutBottomY / SKETCH_TEMPLATE_LAYOUT.height) * 100;
  const nameCenterPct = (SKETCH_TEMPLATE_LAYOUT.nameCenterY / SKETCH_TEMPLATE_LAYOUT.height) * 100;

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

  // Pointer dragging on preview to reposition cutout smoothly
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

    const ratioX = SKETCH_TEMPLATE_LAYOUT.width / rect.width;
    const ratioY = SKETCH_TEMPLATE_LAYOUT.height / rect.height;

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
          cutoutUrl: hasRemovedBg ? storedCutout : (saved.cutoutUrl || storedCutout),
          displayName: displayName.trim().toUpperCase(),
          scale,
          offsetX,
          offsetY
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
    try {
      await downloadBirthdayStoryImage(member, {
        cutoutUrl,
        displayName,
        scale,
        offsetX,
        offsetY
      });
    } catch (err) {
      setBgError(err.message || 'Failed to generate download.');
    } finally {
      setIsDownloading(false);
    }
  };

  const previewNameSize =
    displayName.length >= 14 ? 'text-[17px]' :
    displayName.length >= 11 ? 'text-[20px]' :
    displayName.length >= 8 ? 'text-[23px]' :
    'text-[26px]';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
      onMouseMove={handlePointerMove}
      onMouseUp={handlePointerUp}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerUp}
    >
      <div className="relative w-full max-w-4xl bg-slate-900 border-2 border-amber-500/40 rounded-3xl shadow-2xl overflow-hidden my-auto">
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
                Cut out the background, position the portrait on the E/23 template & save for automatic release on their birthday.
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
              className="relative w-full max-w-[280px] aspect-[9/16] rounded-2xl overflow-hidden border-2 border-amber-400/50 shadow-2xl bg-[#faf7ef] select-none cursor-grab active:cursor-grabbing"
              title="Drag to reposition portrait"
            >
              {/* Clean Blank E/23 Sketch Template */}
              <img
                src={TEMPLATE_BG_PATH}
                alt="E/23 Birthday Template"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
              />

              {/* Person Cutout Layer (clipped cleanly above gold name) */}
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

              {/* Dynamic Gold Serif Uppercase Name */}
              <div
                className="absolute inset-x-0 px-4 flex items-center justify-center pointer-events-none"
                style={{ top: `${nameCenterPct}%`, transform: 'translateY(-50%)' }}
              >
                <span
                  className={`font-black uppercase tracking-[0.12em] text-center leading-none truncate ${previewNameSize}`}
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

              {/* Subtle Drag Hint */}
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-amber-300 text-[9px] font-semibold flex items-center gap-1 pointer-events-none">
                <Move className="w-2.5 h-2.5" />
                <span>Drag photo</span>
              </div>

              {/* Processing Overlay */}
              {isRemovingBg && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center z-20">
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

            <p className="text-[10px] text-slate-400 mt-2 text-center">
              Exact 9:16 preview • Drag the person to fit above the name
            </p>
          </div>

          {/* RIGHT: Controls */}
          <div className="md:col-span-7 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              {/* Step 1: Photo Source */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>1. Choose Photo & Cut Background</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

              {/* Step 2: Poster Display Name */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
                  <Type className="w-3.5 h-3.5" />
                  <span>2. Name on Template</span>
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value.toUpperCase())}
                  placeholder="e.g. VISHAL"
                  maxLength={20}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-400 text-white font-bold tracking-widest uppercase text-sm outline-none"
                />
              </div>

              {/* Step 3: Zoom & Position */}
              <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>3. Size & Position</span>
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

                <p className="text-[10px] text-slate-500">
                  Tip: Drag the portrait directly inside the 9:16 preview to align the waist neatly above the gold name.
                </p>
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
