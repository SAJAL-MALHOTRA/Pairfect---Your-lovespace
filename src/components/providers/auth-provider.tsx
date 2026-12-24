"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { isAuthSessionMissingError, type SupabaseClient, type User } from "@supabase/supabase-js";
import { useRouter, usePathname } from "next/navigation";
import { clearDecryptedBlobCache, resolvePairKey } from "@/lib/crypto/e2ee";
import { normalizePartnerInviteCode, safeAuthDestination } from "@/lib/partner-invite";
import { waitForSignal } from "@/lib/request-signal";
import {
  AuthStatus,
  PairingStatus,
  PresenceRecord,
  ProfilePresenceUI,
  RealtimePresenceStatus,
  deriveProfilePresenceUI,
  extractPartnerOnline,
  getPairPresenceChannelName,
  MAX_PRESENCE_AGE_MS,
} from "@/lib/presence/pair-presence";

/** Verified public.users row shape matching supabase/schema.sql and migrations v21, v30. */
export interface UserProfile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  spotify_connected: boolean;
  city?: {
    name: string;
    country: string;
    timezone: string;
  } | null;
  notification_settings?: {
    partner_check_in?: boolean;
    new_gratitude?: boolean;
  } | null;
  created_at?: string;
}

export interface Pair {
  id: string;
  user_a_id: string;
  user_b_id: string | null;
  invite_code: string;
  /** Live Postgres pair_status enum values: 'pending' | 'active' | 'archived' */
  status: "pending" | "active" | "archived";
  started_dating_date: string | null;
  created_at: string;
  current_streak?: number;
  longest_streak?: number;
  last_active_date?: string | null;
  paused_streak_value?: number;
  is_paused?: boolean;
  last_ping_at?: string | null;
  subscription_tier?: "free" | "plus" | "forever" | string;
  subscription_status?: "inactive" | "active" | "expired" | "cancelled" | string;
  subscription_expires_at?: string | null;
  subscription_order_id?: string | null;
  subscription_updated_at?: string | null;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  pair: Pair | null;
  partner: UserProfile | null;
  loading: boolean;
  sessionFailed: boolean;
  authStatus: AuthStatus;
  pairingStatus: PairingStatus;
  presenceStatus: RealtimePresenceStatus;
  partnerOnline: boolean;
  profilePresence: ProfilePresenceUI;
  selfAvatarUrl: string | null;
  refreshSession: (showLoadingSpinner?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_LOADING_PRESENCE = deriveProfilePresenceUI({
  authStatus: "loading",
  pairingStatus: "loading",
  presenceStatus: "idle",
  partnerOnline: false,
  partnerDisplayName: null,
});

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  pair: null,
  partner: null,
  loading: true,
  sessionFailed: false,
  authStatus: "loading",
  pairingStatus: "loading",
  presenceStatus: "idle",
  partnerOnline: false,
  profilePresence: DEFAULT_LOADING_PRESENCE,
  selfAvatarUrl: null,
  refreshSession: async () => {},
  signOut: async () => {},
});

export type PresenceMomentType = "letter" | "bouquet" | "jar";

type RitualPresence = { room: string | null; holding: boolean; activeAt: number };
type RitualPeer = { channelKey: string; room: string | null; holding: boolean };
type RitualMoment = { channelKey: string; type: PresenceMomentType; sequence: number };

const PresenceRitualContext = createContext<{
  connected: boolean;
  peer: RitualPeer | null;
  moment: RitualMoment | null;
  publish: (presence: RitualPresence) => void;
  sendMoment: (type: PresenceMomentType) => boolean;
}>({ connected: false, peer: null, moment: null, publish: () => {}, sendMoment: () => false });

export const usePresenceRitualTransport = () => useContext(PresenceRitualContext);

const SESSION_LOAD_TIMEOUT_MS = 12_000;
const PRESENCE_CONNECT_TIMEOUT_MS = 6000;
const PRESENCE_RETRY_DELAY_MS = 3000;
const PRESENCE_HEARTBEAT_TRACK_MS = 45000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [pair, setPair] = useState<Pair | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionFailed, setSessionFailed] = useState(false);

  const [pairingStatus, setPairingStatus] = useState<PairingStatus>("loading");
  const [presenceState, setPresenceState] = useState<{
    channelKey: string | null;
    status: RealtimePresenceStatus;
    partnerOnline: boolean;
  }>({
    channelKey: null,
    status: "idle",
    partnerOnline: false,
  });
  const [presenceReconnectNonce, setPresenceReconnectNonce] = useState(0);

  const [ritualPeer, setRitualPeer] = useState<RitualPeer | null>(null);
  const [ritualMoment, setRitualMoment] = useState<RitualMoment | null>(null);
  const localRitual = useRef<RitualPresence>({ room: null, holding: false, activeAt: 0 });
  const ritualTransport = useRef<{ publish: () => void; sendMoment: (type: PresenceMomentType) => boolean } | null>(null);
  const publishRitual = useCallback((presence: RitualPresence) => {
    localRitual.current = presence;
    ritualTransport.current?.publish();
  }, []);
  const sendRitualMoment = useCallback((type: PresenceMomentType) =>
    ritualTransport.current?.sendMoment(type) ?? false, []);

  const supabase = useMemo<SupabaseClient>(() => createClient(), []);
  const router = useRouter();
  const pathname = usePathname();

  const sessionFlight = useRef<{ controller: AbortController; promise: Promise<void> } | null>(null);
  const sessionUserId = useRef<string | null>(null);
  const loadedUserId = useRef<string | null>(null);

  const authStatus: AuthStatus = loading ? "loading" : user ? "authenticated" : "signed_out";

  const stopSessionLoad = useCallback(() => {
    const previous = sessionFlight.current;
    sessionFlight.current = null;
    previous?.controller.abort();
  }, []);

  const clearAccount = useCallback(() => {
    sessionUserId.current = null;
    loadedUserId.current = null;
    setUser(null);
    setProfile(null);
    setPair(null);
    setPartner(null);
    setPairingStatus("none");
    setPresenceState({ channelKey: null, status: "idle", partnerOnline: false });
  }, []);

  const fetchUserData = useCallback(async (currentUser: User, signal: AbortSignal) => {
    const [{ data: initialProfile, error: profileError }, { data: userPairs, error: pairError }] =
      await waitForSignal(Promise.all([
        supabase.from("users").select("*").eq("id", currentUser.id).abortSignal(signal).maybeSingle(),
        supabase.from("pairs").select("*")
          .or(`user_a_id.eq.${currentUser.id},user_b_id.eq.${currentUser.id}`)
          .order("created_at", { ascending: false }).limit(10).abortSignal(signal),
      ]), signal);

    if (profileError) throw profileError;
    if (pairError) throw pairError;

    let profileData = initialProfile as UserProfile | null;
    if (!profileData) {
      const fallbackName = currentUser.user_metadata?.display_name
        || currentUser.user_metadata?.full_name
        || currentUser.email?.split("@")[0]
        || "Partner";
      const metaAvatar = typeof currentUser.user_metadata?.avatar_url === "string"
        ? currentUser.user_metadata.avatar_url
        : null;

      const { data, error } = await waitForSignal(
        supabase.from("users")
          .upsert({ id: currentUser.id, display_name: fallbackName, avatar_url: metaAvatar })
          .select("*").abortSignal(signal).single(),
        signal,
      );
      if (error) throw error;
      profileData = data as UserProfile | null;
    }

    const rows = (userPairs as Pair[] | null) ?? [];
    const active = rows.find(row => row.status === "active");
    const pending = rows.find(row => row.status === "pending");
    const pairData = active ?? pending ?? null;
    let partnerData: UserProfile | null = null;
    let status: PairingStatus = pending ? "pending" : rows.length > 0 ? "inactive" : "none";

    if (active) {
      const partnerId = active.user_a_id === currentUser.id ? active.user_b_id : active.user_a_id;
      status = "unavailable";
      if (partnerId) {
        const { data, error } = await waitForSignal(
          supabase.from("users").select("*").eq("id", partnerId).abortSignal(signal).maybeSingle(),
          signal,
        );
        if (error) throw error;
        if (data) {
          partnerData = data as UserProfile;
          status = "active";
        }
      }
    }

    return { profileData, pairData, partnerData, status };
  }, [supabase]);

  const refreshSession = useCallback((showLoadingSpinner = false) => {
    if (showLoadingSpinner) {
      setLoading(true);
      setSessionFailed(false);
      if (!loadedUserId.current) setPairingStatus("loading");
    }
    if (sessionFlight.current) return sessionFlight.current.promise;

    const controller = new AbortController();
    const { signal } = controller;
    const timeout = setTimeout(() => {
      controller.abort(new DOMException("Session load timed out", "TimeoutError"));
    }, SESSION_LOAD_TIMEOUT_MS);
    const isCurrent = () => sessionFlight.current?.controller === controller;

    const promise = (async () => {
      let verifiedUser = false;
      try {
        const { data: { user: currentUser }, error } = await waitForSignal(supabase.auth.getUser(), signal);
        if (!isCurrent()) return;
        if (error && !isAuthSessionMissingError(error) && error.status !== 401 && error.status !== 403) {
          throw error;
        }
        if (error || !currentUser) {
          clearAccount();
          setSessionFailed(false);
          return;
        }

        verifiedUser = true;
        if (sessionUserId.current !== currentUser.id) {
          clearAccount();
          setLoading(true);
          setPairingStatus("loading");
        }
        sessionUserId.current = currentUser.id;
        setUser(currentUser);
        setSessionFailed(false);

        const { profileData, pairData, partnerData, status } = await fetchUserData(currentUser, signal);
        if (!isCurrent()) return;
        setProfile(profileData);
        setPair(pairData);
        setPartner(partnerData);
        setPairingStatus(status);
        loadedUserId.current = status === "unavailable" ? null : currentUser.id;

        if (status === "active" && pairData?.invite_code) {
          void resolvePairKey(pairData.id, pairData.invite_code).catch(() => {});
        }
      } catch (error) {
        if (!isCurrent()) return;
        console.error(verifiedUser ? "Error loading Pairfect profile or pair:" : "Error checking Pairfect session:", error);
        if (!loadedUserId.current) {
          setPairingStatus("unavailable");
          if (!verifiedUser) setSessionFailed(true);
        }
      } finally {
        clearTimeout(timeout);
        if (isCurrent()) {
          sessionFlight.current = null;
          setLoading(false);
        }
      }
    })();

    sessionFlight.current = { controller, promise };
    return promise;
  }, [clearAccount, fetchUserData, supabase]);

  useEffect(() => {
    let scheduledRefresh: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = (showLoadingSpinner = false) => {
      clearTimeout(scheduledRefresh);
      scheduledRefresh = setTimeout(() => {
        scheduledRefresh = undefined;
        void refreshSession(showLoadingSpinner);
      }, 0);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;

      if (!session) {
        clearTimeout(scheduledRefresh);
        stopSessionLoad();
        clearAccount();
        setSessionFailed(false);
        setLoading(false);
        return;
      }

      const nextUser = session.user;
      const previousUserId = sessionUserId.current;
      if (event === "TOKEN_REFRESHED" && !previousUserId && sessionFlight.current) return;

      if (previousUserId !== nextUser.id) {
        stopSessionLoad();
        clearAccount();
        sessionUserId.current = nextUser.id;
        setLoading(true);
        setSessionFailed(false);
        setPairingStatus("loading");
      } else {
        setUser(previous => previous?.id === nextUser.id ? nextUser : previous);
      }

      // Leave the auth callback before any SDK call that may need to refresh the session.
      if (loadedUserId.current !== nextUser.id && !sessionFlight.current) scheduleRefresh(true);
    });

    scheduleRefresh();

    return () => {
      clearTimeout(scheduledRefresh);
      subscription.unsubscribe();
      stopSessionLoad();
    };
  }, [clearAccount, refreshSession, stopSessionLoad, supabase]);

  // Listen for real-time Postgres changes to this specific user's pair rows
  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;
    let disposed = false;
    let refreshQueued = false;
    const refreshPair = () => {
      if (disposed || refreshQueued) return;
      refreshQueued = true;
      void Promise.resolve(sessionFlight.current?.promise).then(() => {
        refreshQueued = false;
        if (!disposed && sessionUserId.current === userId) void refreshSession();
      });
    };

    const channel = supabase
      .channel(`auth-user-pairs-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pairs",
          filter: `user_a_id=eq.${userId}`,
        },
        refreshPair,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pairs",
          filter: `user_b_id=eq.${userId}`,
        },
        refreshPair,
      )
      .subscribe();

    return () => {
      disposed = true;
      void supabase.removeChannel(channel);
    };
  }, [user?.id, refreshSession, supabase]);

  // Single authoritative Realtime Presence channel for an active paired couple
  const hasPresencePrerequisites =
    authStatus === "authenticated" &&
    pairingStatus === "active" &&
    Boolean(user?.id && pair?.id && partner?.id);

  useEffect(() => {
    if (
      !hasPresencePrerequisites ||
      !user?.id ||
      !pair?.id ||
      !partner?.id
    ) {
      return;
    }

    const channelName = getPairPresenceChannelName(pair.id);
    let disposed = false;
    let isSubscribed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let connectWatchdog: ReturnType<typeof setTimeout> | null = null;
    let momentTimer: ReturnType<typeof setTimeout> | undefined;
    let momentSequence = 0;
    let heartbeatTrackTimer: ReturnType<typeof setInterval> | null = null;

    const scheduleRetry = () => {
      if (disposed || retryTimer) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (!disposed) {
          setPresenceReconnectNonce((n) => n + 1);
        }
      }, PRESENCE_RETRY_DELAY_MS);
    };

    const handleOffline = () => {
      if (disposed) return;
      isSubscribed = false;
      setPresenceState({
        channelKey: channelName,
        status: "unavailable",
        partnerOnline: false,
      });
      if (connectWatchdog) {
        clearTimeout(connectWatchdog);
        connectWatchdog = null;
      }
    };

    const handleOnline = () => {
      if (disposed) return;
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      setPresenceState({
        channelKey: channelName,
        status: "connecting",
        partnerOnline: false,
      });
      setPresenceReconnectNonce((n) => n + 1);
      void refreshSession(false);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      queueMicrotask(() => {
        if (!disposed) {
          setPresenceState({
            channelKey: channelName,
            status: "unavailable",
            partnerOnline: false,
          });
        }
      });
      return () => {
        disposed = true;
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("online", handleOnline);
      };
    }

    queueMicrotask(() => {
      if (!disposed) {
        setPresenceState({
          channelKey: channelName,
          status: "connecting",
          partnerOnline: false,
        });
      }
    });

    const channel = supabase.channel(channelName, {
      config: { private: true, presence: { key: user.id }, broadcast: { self: false } },
    });

    const trackPresence = () => channel.track({
      user_id: user.id,
      online_at: new Date().toISOString(),
      room: document.hidden ? null : localRitual.current.room,
      holding: !document.hidden && localRitual.current.holding,
      activeAt: localRitual.current.activeAt,
    });

    const transport = {
      publish: () => {
        if (!disposed && isSubscribed) void trackPresence().catch(() => {});
      },
      sendMoment: (type: PresenceMomentType) => {
        if (disposed || !isSubscribed || document.hidden) return false;
        void channel.send({ type: "broadcast", event: "ritual", payload: { userId: user.id, type } });
        return true;
      },
    };
    ritualTransport.current = transport;

    const syncFromPresenceState = () => {
      if (disposed) return;
      const state = channel.presenceState() as Record<string, PresenceRecord[]>;
      const online = extractPartnerOnline(state, user.id, partner.id);
      const activeTabs = (state[partner.id] ?? []).filter(tab =>
        tab.user_id === partner.id && typeof tab.room === "string" &&
        typeof tab.activeAt === "number" && Number.isFinite(tab.activeAt) &&
        typeof tab.online_at === "string" &&
        Date.now() - Date.parse(tab.online_at) <= MAX_PRESENCE_AGE_MS,
      );
      const latestRoom = activeTabs.reduce<PresenceRecord | undefined>(
        (latest, tab) => !latest || Number(tab.activeAt) > Number(latest.activeAt) ? tab : latest, undefined,
      );
      const room = typeof latestRoom?.room === "string" ? latestRoom.room : null;
      const holding = activeTabs.some(tab => tab.holding === true);
      setRitualPeer(previous => previous?.channelKey === channelName && previous.room === room && previous.holding === holding
        ? previous : { channelKey: channelName, room, holding });
      setPresenceState({
        channelKey: channelName,
        status: isSubscribed ? "subscribed" : "connecting",
        partnerOnline: online,
      });
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === "visible") {
        if (isSubscribed) {
          trackPresence()
            .then(() => syncFromPresenceState())
            .catch(() => {});
        } else if (
          typeof navigator === "undefined" ||
          navigator.onLine !== false
        ) {
          setPresenceReconnectNonce((n) => n + 1);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    connectWatchdog = setTimeout(() => {
      if (!disposed && !isSubscribed) {
        setPresenceState({
          channelKey: channelName,
          status: "unavailable",
          partnerOnline: false,
        });
        scheduleRetry();
      }
    }, PRESENCE_CONNECT_TIMEOUT_MS);

    try {
      supabase.realtime?.onHeartbeat?.((hbStatus: string) => {
        if (disposed) return;
        if (hbStatus === "error" || hbStatus === "timeout") {
          isSubscribed = false;
          setPresenceState({
            channelKey: channelName,
            status: "unavailable",
            partnerOnline: false,
          });
          scheduleRetry();
        } else if (hbStatus === "ok" && channel.state === "joined") {
          isSubscribed = true;
          syncFromPresenceState();
        }
      });
    } catch {}

    channel
      .on("presence", { event: "sync" }, syncFromPresenceState)
      .on("presence", { event: "join" }, syncFromPresenceState)
      .on("presence", { event: "leave" }, syncFromPresenceState)
      .on("broadcast", { event: "ritual" }, ({ payload }: { payload?: { userId?: string; type?: unknown } }) => {
        if (disposed || document.hidden || payload?.userId !== partner.id) return;
        const type = payload.type;
        if (type !== "letter" && type !== "bouquet" && type !== "jar") return;
        setRitualMoment({ channelKey: channelName, type, sequence: ++momentSequence });
        clearTimeout(momentTimer);
        momentTimer = setTimeout(() => setRitualMoment(null), 5400);
      })
      .subscribe(async (status: string) => {
        if (disposed) return;

        if (status === "SUBSCRIBED") {
          isSubscribed = true;
          if (connectWatchdog) {
            clearTimeout(connectWatchdog);
            connectWatchdog = null;
          }
          if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
          }

          setPresenceState((prev) => ({
            channelKey: channelName,
            status: "subscribed",
            partnerOnline:
              prev.channelKey === channelName ? prev.partnerOnline : false,
          }));
          try {
            await trackPresence();
          } catch {
            // Presence tracking error keeps subscribed listener active without throwing
          }
          syncFromPresenceState();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          isSubscribed = false;
          if (connectWatchdog) {
            clearTimeout(connectWatchdog);
            connectWatchdog = null;
          }
          setPresenceState({
            channelKey: channelName,
            status: "unavailable",
            partnerOnline: false,
          });
          scheduleRetry();
        }
      });

    heartbeatTrackTimer = setInterval(() => {
      if (
        disposed ||
        !isSubscribed ||
        (typeof navigator !== "undefined" && navigator.onLine === false)
      ) {
        return;
      }
      trackPresence()
        .then(() => syncFromPresenceState())
        .catch(() => {});
    }, PRESENCE_HEARTBEAT_TRACK_MS);

    return () => {
      disposed = true;
      if (ritualTransport.current === transport) ritualTransport.current = null;
      clearTimeout(momentTimer);
      setRitualPeer(previous => previous?.channelKey === channelName ? null : previous);
      setRitualMoment(previous => previous?.channelKey === channelName ? null : previous);
      if (connectWatchdog) clearTimeout(connectWatchdog);
      if (retryTimer) clearTimeout(retryTimer);
      if (heartbeatTrackTimer) clearInterval(heartbeatTrackTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      try {
        supabase.realtime?.onHeartbeat?.(() => {});
      } catch {}
      try {
        Promise.resolve(channel.untrack()).catch(() => {});
      } catch {}
      supabase.removeChannel(channel);
    };
  }, [
    hasPresencePrerequisites,
    pair?.id,
    partner?.id,
    user?.id,
    presenceReconnectNonce,
    refreshSession,
    supabase,
  ]);

  // Redirect only after pairing is established or the absence of a pair is confirmed.
  useEffect(() => {
    if (!loading && user && pairingStatus !== "unavailable") {
      const isPendingOnboarding = !pair || pair.status !== "active";
      const isOnboardingRoute = pathname.startsWith("/onboarding");
      const isRootOrAuthRoute =
        pathname === "/" ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/signup");
      const isProtectedRoute =
        pathname.startsWith("/dashboard") ||
        pathname.startsWith("/checkin") ||
        pathname.startsWith("/history") ||
        pathname.startsWith("/recap") ||
        pathname.startsWith("/moments") ||
        pathname.startsWith("/stories") ||
        pathname.startsWith("/play");

      if (isRootOrAuthRoute) {
        const redirect = new URLSearchParams(window.location.search).get("redirect");
        router.push(safeAuthDestination(redirect) ?? (isPendingOnboarding ? "/onboarding" : "/dashboard"));
      } else if (isPendingOnboarding && isProtectedRoute) {
        router.push("/onboarding");
      } else if (!isPendingOnboarding && isOnboardingRoute) {
        const params = new URLSearchParams(window.location.search);
        const staysInOnboarding = params.get("mode") === "restore" || params.get("restore") === "true"
          || params.get("welcome") === "1" || Boolean(normalizePartnerInviteCode(params.get("code")));
        if (!staysInOnboarding) {
          router.push("/dashboard");
        }
      }
    }
  }, [user, pair, loading, pairingStatus, pathname, router]);

  const signOut = useCallback(async () => {
    stopSessionLoad();
    clearDecryptedBlobCache();
    await supabase.auth.signOut();
    clearAccount();
    setSessionFailed(false);
    setLoading(false);
    router.push("/login");
  }, [clearAccount, router, stopSessionLoad, supabase]);

  const activeChannelKey =
    hasPresencePrerequisites && pair?.id
      ? getPairPresenceChannelName(pair.id)
      : null;

  const presenceStatus: RealtimePresenceStatus = !activeChannelKey
    ? "idle"
    : presenceState.channelKey === activeChannelKey
    ? presenceState.status
    : "connecting";

  const partnerOnline =
    Boolean(activeChannelKey) &&
    presenceStatus === "subscribed" &&
    presenceState.channelKey === activeChannelKey &&
    presenceState.partnerOnline;

  const profilePresence = useMemo(
    () =>
      deriveProfilePresenceUI({
        authStatus,
        pairingStatus,
        presenceStatus,
        partnerOnline,
        partnerDisplayName: partner?.display_name,
      }),
    [authStatus, pairingStatus, presenceStatus, partnerOnline, partner?.display_name]
  );

  const selfAvatarUrl =
    profile?.avatar_url ||
    (typeof user?.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null);

  const ritualValue = useMemo(() => ({
    connected: presenceStatus === "subscribed",
    peer: ritualPeer?.channelKey === activeChannelKey ? ritualPeer : null,
    moment: ritualMoment?.channelKey === activeChannelKey ? ritualMoment : null,
    publish: publishRitual,
    sendMoment: sendRitualMoment,
  }), [activeChannelKey, presenceStatus, ritualPeer, ritualMoment, publishRitual, sendRitualMoment]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        pair,
        partner,
        loading,
        sessionFailed,
        authStatus,
        pairingStatus,
        presenceStatus,
        partnerOnline,
        profilePresence,
        selfAvatarUrl,
        refreshSession,
        signOut,
      }}
    >
      <PresenceRitualContext.Provider value={ritualValue}>{children}</PresenceRitualContext.Provider>
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
