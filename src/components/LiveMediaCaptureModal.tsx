import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Film,
  ImagePlus,
  Loader2,
  RotateCcw,
  Square,
  SwitchCamera,
  Video,
  X,
} from 'lucide-react';

export type LiveCaptureMode = 'photo' | 'video';

interface LiveMediaCaptureModalProps {
  isOpen: boolean;
  mode: LiveCaptureMode;
  maxPhotos?: number;
  maxVideoSeconds?: number;
  onClose: () => void;
  onCapturePhotos: (files: File[]) => void;
  onCaptureVideo: (file: File) => void;
  onFallbackNativeCamera: (mode: LiveCaptureMode) => void;
  onOpenGallery: (mode: LiveCaptureMode) => void;
}

interface CapturedShot {
  id: string;
  file: File;
  previewUrl: string;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function pickSupportedVideoMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) || '';
}

export const LiveMediaCaptureModal: React.FC<LiveMediaCaptureModalProps> = ({
  isOpen,
  mode: initialMode,
  maxPhotos = 5,
  maxVideoSeconds = 30,
  onClose,
  onCapturePhotos,
  onCaptureVideo,
  onFallbackNativeCamera,
  onOpenGallery,
}) => {
  const [activeMode, setActiveMode] = useState<LiveCaptureMode>(initialMode);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [streamReady, setStreamReady] = useState(false);
  const [loadingCamera, setLoadingCamera] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasAudioTrack, setHasAudioTrack] = useState(true);
  const [flashActive, setFlashActive] = useState(false);

  // Photo multi-shot queue
  const [capturedShots, setCapturedShots] = useState<CapturedShot[]>([]);

  // Video recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedVideo, setRecordedVideo] = useState<{ file: File; previewUrl: string } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const shotsRef = useRef<CapturedShot[]>([]);
  const recordedVideoRef = useRef<{ file: File; previewUrl: string } | null>(null);

  shotsRef.current = capturedShots;
  recordedVideoRef.current = recordedVideo;

  const clearRecordingTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore already-stopped recorder
      }
    }
    recorderRef.current = null;
    clearRecordingTimer();
    setIsRecording(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamReady(false);
  }, [clearRecordingTimer]);

  const revokeAllPreviews = useCallback(() => {
    shotsRef.current.forEach((shot) => {
      try {
        URL.revokeObjectURL(shot.previewUrl);
      } catch {
        // Ignore
      }
    });
    if (recordedVideoRef.current) {
      try {
        URL.revokeObjectURL(recordedVideoRef.current.previewUrl);
      } catch {
        // Ignore
      }
    }
  }, []);

  // Sync mode when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveMode(initialMode);
      setElapsedSec(0);
      setCameraError(null);
      setCapturedShots([]);
      setRecordedVideo(null);
    } else {
      stopStream();
      revokeAllPreviews();
      setCapturedShots([]);
      setRecordedVideo(null);
      setElapsedSec(0);
      setCameraError(null);
    }
  }, [isOpen, initialMode, stopStream, revokeAllPreviews]);

  // Start / restart live camera stream
  useEffect(() => {
    if (!isOpen || recordedVideo) {
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      stopStream();
      setCameraError(null);
      setLoadingCamera(true);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        if (!cancelled) {
          setLoadingCamera(false);
          setCameraError(
            activeMode === 'video'
              ? 'Live video recorder is not supported here. Tap below to open your phone video camera directly.'
              : 'Live camera is not supported here. Tap below to open your phone camera directly.'
          );
        }
        return;
      }

      const videoConstraints: MediaTrackConstraints = {
        facingMode: { ideal: facingMode },
        width: { ideal: activeMode === 'photo' ? 1920 : 1280 },
        height: { ideal: activeMode === 'photo' ? 1080 : 720 },
      };

      let stream: MediaStream | null = null;
      let audioEnabled = false;

      try {
        if (activeMode === 'video') {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: true,
            });
            audioEnabled = stream.getAudioTracks().length > 0;
          } catch {
            // Retry silently without audio if mic is unavailable or denied
            stream = await navigator.mediaDevices.getUserMedia({
              video: videoConstraints,
              audio: false,
            });
            audioEnabled = false;
          }
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: videoConstraints,
            audio: false,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setLoadingCamera(false);
          const errName = err instanceof Error ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            setCameraError(
              'Camera access is blocked right now. Tap below to open your phone camera directly.'
            );
          } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
            setCameraError('No camera detected. Tap below to open your phone camera or gallery.');
          } else {
            setCameraError(
              'Could not start live camera in this view. Tap below to open your phone camera directly.'
            );
          }
        }
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      setHasAudioTrack(audioEnabled);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // Some mobile browsers require metadata event before play resolves
        }
      }
      setStreamReady(true);
      setLoadingCamera(false);
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, activeMode, facingMode, recordedVideo, stopStream]);

  // Final cleanup on unmount
  useEffect(() => {
    return () => {
      stopStream();
      revokeAllPreviews();
    };
  }, [stopStream, revokeAllPreviews]);

  // Photo shutter capture
  const handleTakeSnapshot = () => {
    const videoEl = videoRef.current;
    if (!videoEl || !streamReady) return;
    if (capturedShots.length >= maxPhotos) return;

    const width = videoEl.videoWidth || 1280;
    const height = videoEl.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Mirror selfie shots so output matches viewfinder
    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, width, height);

    setFlashActive(true);
    window.setTimeout(() => setFlashActive(false), 140);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const fileName = `bikay_photo_${Date.now()}_${capturedShots.length + 1}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        const previewUrl = URL.createObjectURL(blob);
        setCapturedShots((prev) =>
          prev.length >= maxPhotos ? prev : [...prev, { id: `${Date.now()}_${Math.random()}`, file, previewUrl }]
        );
      },
      'image/jpeg',
      0.9
    );
  };

  const handleRemoveShot = (id: string) => {
    setCapturedShots((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) {
        try {
          URL.revokeObjectURL(target.previewUrl);
        } catch {
          // Ignore
        }
      }
      return prev.filter((s) => s.id !== id);
    });
  };

  const handleConfirmPhotos = () => {
    if (capturedShots.length === 0) return;
    const files = capturedShots.map((s) => s.file);
    stopStream();
    revokeAllPreviews();
    setCapturedShots([]);
    onCapturePhotos(files);
    onClose();
  };

  // Video recording start / stop
  const handleStopRecording = useCallback(() => {
    clearRecordingTimer();
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
    setIsRecording(false);
  }, [clearRecordingTimer]);

  const handleStartRecording = () => {
    const stream = streamRef.current;
    if (!stream || !streamReady || isRecording) return;
    if (typeof MediaRecorder === 'undefined') {
      setCameraError('Live video recording is not available in this browser. Open your phone camera instead.');
      return;
    }

    chunksRef.current = [];
    const preferredMime = pickSupportedVideoMime();
    let recorder: MediaRecorder;
    try {
      recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime, videoBitsPerSecond: 1_500_000 })
        : new MediaRecorder(stream);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        setCameraError('Could not start video recorder here. Tap below to open your phone video camera.');
        return;
      }
    }

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      clearRecordingTimer();
      setIsRecording(false);
      const chunks = chunksRef.current;
      chunksRef.current = [];
      if (chunks.length === 0) return;
      const mimeType = recorder.mimeType || preferredMime || 'video/webm';
      const cleanMime = mimeType.split(';')[0] || 'video/webm';
      const ext = cleanMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: cleanMime });
      const file = new File([blob], `bikay_video_${Date.now()}.${ext}`, { type: cleanMime });
      const previewUrl = URL.createObjectURL(blob);
      stopStream();
      setRecordedVideo({ file, previewUrl });
    };

    recorderRef.current = recorder;
    setElapsedSec(0);
    setIsRecording(true);
    try {
      recorder.start(250);
    } catch {
      setIsRecording(false);
      setCameraError('Could not start video recording. Tap below to open your phone video camera.');
      return;
    }

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const secs = (Date.now() - startedAt) / 1000;
      setElapsedSec(secs);
      if (secs >= maxVideoSeconds) {
        handleStopRecording();
      }
    }, 200);
  };

  const handleRetakeVideo = () => {
    if (recordedVideo) {
      try {
        URL.revokeObjectURL(recordedVideo.previewUrl);
      } catch {
        // Ignore
      }
    }
    setRecordedVideo(null);
    setElapsedSec(0);
  };

  const handleConfirmVideo = () => {
    if (!recordedVideo) return;
    const { file, previewUrl } = recordedVideo;
    try {
      URL.revokeObjectURL(previewUrl);
    } catch {
      // Ignore
    }
    setRecordedVideo(null);
    stopStream();
    onCaptureVideo(file);
    onClose();
  };

  const handleCloseModal = () => {
    stopStream();
    revokeAllPreviews();
    setCapturedShots([]);
    setRecordedVideo(null);
    onClose();
  };

  if (!isOpen) return null;

  const progressRatio = Math.min(1, elapsedSec / Math.max(1, maxVideoSeconds));
  const ringCircumference = 2 * Math.PI * 36;
  const ringOffset = ringCircumference * (1 - progressRatio);
  const canTakeMorePhotos = capturedShots.length < maxPhotos;

  return (
    <div
      className="fixed inset-0 z-[130] flex flex-col bg-[#060909] text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label={activeMode === 'photo' ? 'Live Camera' : 'Live Video Recorder'}
    >
      {/* Top control bar */}
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-20">
        <button
          type="button"
          onClick={handleCloseModal}
          aria-label="Close camera"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          {isRecording ? (
            <div className="inline-flex items-center gap-2 rounded-full bg-red-600/90 px-3.5 py-1.5 text-xs font-bold tracking-wide shadow-lg">
              <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
              <span className="font-mono-tabular">
                {formatTimer(elapsedSec)} / {formatTimer(maxVideoSeconds)}
              </span>
            </div>
          ) : recordedVideo ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
              <Film className="h-3.5 w-3.5 text-emerald-400" />
              Preview Video
            </span>
          ) : (
            <div className="inline-flex rounded-full bg-black/55 p-1 backdrop-blur-md border border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (activeMode !== 'photo') {
                    setActiveMode('photo');
                    setElapsedSec(0);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  activeMode === 'photo'
                    ? 'bg-white text-slate-900'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                Photo
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeMode !== 'video') {
                    setActiveMode('video');
                    setElapsedSec(0);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  activeMode === 'video'
                    ? 'bg-white text-slate-900'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                Video
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
          disabled={isRecording || Boolean(recordedVideo) || Boolean(cameraError)}
          aria-label="Flip camera"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25 disabled:opacity-35 cursor-pointer"
        >
          <SwitchCamera className="h-5 w-5" />
        </button>
      </div>

      {/* Main viewfinder / preview / fallback area */}
      <div className="relative flex-1 overflow-hidden bg-black flex items-center justify-center">
        {recordedVideo ? (
          <video
            src={recordedVideo.previewUrl}
            controls
            playsInline
            autoPlay
            loop
            className="h-full w-full object-contain bg-black"
          />
        ) : cameraError ? (
          <div className="mx-5 max-w-sm rounded-3xl border border-white/15 bg-[#121C1B] p-6 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0D4A47] text-white">
              {activeMode === 'video' ? <Video className="h-7 w-7" /> : <Camera className="h-7 w-7" />}
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold text-white">
                {activeMode === 'video' ? 'Open Phone Video Camera' : 'Open Phone Camera'}
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">{cameraError}</p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const modeToLaunch = activeMode;
                  handleCloseModal();
                  onFallbackNativeCamera(modeToLaunch);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#E8502A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#d34420] cursor-pointer min-h-[48px]"
              >
                {activeMode === 'video' ? <Video className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                <span>
                  {activeMode === 'video' ? 'Open Phone Video Camera' : 'Open Phone Camera'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const modeToLaunch = activeMode;
                  handleCloseModal();
                  onOpenGallery(modeToLaunch);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/15 cursor-pointer min-h-[48px]"
              >
                <ImagePlus className="h-4 w-4" />
                <span>
                  {activeMode === 'video' ? 'Open Video Gallery' : 'Open Photo Gallery'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
            />
            {flashActive && (
              <div className="pointer-events-none fixed inset-0 bg-white/75 z-30 transition-opacity duration-150" />
            )}
            {loadingCamera && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                <span className="text-xs font-medium text-white/90">Opening camera...</span>
              </div>
            )}
            {activeMode === 'video' && streamReady && !isRecording && (
              <div className="pointer-events-none absolute bottom-4 inset-x-0 flex justify-center">
                <span className="rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
                  {hasAudioTrack
                    ? `Max ${maxVideoSeconds}s · Sound ON`
                    : `Max ${maxVideoSeconds}s · Silent mode`}
                </span>
              </div>
            )}
            {activeMode === 'photo' && streamReady && (
              <div className="pointer-events-none absolute bottom-4 inset-x-0 flex justify-center">
                <span className="rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
                  {capturedShots.length} / {maxPhotos} shots ready
                </span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom shutter / review controls */}
      {!cameraError && (
        <div className="bg-gradient-to-t from-black via-black/90 to-transparent px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 z-20">
          {/* Captured photos multi-shot strip */}
          {activeMode === 'photo' && capturedShots.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {capturedShots.map((shot, idx) => (
                <div
                  key={shot.id}
                  className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-emerald-400 bg-black"
                >
                  <img
                    src={shot.previewUrl}
                    alt={`Shot ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveShot(shot.id)}
                    aria-label="Remove shot"
                    className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {recordedVideo ? (
            <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
              <button
                type="button"
                onClick={handleRetakeVideo}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer min-h-[50px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmVideo}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer min-h-[50px]"
              >
                <Check className="h-4 w-4" />
                <span>Use Video</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between max-w-sm mx-auto gap-4">
              {/* Left shortcut: Open Gallery directly */}
              <button
                type="button"
                disabled={isRecording}
                onClick={() => {
                  const modeToLaunch = activeMode;
                  handleCloseModal();
                  onOpenGallery(modeToLaunch);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/12 px-3 py-2 text-[11px] font-medium text-white/90 hover:bg-white/20 disabled:opacity-35 cursor-pointer min-w-[68px] min-h-[56px]"
              >
                {activeMode === 'video' ? (
                  <Film className="h-5 w-5 text-emerald-300" />
                ) : (
                  <ImagePlus className="h-5 w-5 text-emerald-300" />
                )}
                <span>Gallery</span>
              </button>

              {/* Center shutter / record button */}
              {activeMode === 'photo' ? (
                <button
                  type="button"
                  disabled={!streamReady || !canTakeMorePhotos}
                  onClick={handleTakeSnapshot}
                  aria-label="Take photo"
                  className="relative flex h-[76px] w-[76px] items-center justify-center rounded-full border-4 border-white p-1 transition-transform active:scale-90 disabled:opacity-40 cursor-pointer"
                >
                  <span className="h-full w-full rounded-full bg-white block" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!streamReady}
                  onClick={() => (isRecording ? handleStopRecording() : handleStartRecording())}
                  aria-label={isRecording ? 'Stop recording' : 'Start recording'}
                  className="relative flex h-[80px] w-[80px] items-center justify-center rounded-full disabled:opacity-40 cursor-pointer active:scale-95 transition-transform"
                >
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 80 80">
                    <circle
                      cx="40"
                      cy="40"
                      r="36"
                      fill="none"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="4"
                    />
                    {isRecording && (
                      <circle
                        cx="40"
                        cy="40"
                        r="36"
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    )}
                  </svg>
                  {isRecording ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500 shadow-lg">
                      <Square className="h-4 w-4 fill-white text-white" />
                    </span>
                  ) : (
                    <span className="h-14 w-14 rounded-full bg-red-500 border-2 border-white/90 shadow-lg block" />
                  )}
                </button>
              )}

              {/* Right action: Use captured photos OR Phone Camera shortcut */}
              {activeMode === 'photo' && capturedShots.length > 0 ? (
                <button
                  type="button"
                  onClick={handleConfirmPhotos}
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-emerald-500 px-3 py-2 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer min-w-[68px] min-h-[56px]"
                >
                  <Check className="h-5 w-5" />
                  <span>Use ({capturedShots.length})</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => {
                    const modeToLaunch = activeMode;
                    handleCloseModal();
                    onFallbackNativeCamera(modeToLaunch);
                  }}
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/12 px-3 py-2 text-[11px] font-medium text-white/90 hover:bg-white/20 disabled:opacity-35 cursor-pointer min-w-[68px] min-h-[56px]"
                >
                  {activeMode === 'video' ? (
                    <Video className="h-5 w-5 text-orange-300" />
                  ) : (
                    <Camera className="h-5 w-5 text-orange-300" />
                  )}
                  <span>Phone</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
