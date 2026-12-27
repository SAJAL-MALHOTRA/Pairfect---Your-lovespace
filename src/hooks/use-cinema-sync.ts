"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  CinemaActivityWhisper,
  CinemaChatMessage,
  CinemaParticipant,
  CinemaPlaybackAnchor,
  CinemaQueueItem,
  CinemaReactionEvent,
  CinemaReactionType,
  CinemaSource,
} from "@/lib/cinema/types";
import { formatCinemaTime } from "@/lib/cinema/types";

interface UseCinemaSyncOptions {
  roomId: string | null;
  displayName: string;
  enabled: boolean;
}

const INITIAL_ANCHOR: CinemaPlaybackAnchor = {
  source: null,
  status: "idle",
  anchorMediaTime: 0,
  anchorServerTime: 0,
  playbackRate: 1,
  updatedBy: "",
  updatedByName: "",
  seq: 0,
};

const STORAGE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

function makeClientId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `cinema-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Deterministic anchor precedence: latest server-clock timestamp wins so a partner's pause/play is NEVER dropped due to a lower local seq counter. */
function shouldAcceptAnchor(prev: CinemaPlaybackAnchor, incoming: CinemaPlaybackAnchor): boolean {
  if (!prev.source && incoming.source) return true;
  if (incoming.anchorServerTime !== prev.anchorServerTime) {
    return incoming.anchorServerTime > prev.anchorServerTime;
  }
  if (incoming.seq !== prev.seq) return incoming.seq > prev.seq;
  return incoming.updatedBy > prev.updatedBy;
}

function storageKeyForRoom(roomId: string): string {
  return `pairfect_cinema_state_v1:${roomId}`;
}

function readPersistedRoomState(
  roomId: string
): { anchor?: CinemaPlaybackAnchor; queue?: CinemaQueueItem[]; savedAt?: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(storageKeyForRoom(roomId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      anchor?: CinemaPlaybackAnchor;
      queue?: CinemaQueueItem[];
      savedAt?: number;
    };
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.savedAt === "number" && Date.now() - parsed.savedAt > STORAGE_TTL_MS) {
      window.sessionStorage.removeItem(storageKeyForRoom(roomId));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedRoomState(
  roomId: string,
  anchor: CinemaPlaybackAnchor,
  queue: CinemaQueueItem[]
) {
  if (typeof window === "undefined") return;
  try {
    // Do not auto-play local file sources across full page reload since blob URLs cannot survive reload
    const safeAnchor =
      anchor.source?.kind === "local" ? { ...anchor, status: "paused" as const } : anchor;
    window.sessionStorage.setItem(
      storageKeyForRoom(roomId),
      JSON.stringify({ anchor: safeAnchor, queue, savedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function measureClockOffsetMs(): Promise<number> {
  const samples: number[] = [];
  for (let i = 0; i < 3; i++) {
    try {
      const t0 = Date.now();
      const res = await fetch("/api/booth/clock", { cache: "no-store" });
      const t1 = Date.now();
      if (!res.ok) continue;
      const data = await res.json();
      const serverTime = Number(data?.serverTime ?? data?.t);
      if (Number.isFinite(serverTime)) {
        const midpoint = (t0 + t1) / 2;
        samples.push(serverTime - midpoint);
      }
    } catch {
      // Fall back to local clock if offline
    }
  }
  if (samples.length === 0) return 0;
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

export function useCinemaSync({ roomId, displayName, enabled }: UseCinemaSyncOptions) {
  const [supabase] = useState(() => createClient());
  const [clientId] = useState<string>(() => makeClientId());
  const channelRef = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const timeoutsRef = useRef<Set<number>>(new Set());
  const activeRoomRef = useRef<string | null>(null);
  const receivedLiveSnapshotRef = useRef(false);
  const restoredFromStorageRef = useRef(false);

  const displayNameRef = useRef(displayName);
  useEffect(() => {
    displayNameRef.current = displayName;
  }, [displayName]);

  // Throttle timestamps to protect Supabase Realtime message quota
  const lastReactionSentRef = useRef(0);
  const lastSqueezeSentRef = useRef(0);
  const lastChatSentRef = useRef(0);

  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const clockOffsetRef = useRef(0);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "connecting" | "connected">("idle");
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [anchor, setAnchor] = useState<CinemaPlaybackAnchor>(INITIAL_ANCHOR);
  const anchorRef = useRef<CinemaPlaybackAnchor>(INITIAL_ANCHOR);

  const [queue, setQueue] = useState<CinemaQueueItem[]>([]);
  const queueRef = useRef<CinemaQueueItem[]>([]);

  const [messages, setMessages] = useState<CinemaChatMessage[]>([]);
  const messagesRef = useRef<CinemaChatMessage[]>([]);

  const [reactions, setReactions] = useState<CinemaReactionEvent[]>([]);
  const [whispers, setWhispers] = useState<CinemaActivityWhisper[]>([]);
  const [participants, setParticipants] = useState<CinemaParticipant[]>([]);
  const [handSqueezePulse, setHandSqueezePulse] = useState<{ from: string; ts: number; isSelf?: boolean } | null>(null);

  const presenceStateRef = useRef({
    isBuffering: false,
    localFileName: null as string | null,
    voiceActive: false,
    videoActive: false,
  });

  useEffect(() => {
    anchorRef.current = anchor;
    if (enabled && roomId && activeRoomRef.current === roomId && (anchor.source || queueRef.current.length > 0)) {
      writePersistedRoomState(roomId, anchor, queueRef.current);
    }
  }, [anchor, enabled, roomId]);

  useEffect(() => {
    queueRef.current = queue;
    if (enabled && roomId && activeRoomRef.current === roomId) {
      if (anchorRef.current.source || queue.length > 0) {
        writePersistedRoomState(roomId, anchorRef.current, queue);
      } else {
        try {
          window.sessionStorage.removeItem(storageKeyForRoom(roomId));
        } catch {}
      }
    }
  }, [queue, enabled, roomId]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    clockOffsetRef.current = clockOffsetMs;
  }, [clockOffsetMs]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeoutsRef.current.delete(id);
      fn();
    }, ms);
    timeoutsRef.current.add(id);
    return id;
  }, []);

  // Clear all pending UI timers cleanly on unmount
  useEffect(() => {
    const timers = timeoutsRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const serverNow = useCallback(() => Date.now() + clockOffsetRef.current, []);

  const pushWhisper = useCallback(
    (text: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setWhispers((prev) => [...prev.slice(-3), { id, text, createdAt: Date.now() }]);
      scheduleTimeout(() => {
        setWhispers((prev) => prev.filter((w) => w.id !== id));
      }, 4600);
    },
    [scheduleTimeout]
  );

  const pushReaction = useCallback(
    (event: CinemaReactionEvent) => {
      setReactions((prev) => [...prev.slice(-14), event]);
      scheduleTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== event.id));
      }, 2600);
    },
    [scheduleTimeout]
  );

  // Sync RTT-compensated clock once when cinema activates
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void measureClockOffsetMs().then((offset) => {
      if (!cancelled) {
        clockOffsetRef.current = offset;
        setClockOffsetMs(offset);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  // Update Supabase Presence metadata without forcing channel re-subscription on displayName change
  const trackPresence = useCallback(
    async (partial?: Partial<typeof presenceStateRef.current>) => {
      if (partial) {
        presenceStateRef.current = { ...presenceStateRef.current, ...partial };
      }
      const ch = channelRef.current;
      if (!ch) return;
      try {
        await ch.track({
          clientId,
          displayName: displayNameRef.current,
          ...presenceStateRef.current,
          joinedAt: Date.now(),
        });
      } catch {
        // Presence track can be skipped while disconnecting
      }
    },
    [clientId]
  );

  // Refresh presence displayName seamlessly once auth profile finishes hydrating
  useEffect(() => {
    if (connectionStatus === "connected") {
      void trackPresence();
    }
  }, [displayName, connectionStatus, trackPresence]);

  // Main Supabase Realtime subscription (depends ONLY on roomId & enabled — clean room isolation!)
  useEffect(() => {
    if (!enabled || !roomId) {
      activeRoomRef.current = null;
      return;
    }

    activeRoomRef.current = roomId;
    receivedLiveSnapshotRef.current = false;
    restoredFromStorageRef.current = false;
    anchorRef.current = INITIAL_ANCHOR;
    queueRef.current = [];
    messagesRef.current = [];
    presenceStateRef.current = {
      isBuffering: false,
      localFileName: null,
      voiceActive: false,
      videoActive: false,
    };

    const myId = clientId;
    const channel = supabase.channel(`pairfect-cinema-${roomId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: myId },
      },
    });
    channelRef.current = channel;

    let restoreTimer: number | null = null;

    const syncPresenceList = () => {
      const state = channel.presenceState() as Record<string, CinemaParticipant[]>;
      const list: CinemaParticipant[] = [];
      for (const entries of Object.values(state)) {
        if (Array.isArray(entries) && entries.length > 0) {
          list.push(entries[0]);
        }
      }
      setParticipants(list);
    };

    channel
      .on("presence", { event: "sync" }, syncPresenceList)
      .on(
        "presence",
        { event: "join" },
        ({ currentPresences, newPresences }: { currentPresences?: unknown[]; newPresences?: unknown[] }) => {
          syncPresenceList();
          // Only treat as a fresh seat arrival when the peer had no prior presence entry (not metadata re-track).
          if (Array.isArray(currentPresences) && currentPresences.length > 0) return;
          const joined = newPresences?.[0] as CinemaParticipant | undefined;
          if (joined && joined.clientId !== myId) {
            pushWhisper(`${joined.displayName} took their seat`);
            const current = anchorRef.current;
            if (current.source || queueRef.current.length > 0 || messagesRef.current.length > 0) {
              void channel.send({
                type: "broadcast",
                event: "state-snapshot",
                payload: {
                  targetId: joined.clientId,
                  anchor: current,
                  queue: queueRef.current,
                  messages: messagesRef.current.slice(-40),
                },
              });
            } else {
              void channel.send({
                type: "broadcast",
                event: "state-request",
                payload: { requesterId: myId },
              });
            }
          }
        }
      )
      .on(
        "presence",
        { event: "leave" },
        ({ currentPresences, leftPresences }: { currentPresences?: unknown[]; leftPresences?: unknown[] }) => {
          syncPresenceList();
          if (Array.isArray(currentPresences) && currentPresences.length > 0) return;
          const left = leftPresences?.[0] as CinemaParticipant | undefined;
          if (left && left.clientId !== myId) {
            pushWhisper(`${left.displayName} stepped out`);
          }
        }
      )
      .on("broadcast", { event: "state-sync" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        const incoming = payload?.anchor as CinemaPlaybackAnchor | undefined;
        const whisperText = typeof payload?.whisper === "string" ? payload.whisper : null;
        if (!incoming) return;
        const shouldAccept =
          restoredFromStorageRef.current || shouldAcceptAnchor(anchorRef.current, incoming);
        if (!shouldAccept) return;
        restoredFromStorageRef.current = false;
        receivedLiveSnapshotRef.current = true;
        anchorRef.current = incoming;
        setAnchor(incoming);
        if (whisperText) pushWhisper(whisperText);
      })
      .on("broadcast", { event: "state-request" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        if (payload?.requesterId === myId) return;
        const current = anchorRef.current;
        if (current.source || queueRef.current.length > 0 || messagesRef.current.length > 0) {
          void channel.send({
            type: "broadcast",
            event: "state-snapshot",
            payload: {
              targetId: payload?.requesterId,
              anchor: current,
              queue: queueRef.current,
              messages: messagesRef.current.slice(-40),
            },
          });
        }
      })
      .on("broadcast", { event: "state-snapshot" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        if (payload?.targetId && payload.targetId !== myId) return;
        receivedLiveSnapshotRef.current = true;
        const wasRestored = restoredFromStorageRef.current;
        const snapAnchor = payload?.anchor as CinemaPlaybackAnchor | undefined;
        if (
          snapAnchor &&
          (wasRestored || shouldAcceptAnchor(anchorRef.current, snapAnchor))
        ) {
          restoredFromStorageRef.current = false;
          anchorRef.current = snapAnchor;
          setAnchor(snapAnchor);
        }
        if (Array.isArray(payload?.queue) && (queueRef.current.length === 0 || wasRestored)) {
          const nextQ = payload.queue as CinemaQueueItem[];
          queueRef.current = nextQ;
          setQueue(nextQ);
        }
        if (Array.isArray(payload?.messages)) {
          const incomingMsgs = payload.messages as CinemaChatMessage[];
          setMessages((prev) => {
            if (prev.length === 0) return incomingMsgs;
            const seen = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            for (const m of incomingMsgs) {
              if (!seen.has(m.id)) merged.push(m);
            }
            return merged.sort((a, b) => a.sentAt - b.sentAt).slice(-100);
          });
        }
      })
      .on("broadcast", { event: "queue-sync" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        if (Array.isArray(payload?.queue)) {
          const nextQ = payload.queue as CinemaQueueItem[];
          queueRef.current = nextQ;
          setQueue(nextQ);
        }
        if (typeof payload?.whisper === "string") pushWhisper(payload.whisper);
      })
      .on("broadcast", { event: "chat-msg" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        const msg = payload?.message as CinemaChatMessage | undefined;
        if (!msg) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev.slice(-99), msg];
        });
      })
      .on("broadcast", { event: "reaction" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        const evt = payload?.reaction as CinemaReactionEvent | undefined;
        if (evt && evt.senderId !== myId) pushReaction(evt);
      })
      .on("broadcast", { event: "hand-squeeze" }, ({ payload }: { payload?: Record<string, unknown> }) => {
        if (payload?.senderId === myId) return;
        const rawFrom = typeof payload?.from === "string" ? payload.from.trim() : "";
        const from = !rawFrom || rawFrom === "You" ? "Your partner" : rawFrom;
        setHandSqueezePulse({ from, ts: Date.now(), isSelf: false });
        scheduleTimeout(() => {
          setHandSqueezePulse((curr) => (curr && Date.now() - curr.ts >= 2500 ? null : curr));
        }, 2600);
      })
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") {
          setConnectionStatus("connected");
          await trackPresence();
          await channel.send({
            type: "broadcast",
            event: "state-request",
            payload: { requesterId: myId },
          });
          // Only hydrate from local sessionStorage if no live partner responded within 650ms
          restoreTimer = window.setTimeout(() => {
            if (
              activeRoomRef.current !== roomId ||
              receivedLiveSnapshotRef.current ||
              anchorRef.current.source
            ) {
              return;
            }
            const persisted = readPersistedRoomState(roomId);
            if (persisted?.anchor?.source) {
              const restoredAnchor: CinemaPlaybackAnchor = { ...persisted.anchor, seq: 0 };
              restoredFromStorageRef.current = true;
              anchorRef.current = restoredAnchor;
              setAnchor(restoredAnchor);
            }
            if (Array.isArray(persisted?.queue) && persisted.queue.length > 0 && queueRef.current.length === 0) {
              queueRef.current = persisted.queue;
              setQueue(persisted.queue);
            }
          }, 650);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnectionStatus("connecting");
          scheduleTimeout(() => {
            if (activeRoomRef.current === roomId) {
              setReconnectNonce((n) => n + 1);
            }
          }, 2500);
        }
      });

    // Authoritative 4s heartbeat from the last controller so dropped packets or waking phones
    // automatically converge on exact play/pause/time state without manual clicks.
    const heartbeatTimer = window.setInterval(() => {
      if (activeRoomRef.current !== roomId) return;
      const current = anchorRef.current;
      if (current.source && current.updatedBy === myId) {
        void channel.send({
          type: "broadcast",
          event: "state-sync",
          payload: { anchor: current },
        });
      }
    }, 4000);

    const onVisibilityWake = () => {
      if (document.visibilityState === "visible" && activeRoomRef.current === roomId) {
        void trackPresence();
        void channel.send({
          type: "broadcast",
          event: "state-request",
          payload: { requesterId: myId },
        });
      }
    };
    const onOnline = () => {
      if (activeRoomRef.current === roomId) {
        setReconnectNonce((n) => n + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityWake);
    window.addEventListener("online", onOnline);

    return () => {
      window.clearInterval(heartbeatTimer);
      document.removeEventListener("visibilitychange", onVisibilityWake);
      window.removeEventListener("online", onOnline);
      if (restoreTimer !== null) window.clearTimeout(restoreTimer);
      activeRoomRef.current = null;
      channelRef.current = null;
      receivedLiveSnapshotRef.current = false;
      restoredFromStorageRef.current = false;
      anchorRef.current = INITIAL_ANCHOR;
      queueRef.current = [];
      messagesRef.current = [];
      presenceStateRef.current = {
        isBuffering: false,
        localFileName: null,
        voiceActive: false,
        videoActive: false,
      };
      setConnectionStatus("idle");
      setAnchor(INITIAL_ANCHOR);
      setQueue([]);
      setMessages([]);
      setParticipants([]);
      setWhispers([]);
      setReactions([]);
      setHandSqueezePulse(null);
      void supabase.removeChannel(channel);
    };
  }, [clientId, enabled, roomId, reconnectNonce, supabase, trackPresence, pushWhisper, pushReaction, scheduleTimeout]);

  // Broadcast an authoritative playback anchor transition
  const commitAnchor = useCallback(
    (
      updater: (prev: CinemaPlaybackAnchor) => Omit<CinemaPlaybackAnchor, "seq" | "updatedBy" | "updatedByName">,
      whisper?: string
    ) => {
      restoredFromStorageRef.current = false;
      const prev = anchorRef.current;
      const next: CinemaPlaybackAnchor = {
        ...updater(prev),
        updatedBy: clientId,
        updatedByName: displayNameRef.current,
        seq: prev.seq + 1,
      };
      anchorRef.current = next;
      setAnchor(next);
      if (whisper) pushWhisper(whisper);

      const sendSync = async (attempt = 0) => {
        const ch = channelRef.current;
        if (!ch) return;
        const result = await ch.send({
          type: "broadcast",
          event: "state-sync",
          payload: { anchor: next, whisper: attempt === 0 ? whisper : undefined },
        });
        if (result !== "ok" && attempt < 2) {
          scheduleTimeout(() => void sendSync(attempt + 1), 400);
        }
      };
      void sendSync(0);
    },
    [clientId, pushWhisper, scheduleTimeout]
  );

  const requestResync = useCallback(() => {
    const ch = channelRef.current;
    if (!ch) return;
    void trackPresence();
    void ch.send({
      type: "broadcast",
      event: "state-request",
      payload: { requesterId: clientId },
    });
  }, [clientId, trackPresence]);

  const loadSource = useCallback(
    (source: CinemaSource, autoPlay = true) => {
      commitAnchor(
        () => ({
          source,
          status: autoPlay ? "playing" : "paused",
          anchorMediaTime: 0,
          anchorServerTime: serverNow(),
          playbackRate: 1,
        }),
        `${displayNameRef.current} put on "${source.title}"`
      );
    },
    [commitAnchor, serverNow]
  );

  const playAt = useCallback(
    (mediaTime: number, silent = false) => {
      if (!anchorRef.current.source) return;
      commitAnchor(
        (prev) => ({
          source: prev.source,
          status: "playing",
          anchorMediaTime: Math.max(0, mediaTime),
          anchorServerTime: serverNow(),
          playbackRate: prev.playbackRate || 1,
        }),
        silent ? undefined : `${displayNameRef.current} resumed at ${formatCinemaTime(mediaTime)}`
      );
    },
    [commitAnchor, serverNow]
  );

  const pauseAt = useCallback(
    (mediaTime: number, silent = false) => {
      if (!anchorRef.current.source) return;
      commitAnchor(
        (prev) => ({
          source: prev.source,
          status: "paused",
          anchorMediaTime: Math.max(0, mediaTime),
          anchorServerTime: serverNow(),
          playbackRate: prev.playbackRate || 1,
        }),
        silent ? undefined : `${displayNameRef.current} paused at ${formatCinemaTime(mediaTime)}`
      );
    },
    [commitAnchor, serverNow]
  );

  const seekTo = useCallback(
    (mediaTime: number) => {
      if (!anchorRef.current.source) return;
      const clamped = Math.max(0, mediaTime);
      commitAnchor(
        (prev) => ({
          source: prev.source,
          status: prev.status === "idle" ? "paused" : prev.status,
          anchorMediaTime: clamped,
          anchorServerTime: serverNow(),
          playbackRate: prev.playbackRate || 1,
        }),
        `${displayNameRef.current} jumped to ${formatCinemaTime(clamped)}`
      );
    },
    [commitAnchor, serverNow]
  );

  const addToQueue = useCallback(
    (source: CinemaSource) => {
      const item: CinemaQueueItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        source,
        addedBy: clientId,
        addedByName: displayNameRef.current,
        addedAt: Date.now(),
      };
      const nextQueue = [...queueRef.current, item];
      queueRef.current = nextQueue;
      setQueue(nextQueue);
      const whisper = `${displayNameRef.current} added "${source.title}" to Up Next`;
      pushWhisper(whisper);
      void channelRef.current?.send({
        type: "broadcast",
        event: "queue-sync",
        payload: { queue: nextQueue, whisper },
      });
    },
    [clientId, pushWhisper]
  );

  const removeFromQueue = useCallback((id: string) => {
    const nextQueue = queueRef.current.filter((item) => item.id !== id);
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    void channelRef.current?.send({
      type: "broadcast",
      event: "queue-sync",
      payload: { queue: nextQueue },
    });
  }, []);

  const playFromQueue = useCallback(
    (id: string) => {
      const item = queueRef.current.find((q) => q.id === id);
      if (!item) return;
      const nextQueue = queueRef.current.filter((q) => q.id !== id);
      queueRef.current = nextQueue;
      setQueue(nextQueue);
      void channelRef.current?.send({
        type: "broadcast",
        event: "queue-sync",
        payload: { queue: nextQueue },
      });
      loadSource(item.source, true);
    },
    [loadSource]
  );

  const isLeader = useMemo(() => {
    if (participants.length === 0) return true;
    const sortedIds = participants.map((p) => p.clientId).sort();
    return sortedIds[0] === clientId;
  }, [clientId, participants]);

  // Deterministic leader auto-advances queue OR cleanly pauses at end (prevents infinite replay loop!)
  const handleVideoEnded = useCallback(
    (endTime?: number) => {
      if (!isLeader) return;
      const currentQueue = queueRef.current;
      if (currentQueue.length === 0) {
        if (anchorRef.current.status === "playing") {
          pauseAt(endTime ?? anchorRef.current.anchorMediaTime, true);
        }
        return;
      }

      const [nextItem, ...rest] = currentQueue;
      queueRef.current = rest;
      setQueue(rest);
      void channelRef.current?.send({
        type: "broadcast",
        event: "queue-sync",
        payload: { queue: rest },
      });
      loadSource(nextItem.source, true);
    },
    [isLeader, loadSource, pauseAt]
  );

  const sendChatMessage = useCallback(
    (rawText: string) => {
      const now = Date.now();
      if (now - lastChatSentRef.current < 350) return;
      const text = rawText.trim();
      if (!text) return;
      lastChatSentRef.current = now;

      const message: CinemaChatMessage = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        senderId: clientId,
        senderName: displayNameRef.current,
        text: text.slice(0, 400),
        sentAt: now,
      };
      setMessages((prev) => [...prev.slice(-99), message]);
      void channelRef.current?.send({
        type: "broadcast",
        event: "chat-msg",
        payload: { message },
      });
    },
    [clientId]
  );

  const sendReaction = useCallback(
    (type: CinemaReactionType) => {
      const now = Date.now();
      if (now - lastReactionSentRef.current < 250) return;
      lastReactionSentRef.current = now;

      const reaction: CinemaReactionEvent = {
        id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
        type,
        senderId: clientId,
        senderName: displayNameRef.current,
        xPercent: 18 + Math.random() * 64,
      };
      pushReaction(reaction);
      void channelRef.current?.send({
        type: "broadcast",
        event: "reaction",
        payload: { reaction },
      });
    },
    [clientId, pushReaction]
  );

  const sendHandSqueeze = useCallback(() => {
    const now = Date.now();
    if (now - lastSqueezeSentRef.current < 1500) return;
    lastSqueezeSentRef.current = now;

    setHandSqueezePulse({ from: "You", ts: now, isSelf: true });
    scheduleTimeout(() => {
      setHandSqueezePulse((curr) => (curr && Date.now() - curr.ts >= 2500 ? null : curr));
    }, 2600);
    void channelRef.current?.send({
      type: "broadcast",
      event: "hand-squeeze",
      payload: { senderId: clientId, from: displayNameRef.current },
    });
  }, [clientId, scheduleTimeout]);

  const setBuffering = useCallback(
    (isBuffering: boolean) => {
      if (presenceStateRef.current.isBuffering === isBuffering) return;
      void trackPresence({ isBuffering });
    },
    [trackPresence]
  );

  const setLocalFilePresence = useCallback(
    (localFileName: string | null) => {
      void trackPresence({ localFileName });
    },
    [trackPresence]
  );

  const setCallPresence = useCallback(
    (voiceActive: boolean, videoActive: boolean) => {
      void trackPresence({ voiceActive, videoActive });
    },
    [trackPresence]
  );

  const otherParticipants = useMemo(
    () => participants.filter((p) => p.clientId !== clientId),
    [clientId, participants]
  );

  const partnerParticipant = otherParticipants[0] || null;

  const bufferingPartnerName = useMemo(() => {
    const buffering = otherParticipants.find((p) => p.isBuffering);
    return buffering ? buffering.displayName : null;
  }, [otherParticipants]);

  const partnerCallMode = useMemo<"off" | "voice" | "video">(() => {
    if (!partnerParticipant) return "off";
    if (partnerParticipant.videoActive) return "video";
    if (partnerParticipant.voiceActive) return "voice";
    return "off";
  }, [partnerParticipant]);

  return {
    clientId,
    isLeader,
    connectionStatus,
    clockOffsetMs,
    serverNow,
    anchor,
    queue,
    messages,
    reactions,
    whispers,
    participants,
    otherParticipants,
    partnerParticipant,
    partnerCallMode,
    bufferingPartnerName,
    handSqueezePulse,
    loadSource,
    playAt,
    pauseAt,
    seekTo,
    addToQueue,
    removeFromQueue,
    playFromQueue,
    handleVideoEnded,
    sendChatMessage,
    sendReaction,
    sendHandSqueeze,
    setBuffering,
    setLocalFilePresence,
    setCallPresence,
    requestResync,
  };
}
