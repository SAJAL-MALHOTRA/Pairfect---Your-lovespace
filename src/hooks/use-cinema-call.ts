"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface UseCinemaCallOptions {
  roomId: string | null;
  clientId: string;
  enabled: boolean;
  onPresenceChange?: (voiceActive: boolean, videoActive: boolean) => void;
}

const FALLBACK_ICE: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 480 },
  height: { ideal: 360 },
  frameRate: { ideal: 24, max: 24 },
  facingMode: "user",
};

/**
 * Lightweight, opt-in P2P WebRTC voice + compact mini face-cam hook for Pairfect Cozy Cinema.
 * - Zero camera/mic/TURN requests or incoming remote media until user explicitly opts in.
 * - Single-audio-sink rule: remoteVideo is ALWAYS muted; remoteAudio plays remote voice (no echo).
 * - Seamless mid-call Voice <-> Face-Cam switching via addTrack/removeTrack + SDP renegotiation.
 * - Deduplicated PC initialization + glare-free Perfect Negotiation rollback.
 */
export function useCinemaCall({
  roomId,
  clientId,
  enabled,
  onPresenceChange,
}: UseCinemaCallOptions) {
  const [supabase] = useState(() => createClient());
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pcInitPromiseRef = useRef<Promise<RTCPeerConnection> | null>(null);
  const makingOfferRef = useRef(false);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [callMode, setCallMode] = useState<"off" | "voice" | "video">("off");
  const callModeRef = useRef<"off" | "voice" | "video">("off");
  const [micMuted, setMicMuted] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [remoteHasVideo, setRemoteHasVideo] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const [partnerVolume, setPartnerVolume] = useState(0.9);
  const [isConnecting, setIsConnecting] = useState(false);

  const partnerVolumeRef = useRef(partnerVolume);
  useEffect(() => {
    partnerVolumeRef.current = partnerVolume;
    if (remoteAudioRef.current) remoteAudioRef.current.volume = partnerVolume;
  }, [partnerVolume]);

  const onPresenceRef = useRef(onPresenceChange);
  useEffect(() => {
    onPresenceRef.current = onPresenceChange;
  }, [onPresenceChange]);

  const updateRemoteVideoPresence = useCallback(() => {
    const stream = remoteStreamRef.current;
    if (!stream) {
      setRemoteHasVideo(false);
      return;
    }
    const liveVid = stream
      .getVideoTracks()
      .some((t) => t.readyState === "live" && !t.muted);
    setRemoteHasVideo(liveVid);
  }, []);

  const cleanupPeer = useCallback(() => {
    pcInitPromiseRef.current = null;
    makingOfferRef.current = false;
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    pendingIceRef.current = [];
    remoteStreamRef.current = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;
    setRemoteConnected(false);
    setRemoteHasVideo(false);
  }, []);

  const stopLocalMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
  }, []);

  const leaveCall = useCallback(() => {
    stopLocalMedia();
    cleanupPeer();
    callModeRef.current = "off";
    setCallMode("off");
    setMicMuted(false);
    setIsConnecting(false);
    setCallError(null);
    onPresenceRef.current?.(false, false);
    void channelRef.current?.send({
      type: "broadcast",
      event: "call-leave",
      payload: { from: clientId },
    });
  }, [cleanupPeer, clientId, stopLocalMedia]);

  const fetchIceServers = useCallback(async (): Promise<RTCIceServer[]> => {
    try {
      const res = await fetch("/api/cinema/turn", { cache: "no-store" });
      if (!res.ok) return FALLBACK_ICE;
      const data = await res.json();
      if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
        return data.iceServers as RTCIceServer[];
      }
    } catch {
      // Fallback to public STUN
    }
    return FALLBACK_ICE;
  }, []);

  // Deduplicated PC creation (prevents concurrent calls from leaking duplicate RTCPeerConnections)
  const ensurePeerConnection = useCallback(async (): Promise<RTCPeerConnection> => {
    if (pcRef.current) return pcRef.current;
    if (pcInitPromiseRef.current) return pcInitPromiseRef.current;

    const initPromise = (async () => {
      const iceServers = await fetchIceServers();
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      pc.ontrack = (event) => {
        const tracks = event.streams[0]?.getTracks() ?? (event.track ? [event.track] : []);
        tracks.forEach((track) => {
          if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
            remoteStream.addTrack(track);
          }
          track.onended = () => {
            remoteStream.removeTrack(track);
            updateRemoteVideoPresence();
          };
          track.onmute = () => {
            updateRemoteVideoPresence();
          };
          track.onunmute = () => {
            updateRemoteVideoPresence();
          };
        });

        updateRemoteVideoPresence();
        setRemoteConnected(true);

        // Video bubble is ALWAYS muted so remoteAudioRef is the single audio sink (no double-voice echo)
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
          remoteVideoRef.current.muted = true;
          void remoteVideoRef.current.play().catch(() => {});
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.volume = partnerVolumeRef.current;
          void remoteAudioRef.current.play().catch(() => {});
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void channelRef.current?.send({
            type: "broadcast",
            event: "rtc-ice",
            payload: { from: clientId, candidate: event.candidate.toJSON() },
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          setRemoteConnected(true);
          setIsConnecting(false);
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          setRemoteConnected(false);
        }
      };

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      return pc;
    })();

    pcInitPromiseRef.current = initPromise;
    try {
      return await initPromise;
    } finally {
      if (pcInitPromiseRef.current === initPromise) {
        pcInitPromiseRef.current = null;
      }
    }
  }, [clientId, fetchIceServers, updateRemoteVideoPresence]);

  const createAndSendOffer = useCallback(async () => {
    const pc = await ensurePeerConnection();
    if (makingOfferRef.current) return;
    makingOfferRef.current = true;
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      if (pc.signalingState !== "stable") return;
      await pc.setLocalDescription(offer);
      await channelRef.current?.send({
        type: "broadcast",
        event: "rtc-offer",
        payload: { from: clientId, sdp: pc.localDescription },
      });
    } finally {
      makingOfferRef.current = false;
    }
  }, [clientId, ensurePeerConnection]);

  // Signaling channel (stable deps — never torn down by volume slider)
  useEffect(() => {
    if (!enabled || !roomId) return;

    const channel = supabase.channel(`pairfect-cinema-call-${roomId}`, {
      config: { broadcast: { self: false } },
    });
    channelRef.current = channel;

    channel
      .on("broadcast", { event: "call-ready" }, async ({ payload }: { payload?: Record<string, unknown> }) => {
        const from = typeof payload?.from === "string" ? payload.from : null;
        if (!from || from === clientId) return;
        // Never negotiate unless this device explicitly opted into Voice or Face-Cam
        if (callModeRef.current === "off" || !localStreamRef.current) return;

        if (clientId > from) {
          // Impolite peer (higher clientId) is the sole offer initiator — zero glare!
          try {
            await createAndSendOffer();
          } catch {
            // Peer will retry cleanly
          }
        } else {
          // Polite peer acknowledges readiness so the impolite peer initiates cleanly
          void channel.send({
            type: "broadcast",
            event: "call-ready-ack",
            payload: { from: clientId },
          });
        }
      })
      .on("broadcast", { event: "call-ready-ack" }, async ({ payload }: { payload?: Record<string, unknown> }) => {
        const from = typeof payload?.from === "string" ? payload.from : null;
        if (!from || from === clientId) return;
        if (callModeRef.current === "off" || !localStreamRef.current) return;
        if (clientId > from) {
          try {
            await createAndSendOffer();
          } catch {
            // Retry on next event
          }
        }
      })
      .on("broadcast", { event: "rtc-offer" }, async ({ payload }: { payload?: Record<string, unknown> }) => {
        const from = typeof payload?.from === "string" ? payload.from : null;
        const sdp = payload?.sdp as RTCSessionDescriptionInit | undefined;
        if (!from || from === clientId || !sdp) return;
        // Strict opt-in guard: never answer offers or play remote audio/video if user hasn't joined the call!
        if (callModeRef.current === "off" || !localStreamRef.current) return;

        try {
          const pc = await ensurePeerConnection();
          const isPolite = clientId < from;
          const offerCollision = makingOfferRef.current || pc.signalingState !== "stable";

          if (offerCollision) {
            if (!isPolite) return;
            if (pc.signalingState !== "stable") {
              await pc.setLocalDescription({ type: "rollback" });
            }
          }

          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          for (const ice of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
          }
          pendingIceRef.current = [];

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await channel.send({
            type: "broadcast",
            event: "rtc-answer",
            payload: { from: clientId, sdp: pc.localDescription },
          });
          updateRemoteVideoPresence();
        } catch {
          // Ignore stale or superseded offers
        }
      })
      .on("broadcast", { event: "rtc-answer" }, async ({ payload }: { payload?: Record<string, unknown> }) => {
        const from = typeof payload?.from === "string" ? payload.from : null;
        const sdp = payload?.sdp as RTCSessionDescriptionInit | undefined;
        if (!from || from === clientId || !sdp) return;
        if (callModeRef.current === "off") return;
        const pc = pcRef.current;
        if (!pc || pc.signalingState !== "have-local-offer") return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdp));
          for (const ice of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(ice)).catch(() => {});
          }
          pendingIceRef.current = [];
          updateRemoteVideoPresence();
        } catch {
          // Ignore stale answer
        }
      })
      .on("broadcast", { event: "rtc-ice" }, async ({ payload }: { payload?: Record<string, unknown> }) => {
        const from = typeof payload?.from === "string" ? payload.from : null;
        const candidate = payload?.candidate as RTCIceCandidateInit | undefined;
        if (!from || from === clientId || !candidate) return;
        if (callModeRef.current === "off") return;
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(candidate);
        }
      })
      .on("broadcast", { event: "call-leave" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        if (payload?.from === clientId) return;
        cleanupPeer();
      })
      .subscribe();

    return () => {
      channelRef.current = null;
      callModeRef.current = "off";
      stopLocalMedia();
      cleanupPeer();
      void supabase.removeChannel(channel);
    };
  }, [
    cleanupPeer,
    clientId,
    createAndSendOffer,
    enabled,
    ensurePeerConnection,
    roomId,
    stopLocalMedia,
    supabase,
    updateRemoteVideoPresence,
  ]);

  const startCall = useCallback(
    async (mode: "voice" | "video") => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCallError("Camera/microphone access isn't available in this browser.");
        return;
      }

      setCallError(null);
      setIsConnecting(true);

      try {
        // Acquire new media BEFORE tearing down any existing session so denied permissions don't drop active voice
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: mode === "video" ? VIDEO_CONSTRAINTS : false,
        });

        stopLocalMedia();
        cleanupPeer();

        localStreamRef.current = stream;
        if (localVideoRef.current && mode === "video") {
          localVideoRef.current.srcObject = stream;
          void localVideoRef.current.play().catch(() => {});
        }

        callModeRef.current = mode;
        setCallMode(mode);
        setMicMuted(false);
        onPresenceRef.current?.(true, mode === "video");

        await ensurePeerConnection();
        await channelRef.current?.send({
          type: "broadcast",
          event: "call-ready",
          payload: { from: clientId, mode },
        });
      } catch (err) {
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Permission denied — allow microphone/camera access in your browser."
            : "Couldn't start voice or face-cam. Check your device permissions.";
        setCallError(msg);
        if (!localStreamRef.current) {
          callModeRef.current = "off";
          setCallMode("off");
          onPresenceRef.current?.(false, false);
        }
      } finally {
        setIsConnecting(false);
      }
    },
    [cleanupPeer, clientId, ensurePeerConnection, stopLocalMedia]
  );

  // Seamless mid-call Voice <-> Face-Cam switching without dropping the call
  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream || callModeRef.current === "off") return;
    setCallError(null);

    if (callModeRef.current === "video") {
      const pc = pcRef.current;
      if (pc) {
        pc.getSenders()
          .filter((s) => s.track?.kind === "video")
          .forEach((sender) => {
            try {
              pc.removeTrack(sender);
            } catch {}
          });
      }
      stream.getVideoTracks().forEach((track) => {
        track.stop();
        stream.removeTrack(track);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      callModeRef.current = "voice";
      setCallMode("voice");
      onPresenceRef.current?.(true, false);
      if (pcRef.current) {
        await createAndSendOffer().catch(() => {});
      }
      return;
    }

    // Switching Voice -> Face-Cam: acquire camera first so denial preserves voice call
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCallError("Camera access isn't available in this browser.");
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: VIDEO_CONSTRAINTS });
      const videoTrack = camStream.getVideoTracks()[0];
      if (!videoTrack) return;

      stream.addTrack(videoTrack);
      const pc = await ensurePeerConnection();
      pc.addTrack(videoTrack, stream);

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        void localVideoRef.current.play().catch(() => {});
      }
      callModeRef.current = "video";
      setCallMode("video");
      onPresenceRef.current?.(true, true);
      await createAndSendOffer().catch(() => {});
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Camera permission denied — voice call stayed connected."
          : "Couldn't open your camera — voice call stayed connected.";
      setCallError(msg);
    }
  }, [createAndSendOffer, ensurePeerConnection]);

  const toggleMicMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  }, [micMuted]);

  const attachLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    if (el && localStreamRef.current) {
      el.srcObject = localStreamRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  // Video element is ALWAYS muted — remoteAudioRef is the single audio sink
  const attachRemoteVideo = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
      el.muted = true;
      void el.play().catch(() => {});
    }
  }, []);

  const attachRemoteAudio = useCallback((el: HTMLAudioElement | null) => {
    remoteAudioRef.current = el;
    if (el && remoteStreamRef.current) {
      el.srcObject = remoteStreamRef.current;
      el.volume = partnerVolumeRef.current;
      void el.play().catch(() => {});
    }
  }, []);

  return {
    callMode,
    micMuted,
    isConnecting,
    remoteConnected,
    remoteHasVideo,
    callError,
    partnerVolume,
    setPartnerVolume,
    startCall,
    leaveCall,
    toggleCamera,
    toggleMicMute,
    attachLocalVideo,
    attachRemoteVideo,
    attachRemoteAudio,
  };
}
