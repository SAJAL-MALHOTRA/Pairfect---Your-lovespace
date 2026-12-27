"use client";

import React, { useEffect, useImperativeHandle, useRef, useState, useCallback } from "react";
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, ExternalLink } from "lucide-react";
import { PikaIcon } from "@pikaicons/react";
import { MusicBeamNoteDuoStrokeIcon } from "@pikaicons/core-free";
import { beginMaterialSound } from "@/components/rituals/ritual-audio";

export interface MixtapePlayerTrack {
  id?: string;
  title: string;
  artist?: string;
  youtube_url?: string;
  thumbnail_url?: string;
  duration?: string;
  dedication?: string;
}

export interface RetroAudioPlayerHandle {
  togglePlay: () => void;
  prev: () => void;
  next: () => void;
}

interface RetroAudioPlayerProps {
  tracks: MixtapePlayerTrack[];
  currentIndex: number;
  onTrackChange: (index: number) => void;
  onPlaybackStateChange?: (isPlaying: boolean) => void;
  controlRef?: React.RefObject<RetroAudioPlayerHandle | null>;
  className?: string;
}

export function extractYouTubeId(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const patterns = [
    /(?:youtu\.be\/|(?:music\.|www\.|m\.)?youtube\.com\/(?:embed\/|v\/|live\/|shorts\/|watch\?v=|watch\?.+&v=))([\w-]{11})/,
  ];
  for (const p of patterns) {
    const m = trimmed.match(p);
    if (m && m[1]) return m[1];
  }
  return null;
}

const ytApiListeners = new Set<() => void>();

function sanitizeExternalUrl(url?: string, videoId?: string | null): string | null {
  if (videoId) return `https://www.youtube.com/watch?v=${videoId}`;
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: string | HTMLElement,
        options: Record<string, unknown>
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function RetroAudioPlayer({
  tracks,
  currentIndex,
  onTrackChange,
  onPlaybackStateChange,
  controlRef,
  className = "",
}: RetroAudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [isApiLoaded, setIsApiLoaded] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const isScrubbingRef = useRef(false);

  const playerRef = useRef<YTPlayerInstance | null>(null);
  const mountNodeRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const shouldAutoPlayNextRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const playWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep latest callbacks & track bounds in refs so YT.Player never re-inits on prop churn
  const latestIndexRef = useRef(currentIndex);
  const latestCountRef = useRef(tracks.length);
  const onTrackChangeRef = useRef(onTrackChange);
  const onPlaybackChangeRef = useRef(onPlaybackStateChange);

  useEffect(() => {
    latestIndexRef.current = currentIndex;
    latestCountRef.current = tracks.length;
    onTrackChangeRef.current = onTrackChange;
    onPlaybackChangeRef.current = onPlaybackStateChange;
  }, [currentIndex, tracks.length, onTrackChange, onPlaybackStateChange]);

  const currentTrack = tracks[currentIndex] || tracks[0];
  const videoId = currentTrack ? extractYouTubeId(currentTrack.youtube_url) : null;

  const updatePlayState = useCallback((playing: boolean) => {
    setIsPlaying(playing);
    onPlaybackChangeRef.current?.(playing);
  }, []);

  // Load YouTube IFrame API script once with clean listener subscription
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.YT && window.YT.Player) {
      queueMicrotask(() => setIsApiLoaded(true));
      return;
    }

    const onReady = () => setIsApiLoaded(true);
    ytApiListeners.add(onReady);

    const prevCallback = window.onYouTubeIframeAPIReady;
    if (!(prevCallback as { __pairfectMixtape?: boolean } | undefined)?.__pairfectMixtape) {
      const wrapped = () => {
        prevCallback?.();
        ytApiListeners.forEach((cb) => cb());
      };
      (wrapped as unknown as { __pairfectMixtape?: boolean }).__pairfectMixtape = true;
      window.onYouTubeIframeAPIReady = wrapped;
    }

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      tag.onerror = () => setEmbedError("Could not load the YouTube player. Check your connection or ad blocker.");
      document.head.appendChild(tag);
    }

    // Fallback poll in case iframe_api finished loading before our listener attached
    const poll = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(poll);
        setIsApiLoaded(true);
      }
    }, 200);

    return () => {
      window.clearInterval(poll);
      ytApiListeners.delete(onReady);
    };
  }, []);

  // Initialize YT.Player once and destroy cleanly on unmount (prevents ghost audio!)
  useEffect(() => {
    if (!videoId) {
      // Switched to a manual track without a YouTube URL — stop previous audio immediately
      shouldAutoPlayNextRef.current = false;
      loadedVideoIdRef.current = null;
      if (playerRef.current && playerReady) {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      queueMicrotask(() => {
        updatePlayState(false);
        setEmbedError(null);
        setCurrentTime(0);
        setDuration(0);
      });
      return;
    }

    if (!isApiLoaded || !mountNodeRef.current) return;

    if (playerRef.current) {
      if (!playerReady) return;
      if (loadedVideoIdRef.current !== videoId) {
        queueMicrotask(() => {
          setEmbedError(null);
          setCurrentTime(0);
          setDuration(0);
        });
        try {
          if (shouldAutoPlayNextRef.current) {
            playerRef.current.loadVideoById(videoId);
          } else {
            playerRef.current.cueVideoById(videoId);
            queueMicrotask(() => updatePlayState(false));
          }
          loadedVideoIdRef.current = videoId;
        } catch {
          // Retry on next ready/state cycle instead of falsely marking loaded
        }
      }
      return;
    }

    loadedVideoIdRef.current = videoId;
    const hostEl = document.createElement("div");
    mountNodeRef.current.innerHTML = "";
    mountNodeRef.current.appendChild(hostEl);

    try {
      playerRef.current = new window.YT!.Player(hostEl, {
        height: "200",
        width: "200",
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev: { target: YTPlayerInstance }) => {
            setPlayerReady(true);
            if (pendingPlayRef.current) {
              pendingPlayRef.current = false;
              try {
                ev.target.playVideo();
              } catch {
                // Handled by user retry
              }
            }
          },
          onStateChange: (event: { data: number }) => {
            if (event.data === 1 || event.data === 3) {
              if (playWatchdogRef.current) {
                clearTimeout(playWatchdogRef.current);
                playWatchdogRef.current = null;
              }
            }
            if (event.data === 1) {
              setEmbedError(null);
              updatePlayState(true);
            } else if (event.data === 2) {
              shouldAutoPlayNextRef.current = false;
              updatePlayState(false);
            } else if (event.data === 0) {
              updatePlayState(false);
              if (latestIndexRef.current < latestCountRef.current - 1) {
                shouldAutoPlayNextRef.current = true;
                onTrackChangeRef.current(latestIndexRef.current + 1);
              } else {
                shouldAutoPlayNextRef.current = false;
              }
            }
          },
          onError: (event: { data: number }) => {
            shouldAutoPlayNextRef.current = false;
            updatePlayState(false);
            if (event.data === 101 || event.data === 150) {
              setEmbedError("This song can’t play embedded here due to YouTube label restrictions.");
            } else {
              setEmbedError("Could not play this track right now.");
            }
          },
        },
      });
    } catch {
      loadedVideoIdRef.current = null;
      queueMicrotask(() => setEmbedError("Could not load the YouTube player."));
    }
  }, [isApiLoaded, playerReady, videoId, updatePlayState]);

  // Guaranteed unmount teardown — never leave ghost YouTube audio playing
  useEffect(() => {
    const mountEl = mountNodeRef.current;
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (playWatchdogRef.current) clearTimeout(playWatchdogRef.current);
      try {
        playerRef.current?.pauseVideo?.();
        playerRef.current?.destroy?.();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      loadedVideoIdRef.current = null;
      if (mountEl) mountEl.innerHTML = "";
      onPlaybackChangeRef.current?.(false);
    };
  }, []);

  // Poll playback progress while playing
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        if (playerRef.current && typeof playerRef.current.getCurrentTime === "function") {
          try {
            const cur = playerRef.current.getCurrentTime() || 0;
            const dur = playerRef.current.getDuration() || 0;
            setCurrentTime(cur);
            if (dur > 0) setDuration(dur);
          } catch {
            // ignore
          }
        }
      }, 250);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying]);

  const deckClick = () => {
    const sound = beginMaterialSound();
    sound("wax");
  };

  const togglePlay = () => {
    deckClick();
    if (!videoId) {
      setEmbedError("Add a valid YouTube link to play this track directly on the deck.");
      return;
    }
    if (!playerRef.current || !playerReady) {
      pendingPlayRef.current = true;
      setEmbedError(null);
      return;
    }

    try {
      if (isPlaying) {
        pendingPlayRef.current = false;
        shouldAutoPlayNextRef.current = false;
        if (playWatchdogRef.current) {
          clearTimeout(playWatchdogRef.current);
          playWatchdogRef.current = null;
        }
        playerRef.current.pauseVideo();
        updatePlayState(false);
      } else {
        setEmbedError(null);
        shouldAutoPlayNextRef.current = true;
        playerRef.current.playVideo();
        if (playWatchdogRef.current) clearTimeout(playWatchdogRef.current);
        playWatchdogRef.current = setTimeout(() => {
          playWatchdogRef.current = null;
          setEmbedError("Browser blocked background YouTube audio or this track restricts embeds. Tap Play again or open on YouTube.");
        }, 4500);
      }
    } catch {
      setEmbedError("Could not start playback. Try opening the track on YouTube.");
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (playerRef.current && typeof playerRef.current.seekTo === "function") {
      playerRef.current.seekTo(val, true);
    }
  };

  const toggleMute = () => {
    if (!playerRef.current) return;
    if (isMuted) {
      playerRef.current.unMute();
      setIsMuted(false);
    } else {
      playerRef.current.mute();
      setIsMuted(true);
    }
  };

  const handlePrev = () => {
    deckClick();
    if (currentTime > 3) {
      playerRef.current?.seekTo?.(0, true);
      setCurrentTime(0);
    } else if (currentIndex > 0) {
      shouldAutoPlayNextRef.current = isPlaying;
      onTrackChange(currentIndex - 1);
    }
  };

  const handleNext = () => {
    deckClick();
    if (currentIndex < tracks.length - 1) {
      shouldAutoPlayNextRef.current = isPlaying;
      onTrackChange(currentIndex + 1);
    }
  };

  useImperativeHandle(controlRef, () => ({
    togglePlay,
    prev: handlePrev,
    next: handleNext,
  }));

  if (!currentTrack) return null;

  const thumbUrl =
    currentTrack.thumbnail_url ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
  const safeYoutubeHref = sanitizeExternalUrl(currentTrack.youtube_url, videoId);
  const slotLabel = currentIndex < 3 ? `SIDE A · TRACK ${currentIndex + 1}` : `SIDE B · TRACK ${currentIndex - 2}`;

  return (
    <div
      className={`relative mx-auto rounded-[14px] border border-[#0E0D0E] text-[#F2EDE3] p-3.5 sm:p-4 select-none overflow-hidden ${className}`}
      style={{
        maxWidth: 560,
        width: "100%",
        background: "linear-gradient(180deg, #282628 0%, #1C1B1C 45%, #141314 100%)",
        boxShadow:
          "0 18px 38px -16px rgba(18, 4, 9, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.7)",
      }}
    >
      {/* 200x200 off-visual YouTube Iframe Mount (meets YouTube mobile/desktop minimum viewport policy so playVideo() isn't blocked) */}
      <div
        ref={mountNodeRef}
        className="pointer-events-none fixed bottom-0 right-0 w-[200px] h-[200px] opacity-[0.001] overflow-hidden"
        style={{ zIndex: -1 }}
        aria-hidden="true"
      />

      <div className="flex items-center gap-3.5">
        {/* Recessed Square Album Cover Window */}
        <div
          className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-[8px] overflow-hidden bg-[#100F10] flex-shrink-0 border border-black/80 flex items-center justify-center"
          style={{
            boxShadow:
              "inset 0 2px 6px rgba(0,0,0,0.8), 0 1px 0 rgba(255,255,255,0.08)",
          }}
        >
          {thumbUrl && !thumbFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={thumbUrl}
              src={thumbUrl}
              alt={currentTrack.title}
              onError={() => setThumbFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={22} className="text-[#FFAD3C]/80" />
          )}

          {isPlaying && (
            <div className="absolute inset-0 bg-black/45 flex items-end justify-center pb-2">
              <div className="flex items-end gap-[3px] h-3.5" aria-hidden="true">
                <span className="w-[3px] bg-[#FFAD3C] h-full origin-bottom motion-safe:animate-[pulse_0.65s_ease-in-out_infinite]" />
                <span className="w-[3px] bg-[#FFAD3C] h-3/4 origin-bottom motion-safe:animate-[pulse_0.48s_ease-in-out_infinite_0.15s]" />
                <span className="w-[3px] bg-[#FFAD3C] h-full origin-bottom motion-safe:animate-[pulse_0.55s_ease-in-out_infinite_0.28s]" />
                <span className="w-[3px] bg-[#FFAD3C] h-1/2 origin-bottom motion-safe:animate-[pulse_0.72s_ease-in-out_infinite_0.1s]" />
              </div>
            </div>
          )}
        </div>

        {/* Track Readout & Precision Scrubber Channel */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h4 className="font-heading font-semibold text-[#F6F1E9] text-sm sm:text-[15px] truncate leading-snug tracking-[-0.015em]">
                {currentTrack.title}
              </h4>
              {currentTrack.artist && currentTrack.artist.toLowerCase() !== "unknown artist" && (
                <p className="font-sans text-xs text-[#BEB6AC] truncate mt-0.5">
                  {currentTrack.artist}
                </p>
              )}
            </div>

            {safeYoutubeHref && (
              <a
                href={safeYoutubeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#A89F95] hover:text-[#FFAD3C] transition-colors p-1 shrink-0"
                title="Open on YouTube"
                aria-label="Open track on YouTube"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Recessed Linear Scrubber */}
          <div className="mt-2.5">
            <input
              type="range"
              aria-label="Track progress"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              onPointerDown={() => { isScrubbingRef.current = true; }}
              onPointerUp={() => { isScrubbingRef.current = false; }}
              onBlur={() => { isScrubbingRef.current = false; }}
              disabled={!playerReady || Boolean(embedError)}
              className="w-full h-1 bg-[#0C0B0C] rounded-sm appearance-none cursor-pointer accent-[#FFAD3C] focus-visible:outline-2 focus-visible:outline-[#FFAD3C] disabled:opacity-40"
            />
            <div className="flex items-center justify-between text-[10px] font-mono text-[#A89F95] tabular-nums mt-1.5 tracking-wider">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Honest Embed-Blocked / Playback Error Notice */}
      {embedError && (
        <div
          role="status"
          className="mt-3 rounded-[8px] bg-[#120F10] border border-[#FFAD3C]/25 px-3 py-2 flex items-center justify-between gap-3 text-xs text-[#E8D8C4]"
        >
          <span>{embedError}</span>
          {safeYoutubeHref && (
              <a
                href={safeYoutubeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#FFAD3C] hover:underline shrink-0"
            >
              <span>Open</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Tactile Transport Deck Strip */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/8">
        <div className="text-[10px] font-mono font-semibold text-[#9A9188] tracking-[0.12em] uppercase">
          {slotLabel}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0 && currentTime < 3}
            className="w-9 h-8 rounded-[6px] bg-[#222022] hover:bg-[#2C2A2C] active:translate-y-[1px] border border-black/70 text-[#E8E2D8] disabled:opacity-30 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer"
            title="Previous track"
            aria-label="Previous track"
          >
            <SkipBack className="w-3.5 h-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            className="w-12 h-8 rounded-[6px] bg-[#2C292A] hover:bg-[#363234] active:translate-y-[1px] border border-black/80 text-[#FFAD3C] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_4px_rgba(0,0,0,0.4)] transition-all cursor-pointer"
            title={isPlaying ? "Pause" : "Play"}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={currentIndex >= tracks.length - 1}
            className="w-9 h-8 rounded-[6px] bg-[#222022] hover:bg-[#2C2A2C] active:translate-y-[1px] border border-black/70 text-[#E8E2D8] disabled:opacity-30 transition-all flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer"
            title="Next track"
            aria-label="Next track"
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="w-8 h-8 rounded-[6px] bg-[#1F1E1F] hover:bg-[#2A282A] border border-black/60 text-[#B8AFA4] hover:text-[#F6F1E9] transition-colors flex items-center justify-center cursor-pointer"
          title={isMuted ? "Unmute" : "Mute"}
          aria-label={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}
