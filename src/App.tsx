import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Search,
  X,
  AlertCircle,
  RefreshCw,
  Check,
  Play,
  Pause,
  Maximize2,
} from 'lucide-react';
import type {
  CustomerIdentity,
  GeneratedTrack,
  GenerationStage,
  RoastFeature,
  UploadedPhoto,
} from './types/roast';
import {
  MAX_PHOTOS,
  buildUniqueTrackFilename,
  decodeBase64ToBlob,
  deductBeatz,
  fetchRoastPrompt,
  generateRoastTrack,
  listRoastFeatures,
  searchRoastFeatures,
} from './lib/roastApi';
import { readSyncCustomerIdentity, subscribeToParentCustomerId } from './lib/customerId';
import { getCategoryTheme } from './lib/categoryTheme';
import { canvasToUploadedPhoto, fileToUploadedPhoto } from './lib/photoUtils';
import { GenerationStageView } from './components/GenerationStage';
import { CassetteTrackPlayer, formatClock } from './components/CassetteTrackPlayer';
import { AccountRequiredModal, ReupModal } from './components/ActionModals';
import { RoastDeck } from './components/RoastDeck';

export default function App() {
  // Customer identity from window.UPFORM_CUSTOMER_ID / [data-beatz-widget] / URL param / origin-free postMessage
  const [customer, setCustomer] = useState<CustomerIdentity>(() => readSyncCustomerIdentity());

  // Live 4stash Vector DB state — ZERO local catalog, ZERO mock fallback arrays
  const [allFeatures, setAllFeatures] = useState<RoastFeature[]>([]);
  const [displayedFeatures, setDisplayedFeatures] = useState<RoastFeature[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Live AI semantic search query (no categories, no Search button, no X button)
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchTerm, setActiveSearchTerm] = useState('');

  // Selected roast feature & photos (up to 10; session-only, clears on refresh)
  const [selectedFeature, setSelectedFeature] = useState<RoastFeature | null>(null);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  // Inline camera view inside the right-side deck area (NO popup modal)
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isShutterFlashing, setIsShutterFlashing] = useState(false);

  // Generation pipeline state (session-only; no database)
  const [stage, setStage] = useState<GenerationStage>('idle');
  const [generatingFeature, setGeneratingFeature] = useState<RoastFeature | null>(null);
  const [generatingPhotos, setGeneratingPhotos] = useState<UploadedPhoto[]>([]);
  const [dynamicError, setDynamicError] = useState<string | null>(null);
  const [latestTrack, setLatestTrack] = useState<GeneratedTrack | null>(null);
  const [showPlayerInDeck, setShowPlayerInDeck] = useState(false);

  // Persistent audio engine state (mounted once in App — NEVER unmounts on card switch)
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isLooping, setIsLooping] = useState(false);

  // Real deduct response modals
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [reupModalState, setReupModalState] = useState<{
    isOpen: boolean;
    requiredBeatz: number;
    featureName: string;
    category: string;
  }>({
    isOpen: false,
    requiredBeatz: 1,
    featureName: '',
    category: '',
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const searchSeqRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isMutedRef = useRef(false);
  const isLoopingRef = useRef(false);

  // Auto-play ONLY when a brand-new generated track arrives (never interrupted by UI toggles)
  useEffect(() => {
    if (!latestTrack) {
      setIsPlaying(false);
      setAudioCurrentTime(0);
      setAudioDuration(null);
      return;
    }

    const audio = audioRef.current;
    setAudioCurrentTime(0);
    setAudioDuration(null);
    setIsPlaying(false);

    if (!audio) return;

    audio.currentTime = 0;
    audio.muted = isMutedRef.current;
    audio.loop = isLoopingRef.current;

    let cancelled = false;

    const tryAutoPlay = () => {
      if (cancelled || !audioRef.current) return;
      const playPromise = audioRef.current.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!cancelled) setIsPlaying(true);
          })
          .catch((err) => {
            if (cancelled) return;
            setIsPlaying(false);
            const isAutoplayBlocked =
              err instanceof DOMException && err.name === 'NotAllowedError';
            if (!isAutoplayBlocked) {
              const reason =
                err instanceof Error && err.message ? err.message : 'Unable to start audio playback.';
              setDynamicError(`Playback error: ${reason}`);
            }
          });
      }
    };

    if (audio.readyState >= 2) {
      tryAutoPlay();
    } else {
      audio.addEventListener('canplay', tryAutoPlay, { once: true });
    }

    return () => {
      cancelled = true;
      audio.removeEventListener('canplay', tryAutoPlay);
    };
  }, [latestTrack?.id, latestTrack?.audioUrl]);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
    } else {
      void audio.play().catch((err) => {
        setIsPlaying(false);
        const reason =
          err instanceof Error && err.message ? err.message : 'Unable to play audio track.';
        setDynamicError(`Playback error: ${reason}`);
      });
    }
  }, []);

  const handleSeekAudio = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    const maxDur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    audio.currentTime = clamped;
    setAudioCurrentTime(clamped);
  }, []);

  const handleSkipAudio = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const next = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
    audio.currentTime = next;
    setAudioCurrentTime(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  const handleToggleLoop = useCallback(() => {
    setIsLooping((prev) => {
      const next = !prev;
      isLoopingRef.current = next;
      if (audioRef.current) {
        audioRef.current.loop = next;
      }
      return next;
    });
  }, []);

  const stopCameraStream = useCallback(() => {
    if (cameraStreamRef.current) {
      for (const track of cameraStreamRef.current.getTracks()) {
        track.stop();
      }
      cameraStreamRef.current = null;
    }
    setIsCameraReady(false);
  }, []);

  // Manage inline camera stream inside the right-side preview area
  useEffect(() => {
    if (!isCameraOpen) {
      stopCameraStream();
      return;
    }

    let cancelled = false;

    const startInlineCamera = async () => {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setDynamicError(
          'Camera is unavailable in this browser or context (HTTPS and camera permissions are required).',
        );
        setIsCameraOpen(false);
        return;
      }

      try {
        setDynamicError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: cameraFacing,
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setIsCameraReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          const errName = err instanceof DOMException ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            setDynamicError(
              'Camera access was denied. Allow camera permission in your browser settings and try again.',
            );
          } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
            setDynamicError('No camera was found on this device.');
          } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
            setDynamicError('Camera is already in use by another app or browser tab.');
          } else {
            const detail =
              err instanceof Error && err.message ? err.message : 'Unable to start camera.';
            setDynamicError(`Camera failed to start: ${detail}`);
          }
          setIsCameraOpen(false);
        }
      }
    };

    void startInlineCamera();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isCameraOpen, cameraFacing, stopCameraStream]);

  // Subscribe to parent postMessage customer_id + synchronous UpForm/DOM globals
  useEffect(() => {
    const syncIdentity = readSyncCustomerIdentity();
    if (syncIdentity.customerId) {
      setCustomer(syncIdentity);
    }

    const unsubscribe = subscribeToParentCustomerId((resolved) => {
      setCustomer(resolved);
    });

    const onWindowLoad = () => {
      const fresh = readSyncCustomerIdentity();
      if (fresh.customerId) {
        setCustomer((prev) => (prev.customerId ? prev : fresh));
      }
    };
    window.addEventListener('load', onWindowLoad);

    return () => {
      unsubscribe();
      window.removeEventListener('load', onWindowLoad);
    };
  }, []);

  // Load live catalog on mount from 4stash.roasttid.com/range
  const fetchFullCatalog = useCallback(async () => {
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const items = await listRoastFeatures();
      setAllFeatures(items);
      setDisplayedFeatures(items);
      setSelectedFeature((prev) => {
        if (prev && items.some((item) => item.id === prev.id)) return prev;
        return items[0] ?? null;
      });
    } catch (err) {
      setAllFeatures([]);
      setDisplayedFeatures([]);
      setCatalogError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void fetchFullCatalog();
  }, [fetchFullCatalog]);

  // Live AI Semantic Search via 4stash.roasttid.com/query-data
  const runVectorSearch = useCallback(
    async (rawQuery: string) => {
      const trimmed = rawQuery.trim();
      const seq = ++searchSeqRef.current;

      if (!trimmed) {
        setActiveSearchTerm('');
        setIsSearching(false);
        setCatalogError(null);
        setDisplayedFeatures(allFeatures);
        return;
      }

      setIsSearching(true);
      setCatalogError(null);
      setActiveSearchTerm(trimmed);

      try {
        const results = await searchRoastFeatures(trimmed);
        if (seq !== searchSeqRef.current) return;
        setDisplayedFeatures(results);
      } catch (err) {
        if (seq !== searchSeqRef.current) return;
        setDisplayedFeatures([]);
        setCatalogError(err instanceof Error ? err.message : String(err));
      } finally {
        if (seq === searchSeqRef.current) {
          setIsSearching(false);
        }
      }
    },
    [allFeatures],
  );

  // Debounced live semantic search as user types
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed === activeSearchTerm) return;

    const timer = window.setTimeout(() => {
      void runVectorSearch(trimmed);
    }, 260);

    return () => window.clearTimeout(timer);
  }, [searchQuery, activeSearchTerm, runVectorSearch]);

  // Multi-photo upload handler (up to 10 photos; surfaces every skipped/invalid/over-limit file explicitly)
  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const availableSlots = MAX_PHOTOS - photos.length;
    if (availableSlots <= 0) {
      const skippedNames = files.map((f) => f.name || 'Unnamed file').join(', ');
      setDynamicError(
        `Maximum of ${MAX_PHOTOS} photos reached. Skipped ${files.length} file${
          files.length === 1 ? '' : 's'
        }: ${skippedNames}.`,
      );
      return;
    }

    const nextPhotos: UploadedPhoto[] = [];
    const failedReasons: string[] = [];
    const overLimitNames: string[] = [];

    for (const file of files) {
      if (nextPhotos.length >= availableSlots) {
        overLimitNames.push(file.name || 'Unnamed file');
        continue;
      }
      const result = await fileToUploadedPhoto(file, 'upload');
      if (result.ok) {
        nextPhotos.push(result.photo);
      } else {
        failedReasons.push(result.error);
      }
    }

    if (nextPhotos.length > 0) {
      setPhotos((prev) => [...prev, ...nextPhotos].slice(0, MAX_PHOTOS));
      setShowPlayerInDeck(false);
    }

    const issues: string[] = [];
    if (failedReasons.length > 0) {
      issues.push(failedReasons.join(' '));
    }
    if (overLimitNames.length > 0) {
      issues.push(
        `Photo limit is ${MAX_PHOTOS}. Skipped ${overLimitNames.length} extra file${
          overLimitNames.length === 1 ? '' : 's'
        }: ${overLimitNames.join(', ')}.`,
      );
    }

    setDynamicError(issues.length > 0 ? issues.join(' ') : null);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void addFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void addFiles(e.dataTransfer.files);
    }
  };

  const handleSnapInlinePhoto = async () => {
    const video = videoRef.current;
    if (photos.length >= MAX_PHOTOS) {
      setDynamicError(
        `Maximum of ${MAX_PHOTOS} photos reached. Remove a photo before taking another.`,
      );
      return;
    }
    if (!video || !isCameraReady) {
      setDynamicError('Camera is not ready yet. Wait a moment and try again.');
      return;
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      setDynamicError('Camera video stream has no active frame yet.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setDynamicError('Browser canvas context is unavailable for photo capture.');
      return;
    }

    if (cameraFacing === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    setIsShutterFlashing(true);
    window.setTimeout(() => setIsShutterFlashing(false), 140);

    const result = await canvasToUploadedPhoto(canvas);
    if (result.ok) {
      setDynamicError(null);
      setPhotos((prev) => {
        const updated = [...prev, result.photo].slice(0, MAX_PHOTOS);
        if (updated.length >= MAX_PHOTOS) {
          setIsCameraOpen(false);
        }
        return updated;
      });
      setShowPlayerInDeck(false);
    } else {
      setDynamicError(result.error);
    }
  };

  const removePhoto = (photoId: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    setPhotos((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const clearPhotos = () => {
    for (const photo of photos) {
      URL.revokeObjectURL(photo.previewUrl);
    }
    setPhotos([]);
  };

  // Core Roast Now pipeline:
  // 1) POST /api/vector/fetch -> exact $FEATURE_PROMPT + deducting_amount
  // 2) POST https://flow-webhooks.k8s.eu.codecreationlabs.cloud/webhook/iwk7xvxb -> must return status: "success-201"
  // 3) POST /api/roast/generate (plain fetch, NO timeouts) -> Google Lyria 3.5 -> real audio + lyrics (in-memory only)
  const handleRoastNow = async () => {
    if (!selectedFeature || photos.length === 0 || stage !== 'idle') return;

    const submittedFeature = selectedFeature;
    const submittedPhotos = [...photos];

    setIsCameraOpen(false);
    setDynamicError(null);
    setShowPlayerInDeck(false);
    setGeneratingFeature(submittedFeature);
    setGeneratingPhotos(submittedPhotos);

    const freshSync = readSyncCustomerIdentity();
    const effectiveCustomerId = customer.customerId || freshSync.customerId;
    if (freshSync.customerId && !customer.customerId) {
      setCustomer(freshSync);
    }

    try {
      setStage('fetching_prompt');
      const { prompt, deductingAmount, feature: freshFeature } = await fetchRoastPrompt(
        submittedFeature.id,
      );
      setGeneratingFeature(freshFeature);

      setStage('deducting_beatz');
      const deductResult = await deductBeatz(effectiveCustomerId, deductingAmount);

      if (deductResult.outcome === 'customer_not_found') {
        setIsAccountModalOpen(true);
        return;
      }

      if (deductResult.outcome === 'insufficient_beatz') {
        setReupModalState({
          isOpen: true,
          requiredBeatz: deductingAmount,
          featureName: freshFeature.name,
          category: freshFeature.category,
        });
        return;
      }

      if (deductResult.outcome === 'error') {
        setDynamicError(deductResult.message);
        return;
      }

      setStage('recording_track');
      const generated = await generateRoastTrack(prompt, submittedPhotos);

      const createdAt = new Date().toISOString();
      const audioBlob = decodeBase64ToBlob(generated.audioBase64, generated.mimeType);
      const audioUrl = URL.createObjectURL(audioBlob);
      const filename = buildUniqueTrackFilename(freshFeature.name, generated.mimeType, createdAt);

      setLatestTrack((prev) => {
        if (prev?.audioUrl) URL.revokeObjectURL(prev.audioUrl);
        return {
          id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          featureId: freshFeature.id,
          featureName: freshFeature.name,
          category: freshFeature.category,
          deductingAmount,
          createdAt,
          mimeType: generated.mimeType,
          audioBlob,
          audioUrl,
          lyrics: generated.lyrics,
          filename,
          photoPreviews: submittedPhotos.map((p) => p.previewUrl),
        };
      });

      setShowPlayerInDeck(true);

      window.setTimeout(() => {
        deckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    } catch (err) {
      setDynamicError(err instanceof Error ? err.message : String(err));
    } finally {
      setStage('idle');
      setGeneratingFeature(null);
      setGeneratingPhotos([]);
    }
  };

  const isGenerating = stage !== 'idle';

  return (
    <div className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-white text-[#111111]">
      {/* Single-Viewport Full-Width Embed Studio Shell */}
      <main className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-transparent p-2.5 min-[700px]:grid min-[700px]:grid-cols-12 min-[700px]:gap-3 min-[700px]:p-3.5 lg:gap-4 lg:p-4">
        {/* LEFT COLUMN: Full-height Internally Scrollable Live AI Semantic Search Crate */}
        <section className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-transparent min-[700px]:col-span-7 lg:col-span-8">
          {/* Floating Live Semantic Search Bar */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center gap-2.5 bg-transparent px-1.5 pt-1">
            <div className="pointer-events-auto relative flex-1 bg-transparent">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717a]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roasts or tags..."
                aria-label="Search roast tracks"
                className="h-12 w-full rounded-full border border-black/[0.09] bg-white/95 pl-11 pr-4 text-sm text-[#111111] placeholder-[#8e8e93] shadow-[0_12px_32px_rgba(0,0,0,0.08),0_2px_8px_rgba(0,0,0,0.04)] backdrop-blur-md transition-colors focus:border-black/35 focus:outline-none"
              />
            </div>
          </div>

          {/* Internally Scrollable Crate Viewport */}
          <div className="min-h-0 flex-1 overflow-y-auto bg-transparent px-1.5 pb-48 pt-16 roast-scroll min-[700px]:pb-4">
            {catalogError && (
              <div className="rounded-[20px] border border-[#fecdd3] bg-[#fff1f2] p-4 shadow-[0_6px_18px_rgba(0,0,0,0.04)]">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-mono-num text-xs text-[#9f1239]">
                      {catalogError}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSearchTerm) {
                          void runVectorSearch(activeSearchTerm);
                        } else {
                          void fetchFullCatalog();
                        }
                      }}
                      className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-black/[0.12] bg-white px-3.5 text-xs font-semibold text-[#111111] hover:bg-[#f4f4f5]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(isLoadingCatalog || isSearching) && !catalogError && (
              <div className="grid grid-cols-1 gap-3 min-[350px]:grid-cols-2 min-[700px]:gap-3.5 lg:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex h-[142px] animate-pulse flex-col justify-between rounded-[20px] border border-black/[0.06] bg-[#f7f7f8] p-3.5 min-[700px]:h-[156px] min-[700px]:p-4"
                  >
                    <div>
                      <div className="h-4 w-3/4 rounded-full bg-black/[0.08]" />
                      <div className="mt-2.5 h-3 w-full rounded-full bg-black/[0.05]" />
                      <div className="mt-1.5 h-3 w-2/3 rounded-full bg-black/[0.05]" />
                    </div>
                    <div className="h-3 w-1/2 rounded-full bg-black/[0.06]" />
                  </div>
                ))}
              </div>
            )}

            {!isLoadingCatalog &&
              !isSearching &&
              !catalogError &&
              displayedFeatures.length === 0 && (
                <div className="rounded-[20px] border border-black/[0.07] bg-[#f8f8f9] px-5 py-10 text-center">
                  <p className="font-display text-base font-bold text-[#111111]">
                    No matching roasts
                  </p>
                </div>
              )}

            {!isLoadingCatalog &&
              !isSearching &&
              !catalogError &&
              displayedFeatures.length > 0 && (
                <div className="grid grid-cols-1 gap-3.5 min-[350px]:grid-cols-2 min-[700px]:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
                  {displayedFeatures.map((feature) => {
                    const isSelected = selectedFeature?.id === feature.id;
                    const theme = getCategoryTheme(feature.category);
                    return (
                      <button
                        key={feature.id}
                        type="button"
                        onClick={() => {
                          setSelectedFeature(feature);
                          setShowPlayerInDeck(false);
                        }}
                        style={{
                          background: isSelected ? theme.gradient : theme.softWash,
                          borderColor: isSelected ? 'transparent' : theme.border,
                          boxShadow: isSelected ? theme.selectedShadow : theme.shadow,
                        }}
                        className={`group flex h-[142px] flex-col justify-between rounded-[22px] border p-3.5 text-left transition-all duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] min-[700px]:h-[156px] min-[700px]:p-4 ${
                          isSelected ? 'text-white' : 'text-[#111111]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h2
                              className={`font-display line-clamp-2 text-[13.5px] font-bold leading-snug tracking-tight [overflow-wrap:break-word] [word-break:normal] min-[700px]:text-[15px] ${
                                isSelected ? 'text-white' : 'text-[#111111]'
                              }`}
                            >
                              {feature.name}
                            </h2>
                            {isSelected && (
                              <span
                                aria-label="Selected"
                                style={{ color: theme.accentText }}
                                className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white shadow-sm"
                              >
                                <Check className="h-3 w-3 stroke-[3] min-[700px]:h-3.5 min-[700px]:w-3.5" />
                              </span>
                            )}
                          </div>

                          {feature.description && (
                            <p
                              className={`mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed min-[700px]:text-xs ${
                                isSelected ? 'text-white/85' : 'text-[#52525b]'
                              }`}
                            >
                              {feature.description}
                            </p>
                          )}
                        </div>

                        <div
                          className={`flex items-center justify-between gap-1.5 border-t pt-2.5 text-[11px] min-[700px]:text-xs ${
                            isSelected ? 'border-white/25' : 'border-black/[0.06]'
                          }`}
                        >
                          <span
                            style={isSelected ? undefined : { color: theme.accentText }}
                            className={`truncate font-semibold ${isSelected ? 'text-white/90' : ''}`}
                          >
                            {feature.category}
                          </span>
                          <span
                            className={`font-mono-num shrink-0 font-semibold ${
                              isSelected ? 'text-white' : 'text-[#111111]'
                            }`}
                          >
                            {feature.deductingAmount}{' '}
                            {feature.deductingAmount === 1 ? 'Beat' : 'Beatz'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
          </div>
        </section>

        {/* RIGHT COLUMN: Floats over scrolling cards on mobile (<700px), side-by-side column on >=700px */}
        <aside
          ref={deckRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2.5 bg-transparent px-3 pb-3 min-[700px]:pointer-events-auto min-[700px]:static min-[700px]:z-auto min-[700px]:col-span-5 min-[700px]:h-full min-[700px]:gap-3 min-[700px]:p-0 lg:col-span-4"
        >
          {/* Dynamic Backend Error Banner (exact server message verbatim) */}
          {dynamicError && (
            <div
              role="alert"
              className="pointer-events-auto shrink-0 rounded-2xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 shadow-[0_14px_32px_rgba(0,0,0,0.12)]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d48]" />
                <p className="min-w-0 flex-1 break-words text-xs leading-relaxed text-[#9f1239]">
                  {dynamicError}
                </p>
                <button
                  type="button"
                  onClick={() => setDynamicError(null)}
                  aria-label="Dismiss error"
                  className="text-[#9f1239]/70 hover:text-[#9f1239]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Persistent Now Playing Mini-Bar (stays live while browsing other roasts or generating) */}
          {latestTrack && !showPlayerInDeck && (() => {
            const trackTheme = getCategoryTheme(latestTrack.category);
            const miniProgress =
              audioDuration !== null && audioDuration > 0
                ? Math.min(100, (audioCurrentTime / audioDuration) * 100)
                : 0;
            const miniCover = latestTrack.photoPreviews[0] ?? null;

            return (
              <div
                style={{
                  background: trackTheme.softWash,
                  borderColor: trackTheme.border,
                  boxShadow: trackTheme.shadow,
                }}
                className="pointer-events-auto relative shrink-0 overflow-hidden rounded-[20px] border bg-white/95 backdrop-blur-md"
              >
                <div className="flex items-center gap-2.5 px-2.5 py-2">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    aria-label={isPlaying ? 'Pause playing track' : 'Resume playing track'}
                    style={{
                      background: trackTheme.gradient,
                      boxShadow: trackTheme.shadow,
                    }}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-transform hover:brightness-105 active:scale-95"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 translate-x-[1px] fill-current" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setShowPlayerInDeck(true)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity disabled:cursor-default"
                  >
                    {miniCover && (
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-black/[0.08] bg-[#f4f4f5]">
                        <img
                          src={miniCover}
                          alt={latestTrack.featureName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-xs font-bold text-[#111111]">
                        {latestTrack.featureName}
                      </p>
                      <p className="font-mono-num mt-0.5 text-[10.5px] text-[#71717a]">
                        {formatClock(audioCurrentTime)} / {formatClock(audioDuration)}
                      </p>
                    </div>

                    {!isGenerating && (
                      <span
                        style={{ color: trackTheme.accentText }}
                        aria-hidden="true"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-black/[0.05]"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </button>
                </div>

                {/* Live category-gradient progress hairline */}
                <div className="h-[3px] w-full bg-black/[0.07]">
                  <div
                    style={{
                      background: trackTheme.gradient,
                      width: `${miniProgress}%`,
                    }}
                    className="h-full transition-[width] duration-150"
                  />
                </div>
              </div>
            );
          })()}

          {isGenerating && generatingFeature ? (
            <div className="pointer-events-auto flex max-h-[72dvh] min-h-0 flex-1 flex-col overflow-y-auto rounded-[26px] roast-scroll min-[700px]:max-h-none">
              <GenerationStageView
                stage={stage}
                feature={generatingFeature}
                photos={generatingPhotos}
              />
            </div>
          ) : showPlayerInDeck && latestTrack ? (
            <div className="pointer-events-auto flex max-h-[74dvh] min-h-0 flex-1 flex-col overflow-y-auto rounded-[26px] roast-scroll min-[700px]:max-h-none">
              <CassetteTrackPlayer
                track={latestTrack}
                isPlaying={isPlaying}
                currentTime={audioCurrentTime}
                duration={audioDuration}
                isMuted={isMuted}
                isLooping={isLooping}
                onTogglePlay={handleTogglePlay}
                onSeek={handleSeekAudio}
                onSkipBy={handleSkipAudio}
                onToggleMute={handleToggleMute}
                onToggleLoop={handleToggleLoop}
              />
            </div>
          ) : (
            <RoastDeck
              selectedFeature={selectedFeature}
              photos={photos}
              isCameraOpen={isCameraOpen}
              isCameraReady={isCameraReady}
              cameraFacing={cameraFacing}
              isShutterFlashing={isShutterFlashing}
              isDragOver={isDragOver}
              isGenerating={isGenerating}
              videoRef={videoRef}
              fileInputRef={fileInputRef}
              onToggleCamera={(open) => setIsCameraOpen(open)}
              onFlipCamera={() =>
                setCameraFacing((m) => (m === 'user' ? 'environment' : 'user'))
              }
              onSnapPhoto={() => void handleSnapInlinePhoto()}
              onTriggerUpload={() => {
                setIsCameraOpen(false);
                fileInputRef.current?.click();
              }}
              onFileInputChange={handleFileInputChange}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onRemovePhoto={removePhoto}
              onMovePhoto={movePhoto}
              onClearPhotos={clearPhotos}
              onRoastNow={() => void handleRoastNow()}
            />
          )}
        </aside>
      </main>

      {/* Single Persistent Audio Element — stays mounted across roast card clicks & deck switches */}
      {latestTrack && (
        <audio
          ref={audioRef}
          src={latestTrack.audioUrl}
          autoPlay
          playsInline
          preload="auto"
          loop={isLooping}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setAudioDuration(d);
            }
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setAudioDuration(d);
            }
          }}
          onTimeUpdate={(e) => {
            setAudioCurrentTime(e.currentTarget.currentTime);
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            if (!isLoopingRef.current) setIsPlaying(false);
          }}
          onError={(e) => {
            setIsPlaying(false);
            const mediaErr = e.currentTarget.error;
            const detail =
              mediaErr?.message ||
              (mediaErr ? `MediaError code ${mediaErr.code}` : 'Audio failed to load or decode.');
            setDynamicError(`Playback error: ${detail}`);
          }}
        />
      )}

      {/* Customer Not Found Pop-Out -> account.roasttid.com (new tab) */}
      <AccountRequiredModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />

      {/* 0 / Negative Beatz Pack Checkout Modal */}
      <ReupModal
        isOpen={reupModalState.isOpen}
        requiredBeatz={reupModalState.requiredBeatz}
        featureName={reupModalState.featureName}
        category={reupModalState.category}
        onClose={() => setReupModalState((prev) => ({ ...prev, isOpen: false }))}
        onRetry={() => {
          setReupModalState((prev) => ({ ...prev, isOpen: false }));
          void handleRoastNow();
        }}
      />
    </div>
  );
}
