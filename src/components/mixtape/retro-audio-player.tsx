"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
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

interface RetroAudioPlayerProps {
  tracks: MixtapePlayerTrack[];
  currentIndex: number;
  onTrackChange: (index: number) => void;
  onPlaybackStateChange?: (isPlaying: boolean) => void;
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
  className = "",
}: RetroAudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const [isApiLoaded, setIsApiLoaded] = useState(false);

  const playerRef = useRef<YTPlayerInstance | null>(null);
  const mountNodeRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const shouldAutoPlayNextRef = useRef(false);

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

  // Load YouTube IFrame API script once
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.YT && window.YT.Player) {
      queueMicrotask(() => setIsApiLoaded(true));
      return;
    }

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }

    const prevHandler = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevHandler?.();
      setIsApiLoaded(true);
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
        height: "1",
        width: "1",
        videoId,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            setPlayerReady(true);
          },
          onStateChange: (event: { data: number }) => {
            if (event.data === 1) {
              setEmbedError(null);
              updatePlayState(true);
            } else if (event.data === 2) {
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
    if (!playerRef.current || !playerReady) return;

    try {
      if (isPlaying) {
        shouldAutoPlayNextRef.current = false;
        playerRef.current.pauseVideo();
        updatePlayState(false);
      } else {
        setEmbedError(null);
        shouldAutoPlayNextRef.current = true;
        playerRef.current.playVideo();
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

  if (!currentTrack) return null;

  const thumbUrl =
    currentTrack.thumbnail_url ||
    (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
  const slotLabel = currentIndex < 3 ? `SIDE A · TRACK ${currentIndex + 1}` : `SIDE B · TRACK ${currentIndex - 2}`;

  return (
    <div
      className={`relative mx-auto rounded-[24px] bg-white border border-[#F5CAD6] shadow-[0_14px_34px_-16px_rgba(180,62,99,0.18)] p-4 sm:p-5 select-none ${className}`}
      style={{ maxWidth: 460, width: "100%" }}
    >
      {/* Hidden YouTube Iframe Mount */}
      <div
        ref={mountNodeRef}
        className="absolute opacity-0 pointer-events-none -z-50 w-1 h-1 overflow-hidden"
        aria-hidden="true"
      />

      <div className="flex items-center gap-4">
        {/* Track Thumbnail */}
        <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden bg-[#FFF4F7] flex-shrink-0 border border-[#F5CAD6] shadow-2xs flex items-center justify-center">
          {thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrl}
              alt={currentTrack.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <PikaIcon icon={MusicBeamNoteDuoStrokeIcon} size={24} className="text-[#E8527D]" />
          )}

          {isPlaying && (
            <div className="absolute inset-0 bg-[#24141E]/35 flex items-center justify-center">
              <div className="flex items-end gap-1 h-4">
                <span className="w-1 bg-white rounded-full animate-bounce [animation-delay:0.1s]" style={{ height: "60%" }} />
                <span className="w-1 bg-white rounded-full animate-bounce [animation-delay:0.3s]" style={{ height: "100%" }} />
                <span className="w-1 bg-white rounded-full animate-bounce [animation-delay:0.2s]" style={{ height: "80%" }} />
              </div>
            </div>
          )}
        </div>

        {/* Track Details & Scrubber */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h4 className="font-heading font-bold text-[#24141E] text-sm sm:text-base truncate leading-snug">
                {currentTrack.title}
              </h4>
              {currentTrack.artist && currentTrack.artist.toLowerCase() !== "unknown artist" && (
                <p className="font-sans text-xs text-[#6E495B] truncate mt-0.5">
                  {currentTrack.artist}
                </p>
              )}
            </div>

            {currentTrack.youtube_url && (
              <a
                href={currentTrack.youtube_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8C6878] hover:text-[#E8527D] transition-colors p-1 shrink-0"
                title="Open on YouTube"
                aria-label="Open track on YouTube"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Scrubber Bar */}
          <div className="mt-3">
            <input
              type="range"
              aria-label="Track progress"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              disabled={!playerReady || Boolean(embedError)}
              className="w-full h-1.5 bg-[#FFE4EC] rounded-lg appearance-none cursor-pointer accent-[#E8527D] focus:outline-none disabled:opacity-45"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#8C6878] tabular-nums mt-1">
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
          className="mt-3 rounded-xl bg-[#FFF6F9] border border-[#F5CAD6] px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-[#6E495B]"
        >
          <span>{embedError}</span>
          {currentTrack.youtube_url && (
            <a
              href={currentTrack.youtube_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#C93563] hover:underline shrink-0"
            >
              <span>Open</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Control Buttons */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#F5CAD6]/70">
        <div className="text-[10px] font-mono font-semibold text-[#8C6878] tracking-wide">
          {slotLabel}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0 && currentTime < 3}
            className="p-2 text-[#573846] hover:text-[#24141E] disabled:opacity-30 transition-colors rounded-full hover:bg-[#FFF4F7] cursor-pointer"
            title="Previous track"
            aria-label="Previous track"
          >
            <SkipBack className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            className="w-11 h-11 rounded-full bg-gradient-to-b from-[#EC5884] to-[#D43B68] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(212,59,104,0.55)] transition-transform active:scale-95 cursor-pointer"
            title={isPlaying ? "Pause" : "Play"}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
            ) : (
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={currentIndex >= tracks.length - 1}
            className="p-2 text-[#573846] hover:text-[#24141E] disabled:opacity-30 transition-colors rounded-full hover:bg-[#FFF4F7] cursor-pointer"
            title="Next track"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="p-2 text-[#8C6878] hover:text-[#24141E] transition-colors rounded-full hover:bg-[#FFF4F7] cursor-pointer"
          title={isMuted ? "Unmute" : "Mute"}
          aria-label={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
