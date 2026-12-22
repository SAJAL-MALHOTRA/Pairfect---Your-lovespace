"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PikaIcon } from "@pikaicons/react";
import { HeartDuoStrokeIcon } from "@pikaicons/core-free";
import { useAuth, usePresenceRitualTransport } from "./auth-provider";
import styles from "@/components/rituals/rituals.module.css";

const rooms: Record<string, string> = {
  dashboard: "Home",
  "love-letter": "Love Letters",
  "gratitude-jar": "the Gratitude Jar",
  bouquet: "Digital Bouquets",
  journal: "the Journal",
  whisper: "Whisper Radio",
  play: "Games",
  mixtape: "Mixtapes",
  calendar: "the Calendar",
  focus: "the Focus Room",
  moments: "Moments",
  checkin: "Check-in",
  stories: "Stories",
  roulette: "Date Roulette",
  riddle: "Riddles",
  quiz: "Quizzes",
  "iq-duel": "IQ Duel",
  "match-game": "Match Game",
  "vibe-judge": "Vibe Judge",
  "photo-booth": "the Photo Booth",
};

const moments = {
  letter: "unsealed your letter",
  bouquet: "unwrapped your bouquet",
  jar: "opened one of your jar notes",
} as const;

type Moment = keyof typeof moments;
type RoomPresence = { room: string | null; holding: boolean; activeAt: number };

const PartnerPresenceContext = createContext<{ shareMoment: (moment: Moment, id: string) => void }>({
  shareMoment: () => {},
});

export function usePartnerPresence() {
  return useContext(PartnerPresenceContext);
}

function pulseHaptic(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported haptic environments
    }
  }
}

export function PartnerPresenceProvider({ children }: { children: ReactNode }) {
  const { pair, partner } = useAuth();
  const { connected, peer, moment, publish: publishRoom, sendMoment } = usePresenceRitualTransport();
  const pairId = pair?.status === "active" && partner?.id ? pair.id : undefined;
  const route = usePathname().split("/")[1];
  const room = Object.hasOwn(rooms, route) ? route : null;
  const [holding, setHolding] = useState(false);
  const current = useRef<RoomPresence>({ room: null, holding: false, activeAt: 0 });
  const sentMoments = useRef<Set<string>>(new Set());
  const localInput = useRef<number | string | null>(null);
  const wasTogetherRef = useRef(false);

  const publish = useCallback(() => publishRoom({ ...current.current }), [publishRoom]);

  const setHeld = useCallback((input: number | string | null) => {
    localInput.current = input;
    const next = input !== null;
    if (current.current.holding === next) return;
    current.current.holding = next;
    setHolding(next);
    if (next) pulseHaptic(12);
    publish();
  }, [publish]);

  useEffect(() => {
    sentMoments.current.clear();
    return () => setHeld(null);
  }, [pairId, connected, setHeld]);

  useEffect(() => {
    current.current.room = room;
    current.current.activeAt = Date.now();
    publish();
    return () => setHeld(null);
  }, [room, publish, setHeld]);

  useEffect(() => {
    const blur = () => setHeld(null);
    const focus = () => {
      current.current.activeAt = Date.now();
      publish();
    };
    const visibility = () => {
      if (document.hidden) blur();
      else current.current.activeAt = Date.now();
      publish();
    };
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    window.addEventListener("pagehide", blur);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      window.removeEventListener("pagehide", blur);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [publish, setHeld]);

  const shareMoment = useCallback((type: Moment, id: string) => {
    const key = `${type}:${id}`;
    if (sentMoments.current.has(key) || !sendMoment(type)) return;
    sentMoments.current.add(key);
  }, [sendMoment]);

  const partnerTab = peer?.room && Object.hasOwn(rooms, peer.room) ? peer : null;
  const rawName = partner?.display_name?.trim() || "Your partner";
  const name = rawName === "Your partner" ? rawName : rawName.replace(/\b\w/g, (c) => c.toUpperCase());
  const together = Boolean(holding && partnerTab?.holding);

  useEffect(() => {
    if (together && !wasTogetherRef.current) {
      pulseHaptic([18, 70, 22]);
    }
    wasTogetherRef.current = together;
  }, [together]);

  // Only surface the floating presence companion when your partner is actually online beside you or just shared a moment.
  const showWidget = Boolean(pairId && room && connected && (partnerTab || moment));

  return (
    <PartnerPresenceContext.Provider value={useMemo(() => ({ shareMoment }), [shareMoment])}>
      {children}
      {showWidget && (
        <>
          {together && <div className={styles.heartbeat} data-hand-squeeze="together" aria-hidden="true" />}
          <aside className={styles.presence} aria-label="Live partner presence">
            {partnerTab?.room && (
              <div className={styles.presencePill}>
                <div className={styles.roomLabel}>
                  <span
                    className={styles.roomDot}
                    data-active={together || Boolean(partnerTab.holding)}
                    aria-hidden="true"
                  />
                  <span className={styles.presenceName}>{name} is in </span>
                  <span className={styles.presenceRoom}>{rooms[partnerTab.room]}</span>
                </div>
                <button
                  type="button"
                  className={styles.squeeze}
                  aria-label={`Hold to hold ${name}'s hand`}
                  aria-pressed={holding}
                  data-partner-holding={Boolean(partnerTab.holding)}
                  onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0 || localInput.current !== null) return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setHeld(event.pointerId);
                  }}
                  onPointerUp={(event) => { if (localInput.current === event.pointerId) setHeld(null); }}
                  onPointerCancel={(event) => { if (localInput.current === event.pointerId) setHeld(null); }}
                  onLostPointerCapture={(event) => { if (localInput.current === event.pointerId) setHeld(null); }}
                  onKeyDown={(event) => {
                    if (event.key !== " " && event.key !== "Enter") return;
                    event.preventDefault();
                    if (!event.repeat && localInput.current === null) setHeld(event.key);
                  }}
                  onKeyUp={(event) => {
                    if (localInput.current !== event.key) return;
                    event.preventDefault();
                    setHeld(null);
                  }}
                  onBlur={() => setHeld(null)}
                >
                  <PikaIcon icon={HeartDuoStrokeIcon} size={15} className="shrink-0 text-[#E8527D]" />
                  <span>
                    {together
                      ? "Holding hands"
                      : partnerTab.holding
                      ? `Hold ${name}'s hand`
                      : holding
                      ? "Reaching out…"
                      : "Hold hand"}
                  </span>
                </button>
              </div>
            )}
            <div className={styles.momentLive} role="status" aria-atomic="true">
              {moment && (
                <span key={moment.sequence}>{name} {moments[moment.type]}.</span>
              )}
            </div>
          </aside>
        </>
      )}
    </PartnerPresenceContext.Provider>
  );
}
