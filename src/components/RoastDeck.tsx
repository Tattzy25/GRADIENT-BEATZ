import React from 'react';
import {
  Camera,
  Upload,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  Plus,
  Flame,
} from 'lucide-react';
import type { RoastFeature, UploadedPhoto } from '../types/roast';
import { MAX_PHOTOS } from '../lib/roastApi';
import { getCategoryTheme } from '../lib/categoryTheme';

interface RoastDeckProps {
  selectedFeature: RoastFeature | null;
  photos: UploadedPhoto[];
  isCameraOpen: boolean;
  isCameraReady: boolean;
  cameraFacing: 'user' | 'environment';
  isShutterFlashing: boolean;
  isDragOver: boolean;
  isGenerating: boolean;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onToggleCamera: (open: boolean) => void;
  onFlipCamera: () => void;
  onSnapPhoto: () => void;
  onTriggerUpload: () => void;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onRemovePhoto: (photoId: string) => void;
  onMovePhoto: (index: number, direction: -1 | 1) => void;
  onClearPhotos: () => void;
  onRoastNow: () => void;
}

export const RoastDeck: React.FC<RoastDeckProps> = ({
  selectedFeature,
  photos,
  isCameraOpen,
  isCameraReady,
  cameraFacing,
  isShutterFlashing,
  isDragOver,
  isGenerating,
  videoRef,
  fileInputRef,
  onToggleCamera,
  onFlipCamera,
  onSnapPhoto,
  onTriggerUpload,
  onFileInputChange,
  onDragOver,
  onDragLeave,
  onDrop,
  onRemovePhoto,
  onMovePhoto,
  onRoastNow,
}) => {
  const canAddMore = photos.length < MAX_PHOTOS;
  const activeTheme = getCategoryTheme(selectedFeature?.category);
  const canRoast = Boolean(selectedFeature && photos.length > 0 && !isGenerating);

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`pointer-events-none flex min-h-0 flex-1 flex-col bg-transparent transition-colors min-[700px]:pointer-events-auto ${
        isDragOver ? 'rounded-[24px] ring-2 ring-[#111111]/30' : ''
      }`}
    >
      {/* Armed Roast Header — desktop/tablet only */}
      <div className="hidden shrink-0 bg-transparent px-1 pb-3 pt-1 min-[700px]:block">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display min-w-0 flex-1 truncate text-lg font-bold tracking-tight text-[#111111]">
            {selectedFeature ? selectedFeature.name : 'Pick a roast'}
          </h2>
          {selectedFeature && (
            <span
              style={{ color: activeTheme.accentText }}
              className="font-mono-num shrink-0 text-xs font-bold"
            >
              {selectedFeature.deductingAmount}{' '}
              {selectedFeature.deductingAmount === 1 ? 'Beat' : 'Beatz'}
            </span>
          )}
        </div>
        {selectedFeature?.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6e6e73]">
            {selectedFeature.description}
          </p>
        )}
      </div>

      {/* Hidden multi-file upload input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={onFileInputChange}
        className="hidden"
      />

      {/* MAIN STAGE */}
      {isCameraOpen ? (
        /* INLINE LIVE CAMERA VIEW */
        <div className="pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent pb-2.5">
          <div className="relative aspect-[4/3] max-h-[38dvh] w-full overflow-hidden rounded-[22px] border border-black/[0.1] bg-black shadow-[0_18px_40px_rgba(0,0,0,0.18)] min-[700px]:aspect-auto min-[700px]:max-h-none min-[700px]:min-h-0 min-[700px]:flex-1">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${
                cameraFacing === 'user' ? 'scale-x-[-1]' : ''
              }`}
            />
            {isShutterFlashing && (
              <div className="pointer-events-none absolute inset-0 bg-white/80" />
            )}
            <span className="font-mono-num absolute right-3 top-3 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              {photos.length} / {MAX_PHOTOS}
            </span>
          </div>

          {photos.length > 0 && (
            <div className="mt-2.5 flex shrink-0 items-center gap-2 overflow-x-auto bg-transparent pb-1 roast-scroll">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-black/[0.1] bg-[#f4f4f5] shadow-[0_6px_16px_rgba(0,0,0,0.1)]"
                >
                  <img
                    src={photo.previewUrl}
                    alt={`Shot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <span className="font-mono-num absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 text-[9px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePhoto(photo.id)}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute right-0.5 top-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-black/75 text-white hover:bg-[#e11d48]"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex shrink-0 items-center justify-between gap-3 bg-transparent px-1">
            <button
              type="button"
              onClick={onFlipCamera}
              aria-label="Flip camera"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#111111] shadow-[0_8px_20px_rgba(0,0,0,0.1)] transition-colors hover:bg-[#f4f4f5]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onSnapPhoto}
              disabled={!isCameraReady || !canAddMore}
              aria-label="Snap photo"
              style={{ borderColor: activeTheme.from }}
              className="flex h-14 w-14 items-center justify-center rounded-full border-[3px] bg-white p-1 shadow-[0_10px_26px_rgba(0,0,0,0.16)] transition-transform active:scale-90 disabled:opacity-35"
            >
              <span
                style={{ background: activeTheme.gradient }}
                className="h-full w-full rounded-full"
              />
            </button>

            <button
              type="button"
              onClick={() => onToggleCamera(false)}
              className="inline-flex h-10 items-center justify-center rounded-full border border-black/[0.1] bg-white px-4 text-xs font-semibold text-[#111111] shadow-[0_8px_20px_rgba(0,0,0,0.1)] transition-colors hover:bg-[#f4f4f5]"
            >
              Done
            </button>
          </div>
        </div>
      ) : photos.length === 0 ? (
        /* EMPTY STAGE: Tilted vibrant gradient-shadow tiles synced to armed roast category */
        <div className="pointer-events-none flex flex-col items-center justify-center bg-transparent pb-2.5 pt-1 min-[700px]:pointer-events-auto min-[700px]:min-h-0 min-[700px]:flex-1 min-[700px]:overflow-y-auto min-[700px]:px-2 min-[700px]:py-6 roast-scroll">
          {/* Mobile (<700px) */}
          <div className="pointer-events-none flex items-center justify-center gap-4 bg-transparent py-1 min-[700px]:hidden">
            <button
              type="button"
              onClick={() => onToggleCamera(true)}
              style={{
                background: activeTheme.softWash,
                borderColor: activeTheme.border,
                boxShadow: activeTheme.selectedShadow,
              }}
              className="pointer-events-auto group relative flex h-[96px] w-[96px] -rotate-3 flex-col items-center justify-center gap-1.5 rounded-[22px] border p-2 text-[#111111] transition-all duration-150 hover:rotate-0 active:scale-95"
            >
              <span
                style={{ background: activeTheme.gradient }}
                className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-white shadow-sm"
              >
                <Plus className="h-2.5 w-2.5 stroke-[2.8]" />
              </span>
              <Camera
                style={{ color: activeTheme.accentText }}
                className="h-8 w-8 stroke-[1.7]"
              />
              <span className="font-display whitespace-nowrap text-[11px] font-bold tracking-tight text-[#111111]">
                Snap &amp; Rap
              </span>
            </button>

            <button
              type="button"
              onClick={onTriggerUpload}
              style={{
                background: activeTheme.softWash,
                borderColor: activeTheme.border,
                boxShadow: activeTheme.selectedShadow,
              }}
              className="pointer-events-auto group relative flex h-[96px] w-[96px] translate-y-1 rotate-3 flex-col items-center justify-center gap-1.5 rounded-[22px] border p-2 text-[#111111] transition-all duration-150 hover:rotate-0 active:scale-95"
            >
              <span
                style={{ background: activeTheme.gradient }}
                className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full text-white shadow-sm"
              >
                <Plus className="h-2.5 w-2.5 stroke-[2.8]" />
              </span>
              <Upload
                style={{ color: activeTheme.accentText }}
                className="h-8 w-8 stroke-[1.7]"
              />
              <span className="font-display whitespace-nowrap text-[10.5px] font-bold tracking-tight text-[#111111]">
                Upload &amp; Battle
              </span>
            </button>
          </div>

          {/* Tablet / Desktop (>=700px) */}
          <div className="hidden w-full max-w-[332px] items-center justify-center gap-4 bg-transparent min-[700px]:flex">
            {/* CARD 1: SNAP & RAP */}
            <button
              type="button"
              onClick={() => onToggleCamera(true)}
              style={{
                borderColor: activeTheme.border,
                boxShadow: activeTheme.shadow,
              }}
              className="group flex flex-1 -rotate-3 flex-col rounded-[24px] border bg-white p-2.5 pb-3.5 text-left transition-all duration-200 hover:-translate-y-1 hover:rotate-0 active:scale-[0.97]"
            >
              <div
                style={{ background: activeTheme.softWash }}
                className="relative flex aspect-square w-full items-center justify-center rounded-[18px] border border-black/[0.04]"
              >
                <span
                  style={{ background: activeTheme.gradient }}
                  className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm transition-transform group-hover:scale-110"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
                </span>
                <Camera
                  style={{ color: activeTheme.accentText }}
                  className="h-16 w-16 stroke-[1.55] transition-transform duration-200 group-hover:scale-105"
                />
              </div>
              <span className="font-display mt-3 px-1 text-sm font-bold tracking-tight text-[#111111]">
                Snap &amp; Rap
              </span>
            </button>

            {/* CARD 2: UPLOAD & BATTLE */}
            <button
              type="button"
              onClick={onTriggerUpload}
              style={{
                borderColor: activeTheme.border,
                boxShadow: activeTheme.shadow,
              }}
              className="group flex flex-1 translate-y-3 rotate-3 flex-col rounded-[24px] border bg-white p-2.5 pb-3.5 text-left transition-all duration-200 hover:-translate-y-1 hover:rotate-0 active:scale-[0.97]"
            >
              <div
                style={{ background: activeTheme.softWash }}
                className="relative flex aspect-square w-full items-center justify-center rounded-[18px] border border-black/[0.04]"
              >
                <span
                  style={{ background: activeTheme.gradient }}
                  className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-white shadow-sm transition-transform group-hover:scale-110"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.6]" />
                </span>
                <Upload
                  style={{ color: activeTheme.accentText }}
                  className="h-16 w-16 stroke-[1.55] transition-transform duration-200 group-hover:scale-105"
                />
              </div>
              <span className="font-display mt-3 px-1 text-sm font-bold tracking-tight text-[#111111]">
                Upload &amp; Battle
              </span>
            </button>
          </div>

          <div className="mt-8 hidden max-w-[300px] space-y-1 text-center min-[700px]:block">
            <p className="text-[13px] leading-relaxed text-[#6e6e73]">
              Snap a pic of your friend and roast the shit out of them — or drop group chat
              screenshots and get the drama queen dominated.
            </p>
            <p className="font-mono-num pt-0.5 text-[11px] text-[#8e8e93]">
              Up to {MAX_PHOTOS} photos
            </p>
          </div>
        </div>
      ) : (
        /* LOADED PHOTOS STAGE */
        <div className="pointer-events-auto flex min-h-0 flex-1 flex-col overflow-hidden bg-transparent pb-2.5 pt-0.5 min-[700px]:py-1">
          {canAddMore && (
            <div className="mb-2.5 flex shrink-0 items-center justify-center gap-3 bg-transparent">
              <button
                type="button"
                onClick={() => onToggleCamera(true)}
                style={{ borderColor: activeTheme.border, boxShadow: activeTheme.shadow }}
                className="inline-flex h-9 items-center gap-2 rounded-full border bg-white px-4 text-xs font-semibold text-[#111111] transition-transform hover:-translate-y-0.5"
              >
                <Camera style={{ color: activeTheme.accentText }} className="h-3.5 w-3.5" />
                Snap
              </button>
              <button
                type="button"
                onClick={onTriggerUpload}
                style={{ borderColor: activeTheme.border, boxShadow: activeTheme.shadow }}
                className="inline-flex h-9 items-center gap-2 rounded-full border bg-white px-4 text-xs font-semibold text-[#111111] transition-transform hover:-translate-y-0.5"
              >
                <Upload style={{ color: activeTheme.accentText }} className="h-3.5 w-3.5" />
                Upload
              </button>
            </div>
          )}

          <div className="flex min-h-0 flex-1 items-center gap-2.5 overflow-x-auto bg-transparent pb-1 roast-scroll min-[700px]:block min-[700px]:overflow-y-auto min-[700px]:overflow-x-hidden">
            <div className="flex items-center gap-2.5 min-[700px]:grid min-[700px]:grid-cols-3 min-[700px]:gap-2.5 xl:grid-cols-4">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  style={{ boxShadow: activeTheme.shadow }}
                  className="group relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl border border-black/[0.08] bg-[#f4f4f5] min-[700px]:aspect-square min-[700px]:h-auto min-[700px]:w-auto"
                >
                  <img
                    src={photo.previewUrl}
                    alt={`Photo ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />

                  <span className="font-mono-num absolute left-1.5 top-1.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur-sm min-[700px]:text-[10px]">
                    {idx + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemovePhoto(photo.id)}
                    aria-label={`Remove photo ${idx + 1}`}
                    className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-sm transition-colors hover:bg-[#e11d48] min-[700px]:right-1.5 min-[700px]:top-1.5 min-[700px]:h-6 min-[700px]:w-6"
                  >
                    <X className="h-3 w-3 min-[700px]:h-3.5 min-[700px]:w-3.5" />
                  </button>

                  {photos.length > 1 && (
                    <div className="absolute inset-x-1.5 bottom-1.5 hidden items-center justify-between opacity-0 transition-opacity group-hover:opacity-100 min-[700px]:flex">
                      <button
                        type="button"
                        onClick={() => onMovePhoto(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move photo left"
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white disabled:opacity-30"
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMovePhoto(idx, 1)}
                        disabled={idx === photos.length - 1}
                        aria-label="Move photo right"
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {canAddMore && (
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-dashed border-black/[0.18] bg-[#fafafa] text-[#6e6e73] shadow-[0_8px_20px_rgba(0,0,0,0.06)] transition-colors hover:border-black/40 hover:text-[#111111] min-[700px]:aspect-square min-[700px]:h-auto min-[700px]:w-auto min-[700px]:gap-1"
                >
                  <Plus className="h-4 w-4 min-[700px]:h-5 min-[700px]:w-5" />
                  <span className="text-[10px] font-medium min-[700px]:text-[11px]">Add</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Height Floating ROAST NOW CTA — category gradient when armed */}
      <div className="pointer-events-none shrink-0 bg-transparent pt-1 min-[700px]:pointer-events-auto min-[700px]:pt-3">
        <button
          type="button"
          onClick={onRoastNow}
          disabled={!canRoast}
          style={
            canRoast
              ? {
                  background: activeTheme.gradient,
                  boxShadow: activeTheme.selectedShadow,
                }
              : undefined
          }
          className="pointer-events-auto inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-extrabold tracking-wide text-white transition-all hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:border disabled:border-black/[0.08] disabled:bg-[#f2f2f4] disabled:text-[#a1a1aa] disabled:shadow-none min-[700px]:h-14 min-[700px]:text-[15px]"
        >
          <Flame className="h-4 w-4 fill-current" />
          <span>
            ROAST NOW
            {selectedFeature
              ? ` · ${selectedFeature.deductingAmount} ${
                  selectedFeature.deductingAmount === 1 ? 'BEAT' : 'BEATZ'
                }`
              : ''}
          </span>
        </button>
      </div>
    </div>
  );
};
