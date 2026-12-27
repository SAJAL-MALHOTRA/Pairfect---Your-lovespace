"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  AlertCircle,
  Film,
  Loader2,
} from "lucide-react";
import type {
  CinemaActivityWhisper,
  CinemaPlaybackAnchor,
  CinemaReactionEvent,
  CinemaReactionType,
} from "@/lib/cinema/types";
import { formatCinemaTime, projectMediaTime } from "@/lib/cinema/types";

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  destroy: () => void;
}

interface CinemaYTNamespace {
  Player: new (
    element: HTMLElement | string,
    config: {
      videoId?: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

interface CinemaYTGlobal {
  YT?: CinemaYTNamespace;
  onYouTubeIframeAPIReady?: () => void;
}

function getYTWindow(): CinemaYTGlobal | null {
  if (typeof window === "undefined") return null;
  return window as unknown as CinemaYTGlobal;
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  const win = getYTWindow();
  if (!win) return Promise.resolve();
  if (win.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        ytApiPromise = null;
        reject(new Error("YouTube player script timed out"));
      }
    }, 10000);

    const finish = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timeoutId);
        resolve();
      }
    };

    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      finish();
    };
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeoutId);
          ytApiPromise = null;
          reject(new Error("YouTube player script failed to load"));
        }
      };
      document.head.appendChild(script);
    } else if (win.YT?.Player) {
      finish();
    }
  });
  return ytApiPromise;
}

const REACTION_GLYPHS: Record<CinemaReactionType, { label: string; glyph: string }> = {
  heart: { label: "Love", glyph: "💖" },
  popcorn: { label: "Popcorn", glyph: "🍿" },
  laugh: { label: "Laugh", glyph: "😂" },
  cry: { label: "Tears", glyph: "🥹" },
  clap: { label: "Clap", glyph: "👏" },
};

function describeYouTubeError(code: number): { title: string; body: string } {
  if (code === 101 || code === 150) {
    return {
      title: "This video disabled embedding",
      body: "The uploader blocked playback outside YouTube. Pick another link or one of the Cozy Picks instead.",
    };
  }
  if (code === 100) {
    return {
      title: "Video unavailable or private",
      body: "This YouTube video was removed or marked private. Try another link from the lounge.",
    };
  }
  return {
    title: "Couldn't play this video",
    body: `YouTube returned playback error ${code}. Try reloading or picking another link.`,
  };
}

export interface CinemaPlayerProps {
  anchor: CinemaPlaybackAnchor;
  isLeader: boolean;
  serverNow: () => number;
  bufferingPartnerName: string | null;
  reactions: CinemaReactionEvent[];
  whispers: CinemaActivityWhisper[];
  handSqueezePulse: { from: string; ts: number; isSelf?: boolean } | null;
  localFileUrl: string | null;
  localFileName: string | null;
  localFileSize?: number | null;
  dimLights: boolean;
  onPlayAt: (time: number, silent?: boolean) => void;
  onPauseAt: (time: number) => void;
  onSeekTo: (time: number) => void;
  onBufferingChange: (isBuffering: boolean) => void;
  onVideoEnded: (endTime?: number) => void;
  isPartnerSeated?: boolean;
  onRequestResync?: () => void;
  onPickLocalFile: (file: File) => void;
  onOpenLibrary: () => void;
  // Face-cam PiP overlay props
  callMode: "off" | "voice" | "video";
  remoteHasVideo: boolean;
  partnerName: string;
  myName: string;
  attachLocalVideo: (el: HTMLVideoElement | null) => void;
  attachRemoteVideo: (el: HTMLVideoElement | null) => void;
}

export function CinemaPlayer({
  anchor,
  isLeader,
  serverNow,
  bufferingPartnerName,
  reactions,
  whispers,
  handSqueezePulse,
  localFileUrl,
  localFileName,
  localFileSize,
  dimLights,
  onPlayAt,
  onPauseAt,
  onSeekTo,
  onBufferingChange,
  onVideoEnded,
  isPartnerSeated = false,
  onRequestResync,
  onPickLocalFile,
  onOpenLibrary,
  callMode,
  remoteHasVideo,
  partnerName,
  myName,
  attachLocalVideo,
  attachRemoteVideo,
}: CinemaPlayerProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pointerScrubbingRef = useRef(false);
  const fsHideTimerRef = useRef<number | null>(null);

  const suppressRemoteEchoUntilRef = useRef<number>(0);
  const lastLoadedYtIdRef = useRef<string | null>(null);
  const localBufferingRef = useRef<boolean>(false);
  const prevBufferingPartnerRef = useRef<string | null>(null);

  const [ytReady, setYtReady] = useState(false);
  const ytReadyRef = useRef(false);
  const [ytErrorCode, setYtErrorCode] = useState<number | null>(null);
  const ytErrorCodeRef = useRef<number | null>(null);
  const [ytApiFailed, setYtApiFailed] = useState(false);
  const [directError, setDirectError] = useState<string | null>(null);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);
  const [movieVolume, setMovieVolume] = useState(0.85);
  const [movieMuted, setMovieMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsControlsVisible, setFsControlsVisible] = useState(true);
  const [pipCollapsed, setPipCollapsed] = useState(false);
  const [driftStatus, setDriftStatus] = useState<"synced" | "nudging">("synced");

  const currentTimeRef = useRef(0);
  const movieVolumeRef = useRef(movieVolume);
  const movieMutedRef = useRef(movieMuted);
  useEffect(() => {
    movieVolumeRef.current = movieVolume;
    movieMutedRef.current = movieMuted;
  }, [movieVolume, movieMuted]);

  const anchorRef = useRef(anchor);
  useEffect(() => {
    anchorRef.current = anchor;
  }, [anchor]);

  const onPlayAtRef = useRef(onPlayAt);
  const onPauseAtRef = useRef(onPauseAt);
  const onBufferingRef = useRef(onBufferingChange);
  const onEndedRef = useRef(onVideoEnded);
  useEffect(() => {
    onPlayAtRef.current = onPlayAt;
    onPauseAtRef.current = onPauseAt;
    onBufferingRef.current = onBufferingChange;
    onEndedRef.current = onVideoEnded;
  }, [onPlayAt, onPauseAt, onBufferingChange, onVideoEnded]);

  const markProgrammaticSync = useCallback((ms = 950) => {
    suppressRemoteEchoUntilRef.current = Date.now() + ms;
  }, []);

  const isSuppressed = () => Date.now() < suppressRemoteEchoUntilRef.current;

  const source = anchor.source;
  const sourceKey =
    source?.kind === "youtube"
      ? `yt:${source.videoId}`
      : source?.kind === "direct"
      ? `dir:${source.url}`
      : source?.kind === "local"
      ? `loc:${source.fileName}:${source.fileSize ?? 0}`
      : "";
  const isYouTube = source?.kind === "youtube";
  const isHtmlVideo = source?.kind === "direct" || (source?.kind === "local" && Boolean(localFileUrl));
  const needsPartnerLocalFile = source?.kind === "local" && !localFileUrl;
  const htmlVideoSrc = source?.kind === "direct" ? source.url : source?.kind === "local" ? localFileUrl : null;
  const youtubeVideoId = source?.kind === "youtube" ? source.videoId : null;
  const localFileMismatched =
    source?.kind === "local" &&
    Boolean(localFileName) &&
    (localFileName !== source.fileName ||
      (Boolean(source.fileSize) && Boolean(localFileSize) && localFileSize !== source.fileSize));

  // Clear local buffering & transient errors cleanly whenever source changes
  useEffect(() => {
    localBufferingRef.current = false;
    onBufferingRef.current(false);
    const rafId = window.requestAnimationFrame(() => {
      setDirectError(null);
      setYtApiFailed(false);
      setDuration(0);
      setCurrentTime(0);
      currentTimeRef.current = 0;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [sourceKey]);

  // Track fullscreen changes cleanly + reveal controls on enter
  useEffect(() => {
    const onFs = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      setFsControlsVisible(true);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const revealFullscreenControls = useCallback(() => {
    if (!isFullscreen) return;
    setFsControlsVisible(true);
    if (fsHideTimerRef.current !== null) {
      window.clearTimeout(fsHideTimerRef.current);
    }
    fsHideTimerRef.current = window.setTimeout(() => {
      setFsControlsVisible(false);
    }, 3000);
  }, [isFullscreen]);

  // Clean up pointer scrubbing if pointer released outside slider
  useEffect(() => {
    const onWindowPointerUp = () => {
      if (pointerScrubbingRef.current) {
        pointerScrubbingRef.current = false;
        setIsScrubbing(false);
      }
    };
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);
    return () => {
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
    };
  }, []);

  // Initialize / update YouTube IFrame player
  useEffect(() => {
    if (!isYouTube || !youtubeVideoId) {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
        lastLoadedYtIdRef.current = null;
        ytReadyRef.current = false;
      }
      return;
    }

    let cancelled = false;
    void loadYouTubeIframeApi()
      .then(() => {
        const yt = getYTWindow()?.YT;
        if (cancelled || !ytMountRef.current || !yt?.Player) return;

        // Destroy and recreate if previous instance errored or never became ready (prevents bricked ytReady!)
        if (ytPlayerRef.current && (!ytReadyRef.current || ytErrorCodeRef.current !== null)) {
          try {
            ytPlayerRef.current.destroy();
          } catch {}
          ytPlayerRef.current = null;
          lastLoadedYtIdRef.current = null;
          ytReadyRef.current = false;
        }

        // Reuse healthy player when switching videos
        if (ytPlayerRef.current) {
          if (lastLoadedYtIdRef.current !== youtubeVideoId) {
            lastLoadedYtIdRef.current = youtubeVideoId;
            ytErrorCodeRef.current = null;
            setYtErrorCode(null);
            markProgrammaticSync(1200);
            const targetTime = projectMediaTime(anchorRef.current, serverNow());
            if (anchorRef.current.status === "playing") {
              ytPlayerRef.current.loadVideoById(youtubeVideoId, targetTime);
            } else {
              ytPlayerRef.current.cueVideoById(youtubeVideoId, targetTime);
            }
          }
          return;
        }

        ytMountRef.current.innerHTML = "";
        const holder = document.createElement("div");
        holder.className = "w-full h-full";
        ytMountRef.current.appendChild(holder);
        lastLoadedYtIdRef.current = youtubeVideoId;
        ytErrorCodeRef.current = null;
        ytReadyRef.current = false;
        setYtErrorCode(null);
        setYtReady(false);

        const startAt = Math.floor(projectMediaTime(anchorRef.current, serverNow()));
        ytPlayerRef.current = new yt.Player(holder, {
          videoId: youtubeVideoId,
          host: "https://www.youtube.com",
          playerVars: {
            autoplay: anchorRef.current.status === "playing" ? 1 : 0,
            controls: 0,
            disablekb: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            start: startAt,
            origin: typeof window !== "undefined" ? window.location.origin : "",
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              ytReadyRef.current = true;
              setYtReady(true);
              e.target.setVolume(Math.round(movieVolumeRef.current * 100));
              if (movieMutedRef.current) e.target.mute();
              else e.target.unMute();
              const dur = e.target.getDuration?.() || 0;
              if (dur > 0) setDuration(dur);

              const expected = projectMediaTime(anchorRef.current, serverNow());
              markProgrammaticSync(1100);
              if (expected > 1) e.target.seekTo(expected, true);
              if (anchorRef.current.status === "playing") {
                e.target.playVideo();
              } else {
                e.target.pauseVideo();
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const YTState = getYTWindow()?.YT?.PlayerState;
              if (!YTState) return;
              const dur = e.target.getDuration?.() || 0;
              if (dur > 0) setDuration(dur);

              if (e.data === YTState.BUFFERING) {
                localBufferingRef.current = true;
                onBufferingRef.current(true);
              } else if (e.data === YTState.PLAYING) {
                localBufferingRef.current = false;
                onBufferingRef.current(false);
                if (e.target.isMuted?.() && !movieMutedRef.current) {
                  setNeedsAudioUnlock(true);
                }
                // YouTube iframe is pointer-events-none with controls=0: never let delayed seekTo/buffer
                // transitions phantom-unpause a paused room — enforce the authoritative paused state!
                if (anchorRef.current.status !== "playing") {
                  e.target.pauseVideo();
                }
              } else if (e.data === YTState.PAUSED) {
                localBufferingRef.current = false;
                onBufferingRef.current(false);
              } else if (e.data === YTState.ENDED) {
                localBufferingRef.current = false;
                onBufferingRef.current(false);
                const endTime = e.target.getDuration?.() || currentTimeRef.current;
                onEndedRef.current(endTime);
              }
            },
            onError: (e) => {
              if (cancelled) return;
              localBufferingRef.current = false;
              onBufferingRef.current(false);
              ytErrorCodeRef.current = e.data;
              setYtErrorCode(e.data);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          localBufferingRef.current = false;
          onBufferingRef.current(false);
          setYtApiFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isYouTube, youtubeVideoId, markProgrammaticSync, serverNow]);

  // Destroy YouTube player & clear timers/buffering on unmount
  useEffect(() => {
    return () => {
      localBufferingRef.current = false;
      onBufferingRef.current(false);
      if (fsHideTimerRef.current !== null) {
        window.clearTimeout(fsHideTimerRef.current);
      }
      try {
        ytPlayerRef.current?.destroy();
      } catch {}
      ytPlayerRef.current = null;
    };
  }, []);

  // Reconcile incoming authoritative anchor into YouTube or HTML5 player
  const applyAnchorToPlayer = useCallback(
    (forceSeek = false): "synced" | "nudging" | null => {
      const currentAnchor = anchorRef.current;
      if (!currentAnchor.source) return null;
      const expected = projectMediaTime(currentAnchor, serverNow());
      const shouldPlay = currentAnchor.status === "playing" && !bufferingPartnerName;
      let nextDrift: "synced" | "nudging" | null = null;

      if (currentAnchor.source.kind === "youtube" && ytPlayerRef.current && ytReady) {
        const player = ytPlayerRef.current;
        const localTime = player.getCurrentTime?.() || 0;
        const drift = expected - localTime;
        const absDrift = Math.abs(drift);

        markProgrammaticSync(950);
        // Pause FIRST before any seekTo so YouTube never resumes playback asynchronously on pause!
        if (!shouldPlay) {
          player.pauseVideo();
        }
        // Never seek while paused for a buffering partner — freeze at current spot so zero seconds are skipped!
        if (!bufferingPartnerName) {
          if (forceSeek || absDrift > 1.5) {
            player.setPlaybackRate(1);
            player.seekTo(expected, true);
            nextDrift = "synced";
          } else if (shouldPlay && absDrift >= 0.28) {
            player.setPlaybackRate(drift > 0 ? 1.05 : 0.95);
            nextDrift = "nudging";
          } else {
            player.setPlaybackRate(1);
            nextDrift = "synced";
          }
        } else {
          player.setPlaybackRate(1);
          nextDrift = "synced";
        }

        const state = player.getPlayerState?.();
        const YTState = getYTWindow()?.YT?.PlayerState;
        if (shouldPlay) {
          if (!YTState || (state !== YTState.PLAYING && state !== YTState.BUFFERING)) {
            player.playVideo();
          }
        } else {
          // Always enforce pause unconditionally after seekTo (cached getPlayerState lags behind postMessage)
          player.pauseVideo();
        }
      } else if (htmlVideoRef.current && isHtmlVideo) {
        const video = htmlVideoRef.current;
        const drift = expected - video.currentTime;
        const absDrift = Math.abs(drift);

        markProgrammaticSync(900);
        if (!bufferingPartnerName) {
          if (forceSeek || absDrift > 1.5) {
            video.playbackRate = 1;
            video.currentTime = expected;
            nextDrift = "synced";
          } else if (shouldPlay && absDrift >= 0.28) {
            video.playbackRate = drift > 0 ? 1.05 : 0.95;
            nextDrift = "nudging";
          } else {
            video.playbackRate = 1;
            nextDrift = "synced";
          }
        } else {
          video.playbackRate = 1;
          nextDrift = "synced";
        }

        if (shouldPlay && video.paused) {
          void video.play().catch(() => {
            video.muted = true;
            setNeedsAudioUnlock(true);
            void video.play().catch(() => {});
          });
        } else if (!shouldPlay && !video.paused) {
          video.pause();
        }
      }
      return nextDrift;
    },
    [bufferingPartnerName, isHtmlVideo, markProgrammaticSync, serverNow, ytReady]
  );

  // When a buffering partner finishes catching up, leader silently re-anchors playback at paused spot (zero skipped seconds!)
  useEffect(() => {
    const wasBuffering = prevBufferingPartnerRef.current;
    prevBufferingPartnerRef.current = bufferingPartnerName;
    if (wasBuffering && !bufferingPartnerName && isLeader && anchorRef.current.status === "playing") {
      const pausedSpot =
        isYouTube && ytPlayerRef.current && ytReady
          ? ytPlayerRef.current.getCurrentTime?.() || currentTimeRef.current
          : htmlVideoRef.current && isHtmlVideo
          ? htmlVideoRef.current.currentTime || currentTimeRef.current
          : currentTimeRef.current;
      onPlayAtRef.current(pausedSpot, true);
    }
  }, [bufferingPartnerName, isHtmlVideo, isLeader, isYouTube, ytReady]);

  // Sync whenever authoritative anchor changes or partner buffering toggles
  useEffect(() => {
    const nextDrift = applyAnchorToPlayer(false);
    if (!nextDrift) return;
    const rafId = window.requestAnimationFrame(() => setDriftStatus(nextDrift));
    return () => window.cancelAnimationFrame(rafId);
  }, [anchor, bufferingPartnerName, applyAnchorToPlayer]);

  // Smooth 500ms UI timeline tick + 2.5s drift check (skipped while anyone is buffering!)
  useEffect(() => {
    let tickCount = 0;
    const interval = window.setInterval(() => {
      tickCount++;
      if (!isScrubbing) {
        if (isYouTube && ytPlayerRef.current && ytReady) {
          const t = ytPlayerRef.current.getCurrentTime?.() || 0;
          const d = ytPlayerRef.current.getDuration?.() || 0;
          currentTimeRef.current = t;
          setCurrentTime(t);
          if (d > 0) setDuration(d);
        } else if (htmlVideoRef.current && isHtmlVideo) {
          const t = htmlVideoRef.current.currentTime || 0;
          currentTimeRef.current = t;
          setCurrentTime(t);
          if (Number.isFinite(htmlVideoRef.current.duration) && htmlVideoRef.current.duration > 0) {
            setDuration(htmlVideoRef.current.duration);
          }
        }
      }
      if (
        tickCount % 5 === 0 &&
        anchorRef.current.status === "playing" &&
        !bufferingPartnerName &&
        !localBufferingRef.current
      ) {
        const nextDrift = applyAnchorToPlayer(false);
        if (nextDrift) setDriftStatus(nextDrift);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [applyAnchorToPlayer, bufferingPartnerName, isHtmlVideo, isScrubbing, isYouTube, ytReady]);

  // Apply movie volume/mute changes
  useEffect(() => {
    if (ytPlayerRef.current && ytReady) {
      ytPlayerRef.current.setVolume(Math.round(movieVolume * 100));
      if (movieMuted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    }
    if (htmlVideoRef.current) {
      htmlVideoRef.current.volume = movieVolume;
      htmlVideoRef.current.muted = movieMuted;
    }
  }, [movieMuted, movieVolume, ytReady]);

  const getActiveMediaTime = () => {
    if (isYouTube && ytPlayerRef.current && ytReady) {
      return ytPlayerRef.current.getCurrentTime?.() || currentTime;
    }
    if (htmlVideoRef.current && isHtmlVideo) {
      return htmlVideoRef.current.currentTime || currentTime;
    }
    return currentTime;
  };

  const handleTogglePlay = () => {
    if (!source || needsPartnerLocalFile) return;
    setNeedsAudioUnlock(false);
    const t = getActiveMediaTime();
    if (anchor.status === "playing") {
      onPauseAt(t);
    } else {
      onPlayAt(t);
    }
  };

  const handleSkip = (deltaSeconds: number) => {
    if (!source || needsPartnerLocalFile) return;
    const base = getActiveMediaTime();
    const next = Math.max(0, duration > 0 ? Math.min(duration, base + deltaSeconds) : base + deltaSeconds);
    setCurrentTime(next);
    onSeekTo(next);
  };

  const handleUnlockAudio = () => {
    setNeedsAudioUnlock(false);
    setMovieMuted(false);
    if (ytPlayerRef.current && ytReady) {
      ytPlayerRef.current.unMute();
      ytPlayerRef.current.setVolume(Math.round(movieVolume * 100));
    }
    if (htmlVideoRef.current) {
      htmlVideoRef.current.muted = false;
      htmlVideoRef.current.volume = movieVolume;
    }
  };

  // iOS Safari safe fullscreen toggle
  const handleToggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    const stage = stageRef.current;
    if (stage?.requestFullscreen) {
      void stage.requestFullscreen().catch(() => {
        const videoWithWebkit = htmlVideoRef.current as
          | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
          | null;
        videoWithWebkit?.webkitEnterFullscreen?.();
      });
    } else {
      const videoWithWebkit = htmlVideoRef.current as
        | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
        | null;
      videoWithWebkit?.webkitEnterFullscreen?.();
    }
  };

  // Keyboard shortcuts (Space: play/pause, Left/Right: ±5s, M: mute, F: fullscreen)
  const shortcutHandlersRef = useRef({
    togglePlay: () => {},
    skip: (delta: number) => {
      void delta;
    },
    toggleMute: () => {},
    toggleFs: () => {},
  });

  useEffect(() => {
    shortcutHandlersRef.current = {
      togglePlay: () => {
        if (!source || needsPartnerLocalFile) return;
        setNeedsAudioUnlock(false);
        const t =
          isYouTube && ytPlayerRef.current && ytReady
            ? ytPlayerRef.current.getCurrentTime?.() || currentTime
            : htmlVideoRef.current && isHtmlVideo
            ? htmlVideoRef.current.currentTime || currentTime
            : currentTime;
        if (anchorRef.current.status === "playing") onPauseAtRef.current(t);
        else onPlayAtRef.current(t);
      },
      skip: (delta: number) => {
        if (!source || needsPartnerLocalFile) return;
        const base =
          isYouTube && ytPlayerRef.current && ytReady
            ? ytPlayerRef.current.getCurrentTime?.() || currentTime
            : htmlVideoRef.current && isHtmlVideo
            ? htmlVideoRef.current.currentTime || currentTime
            : currentTime;
        const next = Math.max(0, duration > 0 ? Math.min(duration, base + delta) : base + delta);
        setCurrentTime(next);
        onSeekTo(next);
      },
      toggleMute: () => setMovieMuted((m) => !m),
      toggleFs: () => {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
          return;
        }
        const stage = stageRef.current;
        if (stage?.requestFullscreen) {
          void stage.requestFullscreen().catch(() => {
            const videoWithWebkit = htmlVideoRef.current as
              | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
              | null;
            videoWithWebkit?.webkitEnterFullscreen?.();
          });
        }
      },
    };
  }, [currentTime, duration, isHtmlVideo, isYouTube, needsPartnerLocalFile, onSeekTo, source, ytReady]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const isInteractiveFocus =
        target &&
        (target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.getAttribute("role") === "tab");

      if (e.code === "Space") {
        if (isInteractiveFocus) return;
        e.preventDefault();
        shortcutHandlersRef.current.togglePlay();
      } else if (e.key === "ArrowLeft") {
        if (target?.getAttribute("role") === "tab") return;
        e.preventDefault();
        shortcutHandlersRef.current.skip(-5);
      } else if (e.key === "ArrowRight") {
        if (target?.getAttribute("role") === "tab") return;
        e.preventDefault();
        shortcutHandlersRef.current.skip(5);
      } else if (e.key === "m" || e.key === "M") {
        shortcutHandlersRef.current.toggleMute();
      } else if (e.key === "f" || e.key === "F") {
        shortcutHandlersRef.current.toggleFs();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const displayedTime = isScrubbing ? scrubValue : currentTime;
  const isPlaying = anchor.status === "playing";
  const showFaceCamPip = callMode === "video" || remoteHasVideo;
  const ytErrorInfo = ytErrorCode !== null ? describeYouTubeError(ytErrorCode) : null;

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Hidden local file input shared between partner prompt and mismatch quick-switch */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPickLocalFile(file);
        }}
      />

      {/* Main Screening Viewport */}
      <div
        ref={stageRef}
        onPointerMove={revealFullscreenControls}
        onTouchStart={revealFullscreenControls}
        className={`relative w-full aspect-video overflow-hidden bg-[#120D11] transition-[box-shadow,border-color] duration-500 ${
          isFullscreen
            ? "rounded-none border-0 h-full w-full"
            : `rounded-[26px] border ${
                handSqueezePulse
                  ? "border-[#FF7AA2] shadow-[0_0_0_3px_rgba(232,82,125,0.45),0_20px_60px_-15px_rgba(232,82,125,0.42)]"
                  : dimLights
                  ? "border-white/10 shadow-[0_24px_70px_-15px_rgba(232,82,125,0.22)]"
                  : "border-[#ECCAD5] shadow-[0_20px_54px_-20px_rgba(61,28,44,0.22)]"
              }`
        }`}
      >
        {/* Empty State (No video loaded yet) */}
        {!source && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 sm:p-6 text-center bg-gradient-to-b from-[#251921] via-[#1B1218] to-[#120C10] text-white">
            <div className="shrink-0 w-10 h-10 sm:w-14 sm:h-14 rounded-2xl bg-[#E8527D]/15 border border-[#E8527D]/30 flex items-center justify-center mb-2.5 sm:mb-4">
              <Film className="w-5 h-5 sm:w-7 sm:h-7 text-[#FF8FAB]" />
            </div>
            <h2 className="font-heading text-lg sm:text-2xl font-bold text-[#FFF7FA]">
              The projector is warmed up.
            </h2>
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm font-sans text-[#D8BDC9] max-w-md leading-relaxed">
              Paste a YouTube link, choose a Cozy Pick from the queue, or load a matching local movie file together.
            </p>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="mt-3.5 sm:mt-5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading text-xs sm:text-sm font-bold shadow-[0_10px_24px_-8px_rgba(232,82,125,0.6)] cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Pick something to watch
            </button>
          </div>
        )}

        {/* YouTube IFrame Engine */}
        {isYouTube && (
          <div className="absolute inset-0">
            <div ref={ytMountRef} className="w-full h-full pointer-events-none" />
            {/* Loading indicator before YT ready */}
            {!ytReady && ytErrorCode === null && !ytApiFailed && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#120D11]/60">
                <Loader2 className="w-7 h-7 text-[#FF8FAB] animate-spin" />
              </div>
            )}
            {/* Click surface to play/pause cleanly + centered paused play badge */}
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? "Pause movie" : "Play movie"}
              className="absolute inset-0 bg-transparent cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF8FAB]"
            >
              {ytReady && !isPlaying && ytErrorCode === null && !ytApiFailed && (
                <span className="w-14 h-14 rounded-full bg-[#120D11]/70 border border-white/20 backdrop-blur-md flex items-center justify-center shadow-xl transition-transform hover:scale-105">
                  <Play className="w-6 h-6 text-white fill-white ml-0.5" />
                </span>
              )}
            </button>
          </div>
        )}

        {/* YouTube Error / Script Load Failure Graceful Fallback Card */}
        {isYouTube && (ytErrorInfo || ytApiFailed) && source?.kind === "youtube" && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-5 sm:p-6 text-center bg-[#181116]/95 text-white">
            <AlertCircle className="w-8 h-8 text-[#FF8FAB] mb-2.5 shrink-0" />
            <h3 className="font-heading text-base sm:text-lg font-bold">
              {ytApiFailed ? "YouTube player couldn't load" : ytErrorInfo?.title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#D6BAC7] max-w-sm">
              {ytApiFailed
                ? "Your browser or network blocked the YouTube embed script. Try a local movie file or allow youtube.com."
                : ytErrorInfo?.body}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="px-4 py-2 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Choose another video
              </button>
              <a
                href={`https://www.youtube.com/watch?v=${source.videoId}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-sans font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* Local File Partner Prompt (When Partner loaded a local file and you need to select yours) */}
        {needsPartnerLocalFile && source?.kind === "local" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-5 sm:p-6 text-center bg-gradient-to-b from-[#251921] to-[#140D12] text-white">
            <div className="shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#E8527D]/20 border border-[#E8527D]/35 flex items-center justify-center mb-3">
              <FolderOpen className="w-5 h-5 sm:w-6 sm:h-6 text-[#FF8FAB]" />
            </div>
            <h3 className="font-heading text-base sm:text-xl font-bold">Select your matching local movie</h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[#D6BAC7] max-w-md leading-relaxed">
              Your partner loaded <span className="font-mono text-white font-semibold break-all">{source.fileName}</span>. Pick the same video file from your device — playback stays 100% local and synced.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 px-5 py-2.5 rounded-2xl bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading text-sm font-bold cursor-pointer inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Choose file from device</span>
            </button>
          </div>
        )}

        {/* HTML5 Direct / Local Video Engine */}
        {isHtmlVideo && htmlVideoSrc && (
          <div className="absolute inset-0 bg-black">
            <video
              ref={htmlVideoRef}
              src={htmlVideoSrc}
              playsInline
              onClick={handleTogglePlay}
              onLoadedMetadata={(e) => {
                setDirectError(null);
                if (Number.isFinite(e.currentTarget.duration)) {
                  setDuration(e.currentTarget.duration);
                }
                const nextDrift = applyAnchorToPlayer(true);
                if (nextDrift) setDriftStatus(nextDrift);
              }}
              onWaiting={() => {
                localBufferingRef.current = true;
                onBufferingChange(true);
              }}
              onPlaying={() => {
                localBufferingRef.current = false;
                onBufferingChange(false);
                if (!isSuppressed() && anchorRef.current.status !== "playing") {
                  onPlayAt(htmlVideoRef.current?.currentTime || 0);
                }
              }}
              onPause={() => {
                localBufferingRef.current = false;
                onBufferingChange(false);
                if (!isSuppressed() && anchorRef.current.status === "playing") {
                  onPauseAt(htmlVideoRef.current?.currentTime || 0);
                }
              }}
              onEnded={() => {
                localBufferingRef.current = false;
                onBufferingChange(false);
                const endTime = htmlVideoRef.current?.duration || currentTimeRef.current;
                onVideoEnded(Number.isFinite(endTime) ? endTime : currentTimeRef.current);
              }}
              onError={() => {
                localBufferingRef.current = false;
                onBufferingChange(false);
                setDirectError("This video couldn't play in your browser. Try a YouTube link or a standard MP4 file.");
              }}
              className="w-full h-full object-contain cursor-pointer"
            />
            {localFileMismatched && source?.kind === "local" && (
              <div className="absolute top-3 right-3 z-20 max-w-[calc(100%-1.5rem)] px-3 py-1.5 rounded-full bg-amber-950/90 border border-amber-400/40 text-amber-100 text-[11px] font-sans flex items-center gap-2 backdrop-blur-md shadow-md">
                <span className="truncate">
                  Different file ({localFileName})
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 px-2 py-0.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  Switch
                </button>
              </div>
            )}
            {directError && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-[#181116]/95 text-white">
                <AlertCircle className="w-8 h-8 text-[#FF8FAB] mb-2" />
                <p className="text-sm font-sans text-[#E7CFD9] max-w-sm">{directError}</p>
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#E8527D] text-white text-xs font-heading font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Choose another source
                </button>
              </div>
            )}
          </div>
        )}

        {/* Partner Buffering Coordination Pill */}
        <AnimatePresence>
          {bufferingPartnerName && source && (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-[#1E171C]/90 border border-[#F5CAD6]/30 text-[#FFF5F8] text-xs font-sans font-medium flex items-center gap-2 backdrop-blur-md shadow-lg whitespace-nowrap"
            >
              <Loader2 className="w-3.5 h-3.5 text-[#FF8FAB] animate-spin" />
              <span>Waiting for {bufferingPartnerName} to catch up…</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Explicit Tap-to-Unmute Banner (fixes silent autoplay traps) */}
        <AnimatePresence>
          {needsAudioUnlock && source && (
            <motion.button
              type="button"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
              onClick={handleUnlockAudio}
              className="absolute top-4 right-4 z-30 px-3.5 py-2 rounded-full bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold flex items-center gap-1.5 shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Tap to unmute cinema</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Warm Hand-Squeeze Pulse Banner */}
        <AnimatePresence>
          {handSqueezePulse && (
            <motion.div
              key={handSqueezePulse.ts}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              className="pointer-events-none absolute top-4 left-4 z-30 px-3.5 py-1.5 rounded-full bg-[#E8527D]/90 text-white text-xs font-sans font-semibold shadow-md backdrop-blur-xs"
            >
              {handSqueezePulse.isSelf
                ? "Squeezed their hand ♡"
                : `${handSqueezePulse.from} squeezed your hand ♡`}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Pairfect Reactions Layer (GPU transform/opacity only) */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-20">
          <AnimatePresence>
            {reactions.map((r) => (
              <motion.div
                key={r.id}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: 24, scale: 0.85 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: [0, 1, 1, 0], y: -155, scale: [0.9, 1.12, 1] }
                }
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0.6 : 2.3, ease: [0.23, 1, 0.32, 1] }}
                style={{ left: `${r.xPercent}%` }}
                className="absolute bottom-8 -translate-x-1/2 flex flex-col items-center"
              >
                <span className="text-2xl sm:text-3xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]">
                  {REACTION_GLYPHS[r.type]?.glyph ?? "💖"}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Soft Bottom-Left Activity Whispers */}
        <div className={`pointer-events-none absolute left-3 z-20 flex flex-col gap-1.5 max-w-[65%] ${isFullscreen ? "bottom-20" : "bottom-3"}`}>
          <AnimatePresence>
            {whispers.map((w) => (
              <motion.div
                key={w.id}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-[11px] font-sans text-white/95 w-fit"
              >
                {w.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Draggable Dual Face-Cam PiP Bubbles (Opt-in WebRTC video, collapsible) */}
        {showFaceCamPip && (
          <motion.div
            drag
            dragMomentum={!prefersReducedMotion}
            dragConstraints={stageRef}
            dragElastic={0.08}
            className={`touch-none absolute right-3 z-30 flex items-end gap-1.5 sm:gap-2 cursor-grab active:cursor-grabbing ${
              isFullscreen ? "bottom-20" : "bottom-3"
            }`}
          >
            {pipCollapsed ? (
              <button
                type="button"
                onClick={() => setPipCollapsed(false)}
                className="px-2.5 py-1.5 rounded-full bg-[#1E171C]/90 border border-[#FF8FAB]/50 text-[#FFF5F8] text-[10px] font-sans font-semibold shadow-lg cursor-pointer"
              >
                Show Cam
              </button>
            ) : (
              <>
                {remoteHasVideo && (
                  <div className="relative w-16 h-14 sm:w-28 sm:h-22 rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#FF8FAB] bg-[#1E171C] shadow-xl">
                    <video
                      ref={attachRemoteVideo}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-black/65 text-[9px] font-sans font-semibold text-white truncate max-w-full">
                      {partnerName}
                    </span>
                  </div>
                )}
                {callMode === "video" && (
                  <div className="relative w-14 h-12 sm:w-24 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden border-2 border-white/80 bg-[#1E171C] shadow-xl">
                    <video
                      ref={attachLocalVideo}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover -scale-x-100"
                    />
                    <span className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-black/65 text-[9px] font-sans font-semibold text-white truncate max-w-full">
                      {myName}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPipCollapsed(true)}
                  aria-label="Minimize face-cam"
                  title="Minimize face-cam"
                  className="w-6 h-6 rounded-full bg-black/70 hover:bg-black/90 text-white/90 text-[10px] font-bold flex items-center justify-center cursor-pointer border border-white/20"
                >
                  –
                </button>
              </>
            )}
          </motion.div>
        )}

        {/* Auto-hiding Fullscreen Transport Overlay (keeps playback & exit controls reachable in fullscreen) */}
        {isFullscreen && source && (
          <div
            className={`absolute inset-x-0 bottom-0 z-30 px-4 sm:px-6 pb-4 pt-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent transition-opacity duration-200 ${
              fsControlsVisible ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            <div className="flex items-center gap-3 mb-2">
              <span className="font-mono text-[11px] tabular-nums text-white/90 shrink-0">
                {formatCinemaTime(displayedTime)}
              </span>
              <input
                type="range"
                aria-label="Seek movie timeline in fullscreen"
                min={0}
                max={duration > 0 ? duration : 100}
                step={0.5}
                disabled={duration <= 0 || needsPartnerLocalFile}
                value={Math.min(displayedTime, duration > 0 ? duration : 100)}
                onPointerDown={() => {
                  pointerScrubbingRef.current = true;
                  setIsScrubbing(true);
                }}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setScrubValue(v);
                  setCurrentTime(v);
                  currentTimeRef.current = v;
                  if (!pointerScrubbingRef.current) onSeekTo(v);
                }}
                onPointerUp={(e) => {
                  pointerScrubbingRef.current = false;
                  setIsScrubbing(false);
                  onSeekTo(Number(e.currentTarget.value));
                }}
                onPointerCancel={() => {
                  pointerScrubbingRef.current = false;
                  setIsScrubbing(false);
                }}
                className="flex-1 h-7 accent-[#F29AB2] cursor-pointer"
              />
              <span className="font-mono text-[11px] tabular-nums text-white/90 shrink-0">
                {formatCinemaTime(duration)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? "Pause for both" : "Play for both"}
                  className="h-9 px-3.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSkip(-10)}
                  aria-label="Rewind 10 seconds"
                  className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSkip(10)}
                  aria-label="Forward 10 seconds"
                  className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMovieMuted((m) => !m)}
                  aria-label={movieMuted ? "Unmute movie" : "Mute movie"}
                  className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  {movieMuted || movieVolume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label="Exit fullscreen"
                  className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-sans font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                  <span>Exit</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Unified Cinema Transport Bar */}
      <div
        className={`rounded-2xl border p-3 sm:px-4 space-y-2 transition-colors duration-300 ${
          dimLights
            ? "bg-[#20171E] border-white/10 text-[#FFF5F8]"
            : "bg-white/95 border-[#F0D5DF] text-[#26161F] shadow-[0_12px_32px_-16px_rgba(61,28,44,0.12)]"
        }`}
      >
        {/* Scrubbing Timeline (44px vertical touch target) */}
        <div className="flex items-center gap-3">
          <span className={`font-mono text-[11px] tabular-nums shrink-0 ${dimLights ? "text-[#D9BCC9]" : "text-[#6B4E5D]"}`}>
            {formatCinemaTime(displayedTime)}
          </span>
          <div className="flex-1 flex items-center h-9">
            <input
              type="range"
              aria-label="Seek movie timeline"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.5}
              disabled={!source || duration <= 0 || needsPartnerLocalFile}
              value={Math.min(displayedTime, duration > 0 ? duration : 100)}
              onPointerDown={() => {
                pointerScrubbingRef.current = true;
                setIsScrubbing(true);
              }}
              onChange={(e) => {
                const v = Number(e.target.value);
                setScrubValue(v);
                setCurrentTime(v);
                currentTimeRef.current = v;
                if (!pointerScrubbingRef.current) onSeekTo(v);
              }}
              onPointerUp={(e) => {
                pointerScrubbingRef.current = false;
                setIsScrubbing(false);
                onSeekTo(Number(e.currentTarget.value));
              }}
              onPointerCancel={() => {
                pointerScrubbingRef.current = false;
                setIsScrubbing(false);
              }}
              className="w-full h-9 py-3 accent-[#F29AB2] cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] rounded"
            />
          </div>
          <span className={`font-mono text-[11px] tabular-nums shrink-0 ${dimLights ? "text-[#D9BCC9]" : "text-[#6B4E5D]"}`}>
            {formatCinemaTime(duration)}
          </span>
        </div>

        {/* Transport Controls Row (stays 1 clean row at 390px!) */}
        <div className="flex items-center justify-between gap-2">
          {/* Play / Skip controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!source || needsPartnerLocalFile}
              onClick={handleTogglePlay}
              aria-label={isPlaying ? "Pause for both" : "Play for both"}
              className="h-10 px-3.5 sm:px-4 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white font-heading text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] focus-visible:ring-offset-1"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{isPlaying ? "Pause" : "Play"}</span>
            </button>

            <button
              type="button"
              disabled={!source || needsPartnerLocalFile}
              onClick={() => handleSkip(-10)}
              aria-label="Rewind 10 seconds"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                dimLights
                  ? "border-white/12 bg-white/5 hover:bg-white/10 text-white"
                  : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F4E3EA] text-[#3D2432]"
              }`}
              title="Back 10s"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={!source || needsPartnerLocalFile}
              onClick={() => handleSkip(10)}
              aria-label="Forward 10 seconds"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                dimLights
                  ? "border-white/12 bg-white/5 hover:bg-white/10 text-white"
                  : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F4E3EA] text-[#3D2432]"
              }`}
              title="Forward 10s"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>

            {/* Re-sync button */}
            {source && (
              <button
                type="button"
                onClick={() => {
                  onRequestResync?.();
                  const nextDrift = applyAnchorToPlayer(true);
                  if (nextDrift) setDriftStatus(nextDrift);
                }}
                aria-label="Sync playback with partner"
                className={`h-10 px-2.5 rounded-xl border text-[11px] font-sans font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                  dimLights
                    ? "border-white/12 bg-white/5 hover:bg-white/10 text-[#E5C9D6]"
                    : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F4E3EA] text-[#5C3D4C]"
                }`}
                title={isPartnerSeated ? "Re-sync playback with partner" : "Waiting for partner in this room — tap to re-check"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${driftStatus === "nudging" ? "text-[#F29AB2]" : ""}`} />
                <span className="max-sm:hidden">
                  {!isPartnerSeated ? "Solo" : driftStatus === "nudging" ? "Aligning" : "Synced"}
                </span>
              </button>
            )}
          </div>

          {/* Right: Movie Volume (slider on sm+) + Fullscreen */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMovieMuted((m) => !m)}
              aria-label={movieMuted ? "Unmute movie" : "Mute movie"}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                dimLights
                  ? "border-white/12 bg-white/5 hover:bg-white/10 text-white"
                  : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F4E3EA] text-[#3D2432]"
              }`}
            >
              {movieMuted || movieVolume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              aria-label="Movie volume"
              min={0}
              max={1}
              step={0.05}
              value={movieMuted ? 0 : movieVolume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMovieVolume(v);
                if (v > 0 && movieMuted) setMovieMuted(false);
              }}
              className="hidden sm:block w-24 h-8 py-2.5 accent-[#F29AB2] cursor-pointer"
            />
            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F29AB2] ${
                dimLights
                  ? "border-white/12 bg-white/5 hover:bg-white/10 text-white"
                  : "border-[#EAD4DC] bg-[#FAF3F6] hover:bg-[#F4E3EA] text-[#3D2432]"
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
