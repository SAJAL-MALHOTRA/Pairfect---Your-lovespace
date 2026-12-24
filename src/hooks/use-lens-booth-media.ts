import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type CameraState = "off" | "waiting" | "ready" | "unavailable";
type ConnectionState = "waiting" | "connected" | "disconnected";
type Signal = {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

function getReadyCamera(video: HTMLVideoElement | null) {
  if (
    !video ||
    video.paused ||
    video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
    !video.videoWidth ||
    !(video.srcObject instanceof MediaStream)
  ) {
    return null;
  }

  return video.srcObject.getVideoTracks().some(
    (track) => track.readyState === "live" && track.enabled && !track.muted
  ) ? video : null;
}

export function useLensBoothMedia({
  roomId,
  displayName,
  captureOpen,
  onPartnerCapture,
}: {
  roomId: string | null;
  displayName: string;
  captureOpen: boolean;
  onPartnerCapture: (shotIndex?: number) => void;
}) {
  const [supabase] = useState(createClient);
  const displayNameRef = useRef(displayName);
  useEffect(() => { displayNameRef.current = displayName; }, [displayName]);
  const [cameraState, setCameraState] = useState<CameraState>("off");
  const [connectionState, setConnectionState] = useState<ConnectionState>("waiting");
  const [partnerCameraReady, setPartnerCameraReady] = useState(false);
  const [partnerReadyToCapture, setPartnerReadyToCapture] = useState(false);
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [microphoneState, setMicrophoneState] = useState<"off" | "waiting" | "on">("off");
  const [microphoneError, setMicrophoneError] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const microphoneRef = useRef<MediaStreamTrack | null>(null);
  const cameraRequest = useRef(0);
  const microphoneRequest = useRef(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const channelReadyRef = useRef(false);
  const participantIdRef = useRef<string | null>(null);
  const otherParticipantRef = useRef<string | null>(null);
  const peerRef = useRef<{
    pc: RTCPeerConnection;
    videoSender: RTCRtpSender | null;
    audioSender: RTCRtpSender | null;
  } | null>(null);

  // Duo keeps the call alive during printing. Reattach both streams when the viewfinder remounts.
  const attachLocal = useCallback((element: HTMLVideoElement | null) => {
    localVideoRef.current = element;
    if (element && localStreamRef.current) {
      element.srcObject = localStreamRef.current;
      void element.play().catch(() => {});
    }
  }, []);
  const attachRemote = useCallback((element: HTMLVideoElement | null) => {
    remoteVideoRef.current = element;
    if (element && remoteStreamRef.current) {
      element.srcObject = remoteStreamRef.current;
      void element.play().catch(() => {});
    }
  }, []);
  const getLocalCamera = useCallback(() => getReadyCamera(localVideoRef.current), []);
  const getPartnerCamera = useCallback(() => {
    if (!channelReadyRef.current || peerRef.current?.pc.connectionState !== "connected") return null;
    return getReadyCamera(remoteVideoRef.current);
  }, []);
  const updateLocalCamera = useCallback(() => {
    setCameraState((current) => getLocalCamera()
      ? "ready"
      : current === "unavailable" || current === "off" ? current : "waiting");
  }, [getLocalCamera]);
  const updatePartnerCamera = useCallback(() => {
    setPartnerCameraReady(Boolean(getPartnerCamera()));
  }, [getPartnerCamera]);

  const startCamera = useCallback(async () => {
    const requestId = ++cameraRequest.current;
    setCameraState("waiting");
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 800 } },
        audio: false,
      });
      if (requestId !== cameraRequest.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      track.addEventListener("mute", updateLocalCamera);
      track.addEventListener("unmute", updateLocalCamera);
      track.addEventListener("ended", () => {
        if (requestId !== cameraRequest.current) return;
        setCameraState("unavailable");
        setCameraError("Your camera disconnected. Reconnect it, then try again.");
      });
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        void localVideoRef.current.play().catch(() => {});
      }
      const sender = peerRef.current?.videoSender;
      if (sender) await sender.replaceTrack(track);
    } catch (error) {
      if (requestId !== cameraRequest.current) return;
      console.warn("Could not start the booth camera:", error);
      setCameraState("unavailable");
      setCameraError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Camera access is blocked. Allow it in your browser settings, then try again."
          : "Your camera is unavailable. Check that it’s connected and free to use, then try again."
      );
    }
  }, [updateLocalCamera]);

  const toggleMicrophone = useCallback(async () => {
    const requestId = ++microphoneRequest.current;
    setMicrophoneError(false);
    if (microphoneRef.current) {
      microphoneRef.current.stop();
      microphoneRef.current = null;
      await peerRef.current?.audioSender?.replaceTrack(null).catch(() => {});
      setMicrophoneState("off");
      return;
    }
    setMicrophoneState("waiting");
    let track: MediaStreamTrack | undefined;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      track = stream.getAudioTracks()[0];
      if (requestId !== microphoneRequest.current) {
        track.stop();
        return;
      }
      microphoneRef.current = track;
      await peerRef.current?.audioSender?.replaceTrack(track);
      if (requestId === microphoneRequest.current) setMicrophoneState("on");
    } catch {
      if (requestId !== microphoneRequest.current) return;
      track?.stop();
      microphoneRef.current = null;
      setMicrophoneState("off");
      setMicrophoneError(true);
    }
  }, []);

  const stopMedia = useCallback(() => {
    cameraRequest.current++;
    microphoneRequest.current++;
    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    microphoneRef.current?.stop();
    microphoneRef.current = null;
  }, []);

  useEffect(() => {
    if (!captureOpen) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setMicrophoneState("off");
      setMicrophoneError(false);
      setCameraState("off");
      setCameraError(null);
    });
    return () => {
      active = false;
      stopMedia();
    };
  }, [captureOpen, roomId, stopMedia]);

  useEffect(() => {
    if (!captureOpen || cameraState === "off") return;
    // Some mobile browsers make the first frame available between media events.
    const timer = window.setInterval(() => {
      updateLocalCamera();
      if (roomId) updatePartnerCamera();
    }, 300);
    return () => window.clearInterval(timer);
  }, [cameraState, captureOpen, roomId, updateLocalCamera, updatePartnerCamera]);

  useEffect(() => {
    if (!roomId || !captureOpen) return;

    participantIdRef.current ??= crypto.randomUUID();
    const participantId = participantIdRef.current;
    const attemptId = crypto.randomUUID();
    let disposed = false;
    let remoteAttempt: string | null = null;
    let offerStarted = false;
    let pendingCandidates: RTCIceCandidateInit[] = [];
    let remoteVideo: MediaStream | null = null;

    queueMicrotask(() => {
      if (!disposed) {
        setConnectionState("waiting");
        setPartnerCameraReady(false);
        setPartnerReadyToCapture(false);
      }
    });

    const channel: RealtimeChannel = supabase.channel(`booth-room-${roomId}`, {
      config: { broadcast: { self: false, ack: true } },
    });
    channelRef.current = channel;

    function sendSignal(to: string, signal: Signal) {
      void channel.send({ type: "broadcast", event: "signal", payload: { from: participantId, to, signal } });
    }

    function closePeer() {
      peerRef.current?.pc.close();
      peerRef.current = null;
      const remoteElement = remoteVideoRef.current;
      if (remoteElement && remoteElement.srcObject === remoteVideo) remoteElement.srcObject = null;
      remoteVideo = null;
      remoteStreamRef.current = null;
      pendingCandidates = [];
      offerStarted = false;
    }

    function getPeer(otherId: string) {
      if (peerRef.current) return peerRef.current.pc;

      const pc = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ],
      });
      // The answerer uses the transceivers from the incoming offer. Creating
      // another pair here can leave its camera attached to an unnegotiated sender.
      const isOfferer = participantId < otherId;
      const videoSender = isOfferer ? pc.addTransceiver("video", { direction: "sendrecv" }).sender : null;
      const audioSender = isOfferer ? pc.addTransceiver("audio", { direction: "sendrecv" }).sender : null;
      const remoteStream = new MediaStream();
      remoteVideo = remoteStream;
      remoteStreamRef.current = remoteStream;
      peerRef.current = { pc, videoSender, audioSender };

      const videoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (videoTrack && videoSender) void videoSender.replaceTrack(videoTrack).catch(() => {});
      if (microphoneRef.current && audioSender) {
        void audioSender.replaceTrack(microphoneRef.current).catch(() => {});
      }

      pc.onicecandidate = ({ candidate }) => {
        if (!disposed && candidate) sendSignal(otherId, { candidate: candidate.toJSON() });
      };
      pc.ontrack = ({ track }) => {
        if (disposed || peerRef.current?.pc !== pc) return;
        remoteStream.addTrack(track);
        const element = remoteVideoRef.current;
        if (element && element.srcObject !== remoteStream) {
          element.srcObject = remoteStream;
          void element.play().catch(() => {});
        }
        if (track.kind === "video") {
          track.addEventListener("mute", updatePartnerCamera);
          track.addEventListener("unmute", updatePartnerCamera);
          track.addEventListener("ended", updatePartnerCamera);
          updatePartnerCamera();
        }
      };
      pc.onconnectionstatechange = () => {
        if (disposed || peerRef.current?.pc !== pc) return;
        if (pc.connectionState === "connected") {
          setConnectionState("connected");
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          setConnectionState("disconnected");
        }
        updatePartnerCamera();
      };
      return pc;
    }

    function broadcastPresence(reply = false) {
      void channel.send({
        type: "broadcast",
        event: "peer_joined",
        payload: { id: participantId, name: displayNameRef.current, attemptId, reply },
      });
    }

    channel
      .on("broadcast", { event: "peer_joined" }, async ({ payload }) => {
        const otherId = payload?.id;
        if (
          disposed || typeof otherId !== "string" || otherId === participantId ||
          typeof payload.attemptId !== "string"
        ) return;
        if (otherParticipantRef.current && otherParticipantRef.current !== otherId) {
          const state = peerRef.current?.pc.connectionState;
          if (state && state !== "disconnected" && state !== "failed") return;
          closePeer();
          remoteAttempt = null;
        }

        otherParticipantRef.current = otherId;
        if (typeof payload.name === "string") setPartnerName(payload.name);
        if (remoteAttempt && remoteAttempt !== payload.attemptId) {
          closePeer();
          setPartnerCameraReady(false);
          setPartnerReadyToCapture(false);
          setConnectionState("waiting");
        }
        remoteAttempt = payload.attemptId;
        if (!payload.reply) broadcastPresence(true);
        if (participantId > otherId || offerStarted) return;

        offerStarted = true;
        try {
          const pc = getPeer(otherId);
          await pc.setLocalDescription(await pc.createOffer());
          if (!disposed && peerRef.current?.pc === pc && pc.localDescription) {
            sendSignal(otherId, { description: pc.localDescription.toJSON() });
          }
        } catch (error) {
          if (disposed) return;
          console.warn("Could not open the partner camera connection:", error);
          setConnectionState("disconnected");
        }
      })
      .on("broadcast", { event: "signal" }, async ({ payload }) => {
        if (disposed || payload?.to !== participantId || payload?.from !== otherParticipantRef.current) return;
        const signal = payload.signal as Signal | undefined;
        if (!signal) return;
        try {
          const pc = getPeer(payload.from);
          if (signal.description) {
            await pc.setRemoteDescription(signal.description);
            for (const candidate of pendingCandidates) await pc.addIceCandidate(candidate);
            pendingCandidates = [];
            if (signal.description.type === "offer") {
              const peer = peerRef.current;
              if (disposed || !peer || peer.pc !== pc) return;
              const video = pc.getTransceivers().find(transceiver => transceiver.receiver.track.kind === "video");
              const audio = pc.getTransceivers().find(transceiver => transceiver.receiver.track.kind === "audio");
              if (video) {
                video.direction = "sendrecv";
                peer.videoSender = video.sender;
                await video.sender.replaceTrack(localStreamRef.current?.getVideoTracks()[0] ?? null);
              }
              if (audio) {
                audio.direction = "sendrecv";
                peer.audioSender = audio.sender;
                await audio.sender.replaceTrack(microphoneRef.current);
              }
              await pc.setLocalDescription(await pc.createAnswer());
              if (!disposed && peerRef.current?.pc === pc && pc.localDescription) {
                sendSignal(payload.from, { description: pc.localDescription.toJSON() });
              }
            }
          } else if (signal.candidate) {
            if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
            else pendingCandidates.push(signal.candidate);
          }
        } catch (error) {
          if (disposed) return;
          console.warn("Could not connect the partner camera:", error);
          setConnectionState("disconnected");
        }
      })
      .on("broadcast", { event: "camera_readiness" }, ({ payload }) => {
        if (disposed || payload?.from !== otherParticipantRef.current || payload?.to !== participantId) return;
        setPartnerReadyToCapture(payload.ready === true);
      })
      .on("broadcast", { event: "trigger_capture" }, ({ payload }) => {
        if (disposed || !otherParticipantRef.current || payload?.from !== otherParticipantRef.current) return;
        const { shotIndex } = payload;
        if (shotIndex === undefined || (Number.isInteger(shotIndex) && shotIndex >= 0 && shotIndex < 3)) {
          onPartnerCapture(shotIndex);
        }
      })
      .subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") {
          channelReadyRef.current = true;
          if (peerRef.current?.pc.connectionState === "connected") setConnectionState("connected");
          updatePartnerCamera();
          broadcastPresence();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          channelReadyRef.current = false;
          setConnectionState("disconnected");
          setPartnerCameraReady(false);
          setPartnerReadyToCapture(false);
        }
      });

    return () => {
      disposed = true;
      channelRef.current = null;
      channelReadyRef.current = false;
      otherParticipantRef.current = null;
      closePeer();
      void supabase.removeChannel(channel);
    };
  }, [roomId, captureOpen, reconnectAttempt, onPartnerCapture, supabase, updatePartnerCamera]);

  useEffect(() => {
    const channel = channelRef.current;
    const other = otherParticipantRef.current;
    if (!roomId || !captureOpen || !channel || !channelReadyRef.current || !other) return;
    void channel.send({
      type: "broadcast",
      event: "camera_readiness",
      payload: { from: participantIdRef.current, to: other, ready: Boolean(getLocalCamera() && getPartnerCamera()) },
    });
  }, [cameraState, captureOpen, connectionState, getLocalCamera, getPartnerCamera, partnerCameraReady, roomId]);

  const notifyPartnerCapture = useCallback(async (shotIndex?: number) => {
    const channel = channelRef.current;
    if (!channel || !channelReadyRef.current || !otherParticipantRef.current) return false;
    const result = await channel.send({
      type: "broadcast",
      event: "trigger_capture",
      payload: { from: participantIdRef.current, shotIndex },
    });
    return result === "ok";
  }, []);

  return {
    localVideoRef: attachLocal,
    remoteVideoRef: attachRemote,
    getLocalCamera,
    getPartnerCamera,
    updateLocalCamera,
    updatePartnerCamera,
    cameraState,
    cameraError,
    startCamera,
    microphoneState,
    microphoneError,
    toggleMicrophone,
    connectionState,
    partnerCameraReady,
    partnerReadyToCapture,
    partnerName,
    reconnect: () => setReconnectAttempt((attempt) => attempt + 1),
    notifyPartnerCapture,
  };
}
