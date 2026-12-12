import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { GenerationStage, RoastFeature, UploadedPhoto } from '../types/roast';
import { getCategoryTheme } from '../lib/categoryTheme';

interface GenerationStageProps {
  stage: GenerationStage;
  feature: RoastFeature;
  photos: UploadedPhoto[];
}

const WAVE_BARS: Array<{ height: number; delay: string }> = [
  { height: 34, delay: '0ms' },
  { height: 62, delay: '110ms' },
  { height: 88, delay: '220ms' },
  { height: 50, delay: '70ms' },
  { height: 96, delay: '290ms' },
  { height: 74, delay: '160ms' },
  { height: 42, delay: '40ms' },
  { height: 84, delay: '250ms' },
  { height: 66, delay: '130ms' },
  { height: 92, delay: '200ms' },
  { height: 48, delay: '60ms' },
  { height: 76, delay: '310ms' },
  { height: 58, delay: '180ms' },
  { height: 36, delay: '95ms' },
];

const PIPELINE_STEPS: Array<{ key: GenerationStage; label: string }> = [
  { key: 'fetching_prompt', label: 'Fetching roast prompt' },
  { key: 'deducting_beatz', label: 'Confirming Beatz deduction' },
  { key: 'recording_track', label: 'Recording full track' },
];

export const GenerationStageView: React.FC<GenerationStageProps> = ({
  stage,
  feature,
  photos,
}) => {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [photos.length]);

  useEffect(() => {
    if (photos.length <= 1) return;
    const id = window.setInterval(() => {
      setActivePhotoIndex((prev) => (prev + 1) % photos.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [photos.length]);

  const currentIdx = PIPELINE_STEPS.findIndex((s) => s.key === stage);
  const leadPhoto = photos[activePhotoIndex] ?? photos[0] ?? null;
  const theme = getCategoryTheme(feature.category);

  return (
    <div
      style={{
        background: theme.softWash,
        borderColor: theme.border,
        boxShadow: theme.selectedShadow,
      }}
      className="relative flex flex-col overflow-hidden rounded-[26px] border min-[700px]:min-h-full min-[700px]:flex-1"
    >
      {/* Subtle ambient blurred artwork wash */}
      {leadPhoto && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={leadPhoto.previewUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full scale-125 object-cover opacity-20 blur-3xl saturate-150 transition-opacity duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-white/85 to-white/95" />
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col items-center px-6 pb-6 pt-7 text-center min-[700px]:justify-between min-[700px]:px-7 min-[700px]:py-8">
        <div className="flex w-full flex-1 flex-col items-center justify-center">
          {/* Hero cover art frame with category gradient ring + ambient glow */}
          <div
            style={{
              background: theme.gradient,
              boxShadow: theme.selectedShadow,
            }}
            className="relative h-36 w-36 rounded-[24px] p-[2px] min-[700px]:h-52 min-[700px]:w-52 min-[700px]:rounded-[28px]"
          >
            <div className="h-full w-full overflow-hidden rounded-[22px] bg-[#f4f4f5] min-[700px]:rounded-[26px]">
              {leadPhoto ? (
                <img
                  src={leadPhoto.previewUrl}
                  alt={feature.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-700"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#f4f4f5]">
                  <Loader2
                    style={{ color: theme.accentText }}
                    className="h-8 w-8 animate-spin"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Multiple photo strip (only when >1 photo uploaded) */}
          {photos.length > 1 && (
            <div className="mt-4 flex items-center justify-center gap-1.5">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  style={
                    idx === activePhotoIndex
                      ? { boxShadow: `0 0 0 2px ${theme.from}` }
                      : undefined
                  }
                  className={`h-8 w-8 overflow-hidden rounded-lg transition-all duration-300 ${
                    idx === activePhotoIndex ? 'scale-105' : 'opacity-45'
                  }`}
                >
                  <img
                    src={photo.previewUrl}
                    alt={`Uploaded photo ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Track title */}
          <h3 className="font-display mt-5 max-w-[280px] text-balance text-lg font-bold leading-snug tracking-tight text-[#111111] min-[700px]:mt-6 min-[700px]:text-xl">
            {feature.name}
          </h3>

          {/* Smooth category-colored gradient wave */}
          <div
            className="mt-4 flex h-9 items-end justify-center gap-1.5 min-[700px]:mt-5 min-[700px]:h-10"
            aria-hidden="true"
          >
            {WAVE_BARS.map((bar, idx) => (
              <span
                key={idx}
                className="w-[3px] rounded-full animate-booth-eq"
                style={{
                  background: theme.gradient,
                  height: `${bar.height}%`,
                  animationDelay: bar.delay,
                }}
              />
            ))}
          </div>
        </div>

        {/* Truthful pipeline progress */}
        <div className="mt-6 w-full shrink-0 border-t border-black/[0.08] pt-5 text-left">
          <div className="space-y-3">
            {PIPELINE_STEPS.map((step, idx) => {
              const isDone = idx < currentIdx;
              const isActive = idx === currentIdx;
              return (
                <div
                  key={step.key}
                  className={`flex items-center gap-3 text-sm transition-colors ${
                    isActive
                      ? 'font-semibold text-[#111111]'
                      : isDone
                        ? 'font-medium text-[#111111]'
                        : 'text-[#a1a1aa]'
                  }`}
                >
                  {isDone ? (
                    <span
                      style={{ background: theme.gradient }}
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                    >
                      <Check className="h-3 w-3 stroke-[2.8]" />
                    </span>
                  ) : isActive ? (
                    <span
                      style={{ color: theme.accentText }}
                      className="inline-flex h-5 w-5 shrink-0 items-center justify-center"
                    >
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </span>
                  ) : (
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center">
                      <span className="h-1.5 w-1.5 rounded-full bg-black/20" />
                    </span>
                  )}
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
