import React, { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Download,
  Repeat,
  Copy,
  Check,
  Share2,
  ChevronDown,
  ChevronUp,
  AlignLeft,
  AlertCircle,
  X,
} from 'lucide-react';
import type { GeneratedTrack } from '../types/roast';
import { BUY_BEATZ_URL } from '../lib/roastApi';
import { getCategoryTheme } from '../lib/categoryTheme';

interface CassetteTrackPlayerProps {
  track: GeneratedTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number | null;
  isMuted: boolean;
  isLooping: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onSkipBy: (delta: number) => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
}

const MINI_WAVE = [
  { height: 40, delay: '0ms' },
  { height: 85, delay: '140ms' },
  { height: 60, delay: '260ms' },
  { height: 95, delay: '90ms' },
  { height: 50, delay: '200ms' },
];

export function formatClock(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function buildBattleShareMessage(track: GeneratedTrack): {
  title: string;
  text: string;
  url: string;
} {
  const url = BUY_BEATZ_URL;
  const title = `Roast Battle Call-Out — ${track.featureName}`;
  const text = `Yo — I just dropped a custom roast track on you: "${track.featureName}". Press play, take the smoke, and step in the booth if you've got a comeback. Your turn to fire back: ${url}`;
  return { title, text, url };
}

interface ParsedLyricLine {
  kind: 'blank' | 'section' | 'lyric';
  text: string;
}

function parseCleanLyrics(raw: string): { lines: ParsedLyricLine[]; plainText: string } {
  if (!raw) return { lines: [], plainText: '' };

  const rawLines = raw.split('\n');
  const lines: ParsedLyricLine[] = [];
  const plainParts: string[] = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1].kind !== 'blank') {
        lines.push({ kind: 'blank', text: '' });
        plainParts.push('');
      }
      continue;
    }

    if (/^\[\[[A-Za-z0-9_-]+\]\]$/.test(trimmed)) {
      continue;
    }

    const cleaned = trimmed.replace(/^\[:\]\s*/, '').trim();
    if (!cleaned) continue;

    const isSectionHeader =
      /^\[[^\]]+\]$/.test(cleaned) ||
      /^(verse|chorus|bridge|intro|outro|hook|pre-chorus|post-chorus|breakdown)(\s+\d+)?:?$/i.test(
        cleaned,
      );

    lines.push({
      kind: isSectionHeader ? 'section' : 'lyric',
      text: cleaned,
    });
    plainParts.push(cleaned);
  }

  return {
    lines,
    plainText: plainParts.join('\n').trim(),
  };
}

export const CassetteTrackPlayer: React.FC<CassetteTrackPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  isMuted,
  isLooping,
  onTogglePlay,
  onSeek,
  onSkipBy,
  onToggleMute,
  onToggleLoop,
}) => {
  const [copiedLyrics, setCopiedLyrics] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showLyrics, setShowLyrics] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 700 : true,
  );

  const parsedLyrics = useMemo(() => parseCleanLyrics(track.lyrics), [track.lyrics]);
  const hasLyrics = parsedLyrics.lines.length > 0;
  const coverPhoto = track.photoPreviews[0] ?? null;
  const theme = getCategoryTheme(track.category);

  const handleSeekChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!Number.isFinite(val)) return;
    onSeek(val);
  };

  const handleDownload = () => {
    const url = URL.createObjectURL(track.audioBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = track.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleBattleShare = async () => {
    if (isSharing) return;
    setActionError(null);

    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setActionError(
        'Direct audio sharing is not supported in this browser. Use Download to save and send the track.',
      );
      return;
    }

    const { title, text } = buildBattleShareMessage(track);
    const audioFile = new File([track.audioBlob], track.filename, {
      type: track.mimeType,
    });

    const fileShareData: ShareData = {
      title,
      text,
      files: [audioFile],
    };

    if (
      typeof navigator.canShare !== 'function' ||
      !navigator.canShare(fileShareData)
    ) {
      setActionError(
        'This browser does not support sharing audio files directly. Use Download to save and send the track.',
      );
      return;
    }

    setIsSharing(true);
    try {
      await navigator.share(fileShareData);
    } catch (err) {
      const isUserCancel =
        err instanceof DOMException && err.name === 'AbortError';
      if (!isUserCancel) {
        const reason =
          err instanceof Error && err.message
            ? err.message
            : 'Unable to share the audio file.';
        setActionError(`Share failed: ${reason}`);
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyLyrics = async () => {
    if (!parsedLyrics.plainText) return;
    setActionError(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setActionError('Clipboard access is unavailable in this browser context.');
      return;
    }
    try {
      await navigator.clipboard.writeText(parsedLyrics.plainText);
      setCopiedLyrics(true);
      window.setTimeout(() => setCopiedLyrics(false), 2000);
    } catch (err) {
      const reason =
        err instanceof Error && err.message ? err.message : 'clipboard write blocked';
      setActionError(`Could not copy lyrics: ${reason}`);
    }
  };

  const progressPct =
    duration !== null && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const lyricsExpanded = hasLyrics && showLyrics;

  return (
    <div
      style={{
        background: theme.softWash,
        borderColor: theme.border,
        boxShadow: theme.selectedShadow,
      }}
      className="relative flex flex-col overflow-hidden rounded-[26px] border min-[700px]:min-h-full min-[700px]:flex-1"
    >
      {/* Ambient blurred cover artwork wash */}
      {coverPhoto && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            src={coverPhoto}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full scale-125 object-cover opacity-20 blur-3xl saturate-150"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-white/85 to-white/95" />
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col p-5 min-[700px]:min-h-0 min-[700px]:p-6">
        {/* Player Core: centers gracefully on desktop when lyrics are collapsed */}
        <div
          className={`flex shrink-0 flex-col ${
            !lyricsExpanded ? 'min-[700px]:my-auto' : ''
          }`}
        >
          {/* Artwork + Track Title */}
          <div className="flex items-center gap-4">
            <div
              style={{
                background: theme.gradient,
                boxShadow: theme.shadow,
              }}
              className="relative h-16 w-16 shrink-0 rounded-[18px] p-[2px] min-[700px]:h-20 min-[700px]:w-20 min-[700px]:rounded-[20px]"
            >
              <div className="relative h-full w-full overflow-hidden rounded-[16px] bg-[#f4f4f5] min-[700px]:rounded-[18px]">
                {coverPhoto ? (
                  <img
                    src={coverPhoto}
                    alt={track.featureName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    style={{ background: theme.gradient }}
                    className="h-full w-full opacity-35"
                  />
                )}

                {isPlaying && (
                  <div
                    className="absolute inset-0 flex items-end justify-center gap-[3px] bg-black/35 pb-2"
                    aria-hidden="true"
                  >
                    {MINI_WAVE.map((bar, idx) => (
                      <span
                        key={idx}
                        className="w-[3px] rounded-full bg-white animate-booth-eq"
                        style={{
                          height: `${bar.height * 0.45}%`,
                          animationDelay: bar.delay,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="font-display line-clamp-2 text-base font-bold leading-snug tracking-tight text-[#111111] min-[700px]:text-lg">
                {track.featureName}
              </h2>
              <p
                style={{ color: theme.accentText }}
                className="mt-1 text-xs font-semibold"
              >
                {isPlaying ? 'Now Playing' : 'Paused'}
              </p>
            </div>
          </div>

          {/* Category Gradient Progress Scrubber */}
          <div className="mt-5">
            <div className="group relative flex h-6 items-center">
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-black/[0.09]">
                <div
                  className="h-full rounded-full"
                  style={{
                    background: theme.gradient,
                    width: `${progressPct}%`,
                  }}
                />
              </div>
              <div
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.28)] transition-transform duration-150 group-hover:scale-115"
                style={{
                  background: theme.from,
                  left: `${progressPct}%`,
                }}
                aria-hidden="true"
              />
              <input
                type="range"
                min={0}
                max={duration ?? 0}
                step={0.1}
                value={duration !== null ? Math.min(currentTime, duration) : 0}
                disabled={duration === null}
                onChange={handleSeekChange}
                aria-label="Seek track position"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </div>

            <div className="mt-0.5 flex items-center justify-between font-mono-num text-[11px] text-[#71717a]">
              <span>{formatClock(currentTime)}</span>
              <span>{formatClock(duration)}</span>
            </div>
          </div>

          {/* Centered Streaming Transport Controls */}
          <div className="mt-4 flex items-center justify-between px-1">
            <button
              type="button"
              onClick={onToggleLoop}
              aria-label="Toggle repeat"
              aria-pressed={isLooping}
              style={
                isLooping
                  ? { background: theme.gradient, color: '#ffffff' }
                  : undefined
              }
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                isLooping
                  ? 'shadow-sm'
                  : 'text-[#71717a] hover:bg-black/[0.06] hover:text-[#111111]'
              }`}
            >
              <Repeat className="h-[18px] w-[18px]" />
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onSkipBy(-10)}
                disabled={duration === null}
                aria-label="Rewind 10 seconds"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#27272a] transition-colors hover:bg-black/[0.06] hover:text-[#111111] disabled:opacity-30"
              >
                <RotateCcw className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause track' : 'Play track'}
                style={{
                  background: theme.gradient,
                  boxShadow: theme.selectedShadow,
                }}
                className="inline-flex h-14 w-14 items-center justify-center rounded-full text-white transition-transform duration-150 hover:scale-[1.05] hover:brightness-105 active:scale-95"
              >
                {isPlaying ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="h-6 w-6 translate-x-0.5 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSkipBy(10)}
                disabled={duration === null}
                aria-label="Forward 10 seconds"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#27272a] transition-colors hover:bg-black/[0.06] hover:text-[#111111] disabled:opacity-30"
              >
                <RotateCw className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              style={
                isMuted
                  ? { background: theme.gradient, color: '#ffffff' }
                  : undefined
              }
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                isMuted
                  ? 'shadow-sm'
                  : 'text-[#71717a] hover:bg-black/[0.06] hover:text-[#111111]'
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-[18px] w-[18px]" />
              ) : (
                <Volume2 className="h-[18px] w-[18px]" />
              )}
            </button>
          </div>

          {/* Share & Download Pill Actions */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleBattleShare()}
              disabled={isSharing}
              style={{
                background: theme.gradient,
                boxShadow: theme.selectedShadow,
              }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-xs font-bold tracking-wide text-white transition-all duration-150 hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              <Share2 className="h-4 w-4 shrink-0 stroke-[2.1]" />
              <span className="whitespace-nowrap">Share</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              style={{ borderColor: theme.border }}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border bg-white/90 px-4 text-xs font-semibold text-[#111111] shadow-sm transition-all duration-150 hover:bg-white active:scale-[0.98]"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Download</span>
            </button>
          </div>

          {actionError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-2xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-left"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e11d48]" />
              <p className="min-w-0 flex-1 break-words text-[11.5px] leading-relaxed text-[#9f1239]">
                {actionError}
              </p>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Dismiss share error"
                className="text-[#9f1239]/70 hover:text-[#9f1239]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Collapsible Lyrics — stretches to fill remaining desktop height when open */}
        {hasLyrics && (
          <div
            className={`mt-5 flex flex-col border-t border-black/[0.08] pt-4 ${
              lyricsExpanded ? 'min-[700px]:min-h-0 min-[700px]:flex-1' : 'shrink-0'
            }`}
          >
            <div className="flex shrink-0 items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowLyrics((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111] transition-colors hover:text-[#52525b]"
              >
                <AlignLeft style={{ color: theme.accentText }} className="h-3.5 w-3.5" />
                <span>Lyrics</span>
                {showLyrics ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[#71717a]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[#71717a]" />
                )}
              </button>

              {showLyrics && (
                <button
                  type="button"
                  onClick={() => void handleCopyLyrics()}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#52525b] transition-colors hover:bg-black/[0.06] hover:text-[#111111]"
                >
                  {copiedLyrics ? (
                    <>
                      <Check style={{ color: theme.accentText }} className="h-3 w-3" />
                      <span style={{ color: theme.accentText }}>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {showLyrics && (
              <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1 text-[13.5px] leading-relaxed roast-scroll min-[700px]:max-h-none min-[700px]:min-h-0 min-[700px]:flex-1">
                {parsedLyrics.lines.map((item, idx) => {
                  if (item.kind === 'blank') {
                    return <div key={idx} className="h-2" />;
                  }
                  if (item.kind === 'section') {
                    return (
                      <p
                        key={idx}
                        style={{ color: theme.accentText }}
                        className="pt-2 text-[11px] font-bold tracking-wider"
                      >
                        {item.text}
                      </p>
                    );
                  }
                  return (
                    <p key={idx} className="text-[#27272a]">
                      {item.text}
                    </p>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
