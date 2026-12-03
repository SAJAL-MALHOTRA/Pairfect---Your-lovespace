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
import { Session, User } from "@supabase/supabase-js";
import { useRouter, usePathname } from "next/navigation";
import { autoRecoverVaultKeyIfMissing } from "@/lib/crypto/e2ee";
import {
  AuthStatus,
  PairingStatus,
  PresenceRecord,
  ProfilePresenceUI,
  RealtimePresenceStatus,
  deriveProfilePresenceUI,
  extractPartnerOnline,
  getPairPresenceChannelName,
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
  authStatus: "loading",
  pairingStatus: "loading",
  presenceStatus: "idle",
  partnerOnline: false,
  profilePresence: DEFAULT_LOADING_PRESENCE,
  selfAvatarUrl: null,
  refreshSession: async () => {},
  signOut: async () => {},
});

const PRESENCE_CONNECT_TIMEOUT_MS = 6000;
const PRESENCE_RETRY_DELAY_MS = 3000;
const PRESENCE_HEARTBEAT_TRACK_MS = 45000;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [pair, setPair] = useState<Pair | null>(null);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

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

  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const pathname = usePathname();

  const inFlightPromiseRef = useRef<Promise<void> | null>(null);
  const loadedUserRef = useRef<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const authStatus: AuthStatus = loading
    ? "loading"
    : user
    ? "authenticated"
    : "signed_out";

  const fetchUserData = useCallback(
    async (currentUser: User) => {
      if (inFlightPromiseRef.current) {
        return inFlightPromiseRef.current;
      }

      const fetchPromise = (async () => {
        try {
          // 1. Fetch user profile
          const { data: initialProfileData } = await supabase
            .from("users")
            .select("*")
            .eq("id", currentUser.id)
            .maybeSingle();

          let profileData = initialProfileData as UserProfile | null;

          if (!profileData) {
            const fallbackName =
              currentUser.user_metadata?.display_name ||
              currentUser.user_metadata?.full_name ||
              currentUser.email?.split("@")[0] ||
              "Partner";
            const metaAvatar =
              typeof currentUser.user_metadata?.avatar_url === "string"
                ? currentUser.user_metadata.avatar_url
                : null;

            const { data: createdProfile } = await supabase
              .from("users")
              .upsert({
                id: currentUser.id,
                display_name: fallbackName,
                avatar_url: metaAvatar,
              })
              .select("*")
              .single();
            profileData = (createdProfile as UserProfile | null) || null;
          }

          // 2. Fetch all pair rows visible to this user in a single query without assuming non-existent enum values
          const { data: userPairs, error: pairQueryErr } = await supabase
            .from("pairs")
            .select("*")
            .or(`user_a_id.eq.${currentUser.id},user_b_id.eq.${currentUser.id}`)
            .order("created_at", { ascending: false })
            .limit(10);

          if (pairQueryErr) {
            if (!mountedRef.current) return;
            setProfile(profileData);
            setPair(null);
            setPartner(null);
            setPairingStatus("unavailable");
            loadedUserRef.current = currentUser.id;
            return;
          }

          const rows = (userPairs as Pair[] | null) || [];
          const activeRow = rows.find((p) => p.status === "active") || null;
          const pendingRow = rows.find((p) => p.status === "pending") || null;

          let pairData: Pair | null = activeRow || pendingRow || null;
          let nextPairingStatus: PairingStatus = "none";
          let partnerData: UserProfile | null = null;

          if (activeRow) {
            const partnerId =
              activeRow.user_a_id === currentUser.id
                ? activeRow.user_b_id
                : activeRow.user_a_id;

            if (!partnerId) {
              nextPairingStatus = "unavailable";
            } else {
              const { data: pData, error: partnerErr } = await supabase
                .from("users")
                .select("*")
                .eq("id", partnerId)
                .maybeSingle();

              if (partnerErr || !pData) {
                nextPairingStatus = "unavailable";
                partnerData = null;
              } else {
                nextPairingStatus = "active";
                partnerData = pData as UserProfile;
              }
            }
          } else if (pendingRow) {
            pairData = pendingRow;
            nextPairingStatus = "pending";
          } else if (rows.length > 0) {
            // Historical pairs exist (e.g., status = 'archived'), none currently active or pending
            nextPairingStatus = "inactive";
          } else {
            nextPairingStatus = "none";
          }

          if (!mountedRef.current) return;

          setProfile(profileData);
          setPair(pairData);
          setPartner(partnerData);
          setPairingStatus(nextPairingStatus);
          loadedUserRef.current = currentUser.id;

          if (
            nextPairingStatus === "active" &&
            pairData?.id &&
            pairData.invite_code
          ) {
            autoRecoverVaultKeyIfMissing(pairData.id, pairData.invite_code).catch(
              () => {}
            );
          }
        } catch (err) {
          console.error("Error loading user profile or pair details:", err);
          if (!mountedRef.current) return;
          setPair(null);
          setPartner(null);
          setPairingStatus("unavailable");
        } finally {
          inFlightPromiseRef.current = null;
        }
      })();

      inFlightPromiseRef.current = fetchPromise;
      return fetchPromise;
    },
    [supabase]
  );

  const refreshSession = useCallback(
    async (showLoadingSpinner = false) => {
      if (showLoadingSpinner) {
        setLoading(true);
        setPairingStatus("loading");
      }
      try {
        const {
          data: { user: currentUser },
          error: userErr,
        } = await supabase.auth.getUser();

        if (!mountedRef.current) return;

        if (userErr || !currentUser) {
          setUser(null);
          setProfile(null);
          setPair(null);
          setPartner(null);
          setPairingStatus("none");
          setPresenceState({ channelKey: null, status: "idle", partnerOnline: false });
          loadedUserRef.current = null;
        } else {
          setUser(currentUser);
          await fetchUserData(currentUser);
        }
      } catch {
        if (!mountedRef.current) return;
        setUser(null);
        setProfile(null);
        setPair(null);
        setPartner(null);
        setPairingStatus("none");
        setPresenceState({ channelKey: null, status: "idle", partnerOnline: false });
        loadedUserRef.current = null;
      } finally {
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    },
    [fetchUserData, supabase]
  );

  useEffect(() => {
    const cancelInitial = { cancelled: false };
    queueMicrotask(() => {
      if (!cancelInitial.cancelled && mountedRef.current) {
        void refreshSession(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      async (event: string, session: Session | null) => {
        // Initial mount resolution is handled explicitly by refreshSession() via auth.getUser()
        if (event === "INITIAL_SESSION") return;

        const currentUser = session?.user || null;
        if (!mountedRef.current) return;

        if (currentUser) {
          setUser(currentUser);
          if (loadedUserRef.current !== currentUser.id && !inFlightPromiseRef.current) {
            setLoading(true);
            setPairingStatus("loading");
            await fetchUserData(currentUser);
          } else if (inFlightPromiseRef.current) {
            await inFlightPromiseRef.current;
          }
        } else {
          setUser(null);
          setProfile(null);
          setPair(null);
          setPartner(null);
          setPairingStatus("none");
          setPresenceState({ channelKey: null, status: "idle", partnerOnline: false });
          loadedUserRef.current = null;
        }

        if (mountedRef.current) {
          setLoading(false);
        }
      }
    );

    return () => {
      cancelInitial.cancelled = true;
      subscription.unsubscribe();
    };
  }, [fetchUserData, refreshSession, supabase]);

  // Listen for real-time Postgres changes to this specific user's pair rows
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`auth-user-pairs-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pairs",
          filter: `user_a_id=eq.${user.id}`,
        },
        () => {
          refreshSession(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "pairs",
          filter: `user_b_id=eq.${user.id}`,
        },
        () => {
          refreshSession(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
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
      config: { presence: { key: user.id } },
    });

    const syncFromPresenceState = () => {
      if (disposed) return;
      const state = channel.presenceState() as Record<string, PresenceRecord[]>;
      const online = extractPartnerOnline(state, user.id, partner.id);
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
          channel
            .track({
              user_id: user.id,
              online_at: new Date().toISOString(),
            })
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
            await channel.track({
              user_id: user.id,
              online_at: new Date().toISOString(),
            });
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
      channel
        .track({
          user_id: user.id,
          online_at: new Date().toISOString(),
        })
        .then(() => syncFromPresenceState())
        .catch(() => {});
    }, PRESENCE_HEARTBEAT_TRACK_MS);

    return () => {
      disposed = true;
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

  // Redirect users on authentication and onboarding state checks
  useEffect(() => {
    if (!loading && user) {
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
        let safeRedirect = isPendingOnboarding ? "/onboarding" : "/dashboard";
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const redirectParam = params.get("redirect");
          if (
            redirectParam &&
            redirectParam.startsWith("/") &&
            !redirectParam.startsWith("//") &&
            !redirectParam.includes("://") &&
            !redirectParam.includes("\\")
          ) {
            safeRedirect = redirectParam;
          }
        }
        router.push(safeRedirect);
      } else if (isPendingOnboarding && isProtectedRoute) {
        router.push("/onboarding");
      } else if (!isPendingOnboarding && isOnboardingRoute) {
        const isRestoreMode =
          typeof window !== "undefined" &&
          (window.location.search.includes("restore") ||
            window.location.search.includes("mode=restore"));
        if (!isRestoreMode) {
          router.push("/dashboard");
        }
      }
    }
  }, [user, pair, loading, pathname, router]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setPair(null);
    setPartner(null);
    setPairingStatus("none");
    setPresenceState({ channelKey: null, status: "idle", partnerOnline: false });
    loadedUserRef.current = null;
    router.push("/login");
  }, [router, supabase]);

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

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        pair,
        partner,
        loading,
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
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
