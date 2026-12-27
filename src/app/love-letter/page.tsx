"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { usePartnerPresence } from "@/components/providers/partner-presence";
import { LetterEnvelope } from "@/components/rituals/letter-envelope";
import {
  LetterStationerySheet,
  STATIONERY_THEMES,
  resolveStationeryVariant,
} from "@/components/rituals/letter-stationery-sheet";
import { EnvelopePreview } from "@/components/rituals/keepsake-previews";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import Navigation from "@/components/navigation";
import { toast } from "@/components/ui/toast";
import {
  Loader2,
  ArrowLeft,
  Plus,
  Smile,
  Search,
  X,
  Mail,
  Gift,
  Lock,
  Download,
  Share2,
  Check,
  Flower2,
  Sparkles,
  Heart,
  Send,
  Flame,
  Keyboard,
  Volume2,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { PikaIcon } from "@pikaicons/react";
import {
  ArrowLeftDuoStrokeIcon,
  ArrowRightDuoStrokeIcon,
  CheckTickCircleDuoStrokeIcon,
  DownloadBarDownDuoStrokeIcon,
  EnvelopeDuoStrokeIcon,
  GiftDuoStrokeIcon,
  HeartDuoStrokeIcon,
  LockCloseDuoStrokeIcon,
  MultipleCrossCancelDuoStrokeIcon,
  PencilEditDuoStrokeIcon,
  PlusDuoStrokeIcon,
  RefreshDuoStrokeIcon,
  SparkleAi01DuoStrokeIcon,
} from "@pikaicons/core-free";
import { CoupleBeansMascot } from "@/components/couple-mascot";
import { useSubscription } from "@/hooks/use-subscription";
import PlusPaywallModal from "@/components/plus-paywall-modal";
import { normalizeLetterBlocks, type LetterBlock } from "@/lib/love-letter/content";
import { exportLetterToPNG } from "@/lib/love-letter/export-letter";
import {
  decryptText,
  encryptText,
  fetchTransportPairKey,
  notifyVaultUnlocked,
  resolvePairKey,
  savePairKey,
  syncCodeTransportEnvelope,
  VAULT_UNLOCKED_EVENT,
} from "@/lib/crypto/e2ee";

function getReadableError(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim() ? error.message.trim() : fallback;
}
import { RecoveryPhraseModal } from "@/components/vault/recovery-phrase-modal";

// Giphy block
function GiphyRenderer({ giphyId }: { giphyId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/giphy/resolve?id=${encodeURIComponent(giphyId)}`, { signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error("Sticker unavailable"); return response.json(); })
      .then((data) => { if (!controller.signal.aborted) setUrl(data.url || null); })
      .catch(() => { if (!controller.signal.aborted) setUrl(null); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [giphyId]);
  if (loading)
    return (
      <div className="flex items-center justify-center h-24">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--ink-light)]" />
      </div>
    );
  if (!url)
    return (
      <p className="text-[10px] text-[var(--ink-light)] font-mono text-center py-3">
        Sticker unavailable
      </p>
    );
  return (
    <img
      src={url}
      alt="Sticker"
      className="rounded-xl max-h-44 object-contain w-full"
    />
  );
}

function AutoResizeLetterArea({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(196, el.scrollHeight)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={5}
      className={`${className} overflow-hidden`}
    />
  );
}

// Typewriter Audio Engine
let audioCtxSingleton: AudioContext | null = null;

const getAudioContext = () => {
  if (typeof window === "undefined") return null;
  if (!audioCtxSingleton) {
    const AudioContextClass =
      window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      audioCtxSingleton = new AudioContextClass();
    }
  }
  if (audioCtxSingleton && audioCtxSingleton.state === "suspended") {
    audioCtxSingleton.resume().catch(() => {});
  }
  return audioCtxSingleton;
};

const playTypewriterClick = (char?: string) => {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Key mechanical strike (filtered white noise burst)
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1600 + Math.random() * 500;
    filter.Q.value = 3.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(now);

    // 2. Low mechanical body thump
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(130 + Math.random() * 30, now);
    thud.frequency.exponentialRampToValueAtTime(40, now + 0.035);

    thudGain.gain.setValueAtTime(0.18, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    thud.connect(thudGain);
    thudGain.connect(ctx.destination);

    thud.start(now);
    thud.stop(now + 0.04);

    // 3. Carriage bell ding on sentence endings
    if (
      char &&
      (char === "." || char === "!" || char === "?" || char === "\n")
    ) {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = "sine";
      bell.frequency.setValueAtTime(1250, now + 0.01);

      bellGain.gain.setValueAtTime(0.1, now + 0.01);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      bell.connect(bellGain);
      bellGain.connect(ctx.destination);

      bell.start(now + 0.01);
      bell.stop(now + 0.23);
    }
  } catch (e) {
    // Silent catch if audio not allowed
  }
};

function TypewriterText({
  text,
  speed = 30,
  sound = true,
}: {
  text: string;
  speed?: number;
  sound?: boolean;
}) {
  const [shown, setShown] = useState("");
  const i = useRef(0);
  useEffect(() => {
    setShown("");
    i.current = 0;
  }, [text]);
  useEffect(() => {
    let t: any;
    const type = () => {
      if (i.current < text.length) {
        const ch = text[i.current];
        setShown((p) => p + ch);
        i.current++;
        if (sound && ch.trim()) playTypewriterClick(ch);
        t = setTimeout(type, speed + Math.random() * 12);
      }
    };
    t = setTimeout(type, speed);
    return () => clearTimeout(t);
  }, [text, speed, sound]);
  return <>{shown}</>;
}

function Sprig({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={className} style={{ background: 'url("/rituals/dried-sprig.webp") center / contain no-repeat' }} />;
}

const STYLES: Record<string, { name: string }> = {
  classic: { name: "Ribbon Heirloom" },
  velvet: { name: "Pressed Rose" },
  kraft: { name: "Vintage Linen" },
  midnight: { name: "Candlelight" },
};
// Heartfelt Occasion Starters
const OCCASIONS = [
  {
    label: "Anniversary",
    icon: "💖",
    prompt:
      "Happy Anniversary, my love. Every moment by your side feels like home. Looking back on where we began and where we are now, I fall more in love with you with each passing day.",
  },
  {
    label: "Birthday",
    icon: "🎂",
    prompt:
      "Happy Birthday to my favorite human in the entire universe! You bring so much light and joy into my days. May this year give you every ounce of happiness you give to others.",
  },
  {
    label: "Missing You",
    icon: "🌙",
    prompt:
      "I was looking up at the night sky and thinking of your smile. Distance might keep us apart for now, but my heart is right where you are. Counting down the moments until I hold you again.",
  },
  {
    label: "Gratitude",
    icon: "✨",
    prompt:
      "I just wanted to take a moment to say thank you for being you. Thank you for your warmth, your patience, and the gentle way you support me even on the hardest days.",
  },
  {
    label: "Just Because",
    icon: "💌",
    prompt:
      "No special occasion or reason, just a random reminder that I love you endlessly. You crossed my mind today and I could not stop smiling.",
  },
  {
    label: "Gentle Apology",
    icon: "🕊️",
    prompt:
      "I am truly sorry. You mean the entire world to me, and our bond is the most precious thing in my life. I want to listen and make this right.",
  },
];

function formatLetterName(raw?: string | null, fallback = "Someone Special"): string {
  const clean = raw?.trim();
  if (!clean) return fallback;
  return clean.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function MiniEnvelopeEmblem({
  isSealed,
  isLocked,
  isMine,
}: {
  isSealed: boolean;
  isLocked: boolean;
  isMine: boolean;
}) {
  return (
    <div
      className="relative w-14 h-10 rounded-xl border shrink-0 overflow-hidden shadow-[0_4px_12px_-4px_rgba(92,56,34,0.2)] flex items-center justify-center"
      style={{
        background: isSealed
          ? 'url("/cotton-fibers.png"), linear-gradient(160deg, #FFFEFA, #EFE9DE)'
          : isMine
          ? "linear-gradient(180deg, #FFF7F9 0%, #FFE8EF 100%)"
          : "linear-gradient(180deg, #FFFDF9 0%, #F7ECDC 100%)",
        borderColor: isSealed ? "#DBD2C1" : isMine ? "#F5C2D1" : "#E5D3B8",
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 56 40" className="absolute inset-0 w-full h-full" fill="none">
        <path
          d="M 1 1 L 28 22 L 55 1"
          stroke={isMine && !isSealed ? "rgba(232, 82, 125,0.28)" : "rgba(154,118,82,0.34)"}
          strokeWidth="1.3"
          fill={isSealed ? "#F6F2E9" : "rgba(255,255,255,0.45)"}
        />
        <path
          d="M 1 39 L 20 21 M 55 39 L 36 21"
          stroke={isMine && !isSealed ? "rgba(232, 82, 125,0.18)" : "rgba(154,118,82,0.22)"}
          strokeWidth="1.1"
        />
      </svg>

      {isLocked ? (
        <span className="relative z-10 w-5 h-5 rounded-full bg-[#1F1619] text-amber-200 flex items-center justify-center shadow-xs">
          <PikaIcon icon={LockCloseDuoStrokeIcon} size={11} />
        </span>
      ) : isSealed ? (
        <span className="relative z-10 w-5 h-5 bg-[url(/rituals/rose-wax.webp)] bg-contain bg-center bg-no-repeat drop-shadow-xs flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-2.5 h-2.5 fill-[#A72C50]/65 drop-shadow-[0_0.5px_0_#ff9ab0]">
            <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
          </svg>
        </span>
      ) : (
        <span
          className={`relative z-10 w-4 h-4 rounded-full border shadow-2xs flex items-center justify-center ${
            isMine
              ? "bg-[#E8527D]/15 border-[#E8527D]/30 text-[#E8527D]"
              : "bg-amber-800/10 border-amber-800/20 text-[#8A1C2D]"
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-2 h-2 fill-current">
            <path d="M12 20.6c-.35 0-8.2-5.15-8.2-10.2 0-3.05 2.4-5.2 5.15-5.2 1.65 0 2.7.9 3.05 1.85.35-.95 1.4-1.85 3.05-1.85 2.75 0 5.15 2.15 5.15 5.2 0 5.05-7.85 10.2-8.2 10.2Z" />
          </svg>
        </span>
      )}
    </div>
  );
}

// Main Component
function LoveLetterContent() {
  const { shareMoment } = usePartnerPresence();
  const reduceReadingMotion = useReducedMotion();
  const { user, profile, pair: authPair, partner, loading } = useAuth();
  const pair = user && authPair?.status === "active" && (authPair.user_a_id === user.id || authPair.user_b_id === user.id) ? authPair : null;
  const { isPlus } = useSubscription();
  const supabase = createClient();

  const [lettersList, setLettersList] = useState<any[]>([]);
  const [activeLetter, setActiveLetter] = useState<any>(null);
  const [fetching, setFetching] = useState(true);
  const [inboxLoaded, setInboxLoaded] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [vaultLocked, setVaultLocked] = useState(false);
  const [vaultKeyMismatch, setVaultKeyMismatch] = useState(false);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [legacyDraftAvailable, setLegacyDraftAvailable] = useState(false);
  const sendLock = useRef(false);
  const requestId = useRef<string | null>(null);
  const requestPayload = useRef<string | null>(null);
  const sessionAlive = useRef(true);
  useEffect(() => { sessionAlive.current = true; return () => { sessionAlive.current = false; }; }, []);
  const draftRevision = useRef(0);
  const readRun = useRef(0);
  const openRun = useRef(0);
  const pendingLetterRef = useRef<any>(null);
  const syncedTransportRef = useRef<string | null>(null);
  const fetchController = useRef<AbortController | null>(null);
  const draftKey = user && pair ? `pairfect-letter-draft-${user.id}-${pair.id}` : null;

  const [inboxFilter, setInboxFilter] = useState<"all" | "received" | "sent">("all");

  // Compose state
  const [isWriting, setIsWriting] = useState(false);
  const [step, setStep] = useState(1);
  const [blocks, setBlocks] = useState<any[]>([{ type: "text", value: "" }]);
  const [style, setStyle] = useState("classic");
  const [toName, setToName] = useState("");
  const [fromName, setFromName] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [stickers, setStickers] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [stickerError, setStickerError] = useState<string | null>(null);
  const stickerController = useRef<AbortController | null>(null);
  const [scheduleUnseal, setScheduleUnseal] = useState(false);
  const [unsealDate, setUnsealDate] = useState<string>("");
  const [scheduleBounds] = useState(() => ({
    min: format(new Date(Date.now() + 86400000), "yyyy-MM-dd"),
    max: format(new Date(Date.now() + 10 * 365 * 86400000), "yyyy-MM-dd"),
  }));

  // Read state
  const [typewriter, setTypewriter] = useState(false);
  const [typeSound, setTypeSound] = useState(false);
  const [candle, setCandle] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);

  // Nav management
  useEffect(() => {
    if (isWriting || activeLetter)
      window.dispatchEvent(new CustomEvent("navigation-hide"));
    else window.dispatchEvent(new CustomEvent("navigation-show"));
    return () => { window.dispatchEvent(new CustomEvent("navigation-show")); };
  }, [isWriting, activeLetter]);

  // URL query params: unlisted link decoding & writing mode
  useEffect(() => {
    if (loading) return;
    const readAddress = () => {
    const params = new URLSearchParams(window.location.search);
    const writeParam = params.get("write");
    if (writeParam === "true") {
      setIsWriting(true);
    }

    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const shareData = fragment.get("share") || params.get("share");
    if (shareData) {
      try {
        if (shareData.length > 150000) throw new Error("This shared letter is too large.");
        const decoded = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(shareData), character => character.charCodeAt(0))));
        if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) throw new Error("This shared letter has an invalid format.");
        const content = normalizeLetterBlocks(decoded.blocks || decoded.content);
        if (!content.length) throw new Error("This shared letter is empty.");
        setActiveLetter({
          id: `shared-letter-${++readRun.current}`, recipient_name: String(decoded.toName || decoded.recipient_name || "My Love").slice(0, 100),
          sender_name: String(decoded.fromName || decoded.sender_name || "Always Yours").slice(0, 100), content,
          envelope_style: Object.hasOwn(STYLES, decoded.style || decoded.envelope_style) ? decoded.style || decoded.envelope_style : "classic",
          sent_at: Number.isFinite(Date.parse(decoded.sent_at)) ? decoded.sent_at : new Date().toISOString(), is_opened: false, isShared: true,
        });
        setIsWriting(false);
      } catch (error) { setPageError(error instanceof Error ? error.message : "This shared letter could not be read."); }
      // Remove letter text from the address after decoding legacy query links as well.
      params.delete("share");
      window.history.replaceState(window.history.state, "", window.location.pathname + (params.size ? `?${params}` : ""));
    }
    };
    readAddress();
    window.addEventListener("hashchange", readAddress);
    window.addEventListener("popstate", readAddress);
    return () => { window.removeEventListener("hashchange", readAddress); window.removeEventListener("popstate", readAddress); };
  }, [loading]);

  const fetchLetters = useCallback(async () => {
    if (!pair) return;
    fetchController.current?.abort();
    const controller = new AbortController(); fetchController.current = controller;
    try {
      const response = await fetch(`/api/love-letters?pairId=${pair.id}`, { cache: "no-store", signal: controller.signal });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data)) throw new Error(data.error || "Could not load your letters.");
      if (!controller.signal.aborted) { setLettersList(data); setInboxLoaded(true); }
    } catch (error) {
      if (!controller.signal.aborted) setPageError(error instanceof Error ? error.message : "Could not load your letters.");
    } finally { if (!controller.signal.aborted) setFetching(false); }
  }, [pair]);

  useEffect(() => {
    if (loading || !pair) return;
    const initial = window.setTimeout(() => { void fetchLetters(); }, 0);
    const refresh = () => { if (document.visibilityState === "visible") void fetchLetters(); };
    const timer = window.setInterval(refresh, 15000);
    const channel = supabase.channel(`letters-${pair.id}`).on("postgres_changes", {
      event: "*", schema: "public", table: "love_letters", filter: `pair_id=eq.${pair.id}`,
    }, refresh).subscribe();
    window.addEventListener("focus", refresh);
    return () => {
      fetchController.current?.abort(); window.clearTimeout(initial); window.clearInterval(timer);
      window.removeEventListener("focus", refresh); void supabase.removeChannel(channel);
    };
  }, [loading, pair, fetchLetters, supabase]);

  // Auto-fill names with clean Title Case
  useEffect(() => {
    if (partner?.display_name && !toName) {
      setToName(formatLetterName(partner.display_name, ""));
    }
    const selfDisplay =
      profile?.display_name ||
      user?.user_metadata?.display_name ||
      user?.user_metadata?.full_name ||
      user?.user_metadata?.name;
    if (selfDisplay && !fromName) {
      setFromName(formatLetterName(selfDisplay, ""));
    }
  }, [user, profile, partner, toName, fromName]);

  // Proactively check / auto-recover the couple's E2EE vault key on this device
  useEffect(() => {
    if (!pair?.id) return;
    let cancelled = false;
    const checkKey = async () => {
      const key = await resolvePairKey(pair.id, pair.invite_code);
      if (!cancelled) setVaultLocked(!key);
    };
    void checkKey();
    const onUnlocked = (e: Event) => {
      const detail = (e as CustomEvent<{ pairId?: string }>).detail;
      if (detail?.pairId && detail.pairId !== pair.id) return;
      setVaultLocked(false);
      setPageError(null);
    };
    window.addEventListener(VAULT_UNLOCKED_EVENT, onUnlocked);
    return () => {
      cancelled = true;
      window.removeEventListener(VAULT_UNLOCKED_EVENT, onUnlocked);
    };
  }, [pair?.id, pair?.invite_code]);

  // If this device holds the key that sealed our latest sent letter and no code-transport
  // envelope exists on the server yet, publish one so the partner can auto-sync seamlessly.
  useEffect(() => {
    if (!pair?.id || !pair.invite_code || !user?.id || !lettersList.length) return;
    if (syncedTransportRef.current === pair.id) return;
    const myLatestEncrypted = lettersList.find(
      (l) => l.sender_id === user.id && typeof l.content === "string" && l.content.startsWith("enc:v1:")
    );
    if (!myLatestEncrypted) return;
    let cancelled = false;
    const ensureTransport = async () => {
      try {
        const key = await resolvePairKey(pair.id, pair.invite_code);
        if (!key || cancelled) return;
        await decryptText(myLatestEncrypted.content.slice("enc:v1:".length), key);
        if (cancelled) return;
        const existing = await fetchTransportPairKey(pair.id, pair.invite_code);
        if (cancelled) return;
        let existingMatches = false;
        if (existing) {
          try {
            await decryptText(myLatestEncrypted.content.slice("enc:v1:".length), existing);
            existingMatches = true;
          } catch {
            existingMatches = false;
          }
        }
        if (!existingMatches) {
          await syncCodeTransportEnvelope(pair.id, pair.invite_code, key);
        }
        syncedTransportRef.current = pair.id;
      } catch {
        // Non-fatal: only sync when this device definitely holds the sender's working key.
      }
    };
    void ensureTransport();
    return () => { cancelled = true; };
  }, [pair?.id, pair?.invite_code, user?.id, lettersList]);

  // Drafts belong to this account and pair. Browser storage contains ciphertext only.
  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      try {
        if (!draftKey || !pair) return;
        const saved = localStorage.getItem(draftKey);
        if (!saved) { setLegacyDraftAvailable(Boolean(localStorage.getItem(`pairfect-letter-draft-${pair.id}`))); return; }
        if (vaultLocked) return;
        const key = await resolvePairKey(pair.id, pair.invite_code);
        if (!key) { setVaultLocked(true); return; }
        const draft = JSON.parse(await decryptText(saved, key));
        if (cancelled) return;
        setBlocks(normalizeLetterBlocks(draft.blocks));
        setStyle(Object.hasOwn(STYLES, draft.style) ? draft.style : "classic");
        setToName(String(draft.toName || "").slice(0, 100)); setFromName(String(draft.fromName || "").slice(0, 100));
        setScheduleUnseal(Boolean(draft.scheduleUnseal)); setUnsealDate(String(draft.unsealDate || ""));
        requestId.current = typeof draft.requestId === "string" ? draft.requestId : null;
        requestPayload.current = typeof draft.requestPayload === "string" ? draft.requestPayload : null;
      } catch (error) { if (!cancelled) setPageError(error instanceof Error ? error.message : "Could not restore this draft."); }
      finally { if (!cancelled) setDraftReady(true); }
    };
    void restore();
    return () => { cancelled = true; };
  }, [draftKey, pair, vaultLocked]);

  useEffect(() => {
    if (!draftKey || !pair || !isWriting || !draftReady || sending || vaultLocked) return;
    const revision = ++draftRevision.current;
    const timer = window.setTimeout(async () => {
      try {
        const key = await resolvePairKey(pair.id, pair.invite_code);
        if (!key) { setVaultLocked(true); return; }
        const encrypted = await encryptText(JSON.stringify({ blocks, style, toName, fromName, scheduleUnseal, unsealDate, requestId: requestId.current, requestPayload: requestPayload.current }), key);
        if (revision === draftRevision.current) localStorage.setItem(draftKey, encrypted);
      } catch (error) { if (revision === draftRevision.current) setPageError(error instanceof Error ? error.message : "Your browser could not save this draft."); }
    }, 400);
    return () => { window.clearTimeout(timer); draftRevision.current += 1; };
  }, [blocks, style, toName, fromName, scheduleUnseal, unsealDate, draftKey, pair, isWriting, draftReady, sending, vaultLocked]);

  const restoreOlderDraft = async () => {
    if (!pair || !draftKey) return;
    try {
      const saved = localStorage.getItem(`pairfect-letter-draft-${pair.id}`);
      if (!saved) throw new Error("The older draft is no longer available.");
      const draft = JSON.parse(saved);
      const content = normalizeLetterBlocks(draft.blocks);
      const recovered = { blocks: content, style: Object.hasOwn(STYLES, draft.style) ? draft.style : "classic", toName: String(draft.toName || "").slice(0, 100), fromName: String(draft.fromName || "").slice(0, 100) };
      const key = await resolvePairKey(pair.id, pair.invite_code);
      if (!key) { setVaultLocked(true); setShowVaultModal(true); return; }
      const encrypted = await encryptText(JSON.stringify(recovered), key);
      if (!sessionAlive.current) return;
      localStorage.setItem(draftKey, encrypted);
      setBlocks(content.length ? content : [{ type: "text", value: "" }]); setStyle(recovered.style);
      setToName(recovered.toName); setFromName(recovered.fromName);
      setLegacyDraftAvailable(false); setIsWriting(true); setStep(1);
      // The encrypted account-specific copy is saved before removing the old plaintext copy.
      try { localStorage.removeItem(`pairfect-letter-draft-${pair.id}`); } catch { /* Recovery is already saved. */ }
    } catch (error) { setPageError(error instanceof Error ? error.message : "Could not recover the older draft."); }
  };

  const searchStickers = useCallback(async (q: string) => {
    stickerController.current?.abort();
    const controller = new AbortController(); stickerController.current = controller;
    setSearching(true);
    setStickerError(null);
    try {
      const r = await fetch(
        `/api/giphy/search?q=${encodeURIComponent(
          q.trim() ? `cat ${q}` : "cat happy"
        )}`, { signal: controller.signal }
      );
      const d = await r.json();
      if (!r.ok || !Array.isArray(d.data)) throw new Error("Could not load stickers. Try another search.");
      if (!controller.signal.aborted) setStickers(d.data);
    } catch (error) {
      if (!controller.signal.aborted) setStickerError(error instanceof Error ? error.message : "Could not load stickers.");
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!galleryOpen) return;
    const timer = window.setTimeout(() => { void searchStickers(searchQ); }, 200);
    return () => { window.clearTimeout(timer); stickerController.current?.abort(); };
  }, [galleryOpen, searchQ, searchStickers]);

  // Apply occasion starter prompt
  const handleApplyOccasion = (promptText: string) => {
    if (blocks.length === 1 && blocks[0].type === "text" && !blocks[0].value.trim()) {
      setBlocks([{ type: "text", value: promptText }]);
    } else {
      setBlocks([...blocks, { type: "text", value: promptText }]);
    }
  };

  // Generate unlisted base64 shareable link
  const getShareUrl = () => {
    const clean = normalizeLetterBlocks(blocks);
    if (!clean.length) throw new Error("Write something before sharing your letter.");
    const payload = {
      toName: toName.trim() || "My Love",
      fromName: fromName.trim() || "Always Yours",
      blocks: clean,
      style,
      sent_at: new Date().toISOString(),
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://pairfect.site";
    return `${origin}/love-letter#share=${encodeURIComponent(b64)}`;
  };

  const handleCopyShareLink = async () => {
    try {
      const url = getShareUrl();
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not copy the letter link. Check clipboard permission and try again.");
    }
  };

  // Download Keepsake PNG card
  const handleExportPNG = async () => {
    setIsExporting(true);
    try {
      if (activeLetter) {
        await exportLetterToPNG({
          recipientName: activeLetter.recipient_name,
          senderName: activeLetter.sender_name,
          content: Array.isArray(activeLetter.content)
            ? activeLetter.content
            : [{ type: "text", value: String(activeLetter.content || "") }],
          envelopeStyle: activeLetter.envelope_style,
          dateStr: activeLetter.sent_at
            ? format(parseISO(activeLetter.sent_at), "MMMM d, yyyy")
            : undefined,
        });
      } else {
        const clean = blocks.filter((b) => b.type === "cat" || b.value.trim());
        await exportLetterToPNG({
          recipientName: toName.trim() || "My Love",
          senderName: fromName.trim() || "Always Yours",
          content: clean.length > 0 ? clean : [{ type: "text", value: "" }],
          envelopeStyle: style,
        });
      }
    } catch (e: any) {
      console.error("Export error:", e);
      setPageError(e instanceof Error ? e.message : "Could not export the letter image.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSend = async () => {
    if (!pair || !user || sendLock.current) return;
    let clean;
    try { clean = normalizeLetterBlocks(blocks); } catch (error) { setPageError(error instanceof Error ? error.message : "Check your letter."); return; }
    if (!clean.length || !toName.trim()) return;
    const openingDate = new Date(`${unsealDate}T00:00:00`);
    const payload = JSON.stringify({ blocks: clean, style, toName, fromName, scheduleUnseal, unsealDate });
    const retrying = requestId.current && requestPayload.current === payload;
    if (scheduleUnseal && (!unsealDate || !Number.isFinite(openingDate.getTime()) ||
      (openingDate.getTime() <= Date.now() && !retrying))) {
      setPageError("Choose a future opening date before sending.");
      return;
    }
    sendLock.current = true;
    if (!retrying) requestId.current = null;
    requestPayload.current = payload;
    requestId.current ||= crypto.randomUUID();
    draftRevision.current += 1;
    setPageError(null);
    setSending(true);
    try {
      const vaultKey = await resolvePairKey(pair.id, pair.invite_code);
      if (!vaultKey) {
        setVaultLocked(true);
        setShowVaultModal(true);
        return;
      }
      const encryptedContent = `enc:v1:${await encryptText(JSON.stringify(clean), vaultKey)}`;
      // Ensure partner devices can auto-sync the exact vault key that sealed this letter.
      void syncCodeTransportEnvelope(pair.id, pair.invite_code, vaultKey);
      // Save the retry ID with the draft before sending, including when a response is lost.
      if (draftKey) {
        try { localStorage.setItem(draftKey, await encryptText(JSON.stringify({ blocks: clean, style, toName, fromName, scheduleUnseal, unsealDate, requestId: requestId.current, requestPayload: requestPayload.current }), vaultKey)); }
        catch { /* Sending can still succeed when browser storage is unavailable. */ }
      }
      if (!sessionAlive.current) return;
      const r = await fetch("/api/love-letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pairId: pair.id,
          requestId: requestId.current,
          expectedSenderId: user.id,
          recipientName: toName.trim(),
          senderName: fromName.trim() || "Me",
          content: encryptedContent,
          envelopeStyle: style,
          unseal_at:
            scheduleUnseal && unsealDate
              ? openingDate.toISOString()
              : null,
        }),
      });
      const d = await r.json();
      if (!sessionAlive.current) return;
      if (!r.ok || !d.success || !d.letter?.id) throw new Error(d.error || "This letter was not saved. Try sending again.");

      // A notification failure must not turn a saved letter into a failed send.
      const partnerId = pair.user_a_id === user.id ? pair.user_b_id : pair.user_a_id;
      void Promise.allSettled([
        ...(partnerId ? [Promise.resolve().then(() => supabase.from("notifications").insert({
          pair_id: pair.id, recipient_id: partnerId, sender_id: user.id, type: "letter_sent",
          title: `${fromName.trim() || "Your partner"} sent you a love letter`,
          body: scheduleUnseal ? "A letter is sealed for a future date." : "A letter is ready for you to open.",
        }))] : []),
        Promise.resolve().then(() => supabase.rpc("record_pair_activity", { p_pair_id: pair.id })),
      ]);
      setBlocks([{ type: "text", value: "" }]);
      setToName("");
      setFromName("");
      setStyle("classic");
      setScheduleUnseal(false);
      setUnsealDate("");
      setIsWriting(false);
      setStep(1);
      toast.success(scheduleUnseal ? "Time-capsule letter sealed!" : "Love letter sealed and sent!");
      fetchLetters();
      requestId.current = null; requestPayload.current = null;
      try { if (draftKey) localStorage.removeItem(draftKey); } catch { /* The letter is already saved. */ }
    } catch (error) {
      setPageError(error instanceof Error ? error.message : "Could not send this letter. Your draft is ready to retry.");
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  };

  const handleUnseal = useCallback(async (letter: any) => {
    const run = ++openRun.current;
    if (letter.locked) { setPageError("This letter is sealed until its opening date."); return; }
    if (letter.content_error) { setPageError(letter.content_error); return; }
    let readableLetter = letter;
    if (typeof letter.content === "string" && letter.content.startsWith("enc:v1:")) {
      try {
        if (!pair?.id) throw new Error("This letter needs its paired vault key.");
        const ciphertext = letter.content.slice("enc:v1:".length);
        const key = await resolvePairKey(pair.id, pair.invite_code);
        if (!key) {
          pendingLetterRef.current = letter;
          setVaultLocked(true);
          setShowVaultModal(true);
          return;
        }
        let plaintext: string;
        try {
          plaintext = await decryptText(ciphertext, key);
          if (
            letter.sender_id === user?.id &&
            pair.invite_code &&
            syncedTransportRef.current !== pair.id
          ) {
            syncedTransportRef.current = pair.id;
            void syncCodeTransportEnvelope(pair.id, pair.invite_code, key);
          }
        } catch (decryptErr) {
          // Self-heal if this device holds a stale local key and a newer code-transport key is available.
          const transportKey = await fetchTransportPairKey(pair.id, pair.invite_code);
          if (transportKey) {
            plaintext = await decryptText(ciphertext, transportKey);
            await savePairKey(pair.id, transportKey);
            notifyVaultUnlocked(pair.id);
          } else {
            throw decryptErr;
          }
        }
        readableLetter = { ...letter, content: normalizeLetterBlocks(JSON.parse(plaintext)) };
      } catch (error) {
        if (sessionAlive.current && run === openRun.current) {
          pendingLetterRef.current = letter;
          const msg = getReadableError(
            error,
            "This letter was sealed with a different Private Vault key. Tap Unlock Vault to restore your shared 12-word phrase, or ask your partner to open Love Letters to sync."
          );
          const fullMsg = /vault|private key/i.test(msg)
            ? "This letter was sealed with a different Private Vault key. Tap Unlock Vault to restore your shared 12-word phrase, or ask your partner to open Love Letters once to sync."
            : msg;
          setVaultKeyMismatch(/vault|private key/i.test(fullMsg));
          setPageError(fullMsg);
          toast.error("Private Vault key mismatch — tap Unlock Vault below to sync.");
        }
        return;
      }
    }
    try { readableLetter = { ...readableLetter, content: normalizeLetterBlocks(readableLetter.content) }; }
    catch (error) { setPageError(getReadableError(error, "Could not read this letter.")); return; }
    if (!sessionAlive.current || run !== openRun.current) return;
    pendingLetterRef.current = null;
    setVaultKeyMismatch(false);
    setPageError(null);
    setActiveLetter(readableLetter);
  }, [pair, user?.id]);

  // Consume a deep link once, so background inbox refreshes cannot reopen a closed letter.
  useEffect(() => {
    if (!lettersList.length || activeLetter) return;
    const params = new URLSearchParams(window.location.search);
    const found = lettersList.find(letter => letter.id === params.get("id"));
    if (!found) return;
    const timer = window.setTimeout(() => {
      params.delete("id");
      window.history.replaceState(window.history.state, "", window.location.pathname + (params.size ? `?${params}` : "") + window.location.hash);
      void handleUnseal(found);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [lettersList, activeLetter, handleUnseal]);

  const isVaultKeyError = Boolean(pageError && /vault|private key/i.test(pageError));
  const vaultBanner = vaultLocked && pair ? (
    <div className="mb-5 rounded-2xl border border-[#F5CAD6] bg-[#F8F3EC] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Lock className="w-4 h-4 text-[#E8527D] shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <p className="font-heading font-bold text-[#2D1B24]">Private Vault locked on this device</p>
          <p className="text-[#6B4E5D]">
            Your letters are end-to-end encrypted. Unlock once with your 12-word phrase to seal and read letters on this device.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setShowVaultModal(true)}
        className="min-h-9 px-3.5 py-1.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold shrink-0 cursor-pointer transition-colors"
      >
        Unlock Vault
      </button>
    </div>
  ) : null;
  const vaultModal = (
    <RecoveryPhraseModal
      isOpen={showVaultModal}
      onClose={() => setShowVaultModal(false)}
      pairId={pair?.id}
      inviteCode={pair?.invite_code}
      initialTab="restore"
      keyMismatch={vaultKeyMismatch}
      onUnlocked={() => {
        setVaultLocked(false);
        setVaultKeyMismatch(false);
        setPageError(null);
        if (pendingLetterRef.current) {
          const retryLetter = pendingLetterRef.current;
          pendingLetterRef.current = null;
          void handleUnseal(retryLetter);
        }
      }}
    />
  );
  const errorNotice = pageError ? <div role="alert" className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6 left-4 right-4 z-[100] max-w-xl mx-auto rounded-2xl border border-rose-300 bg-white p-4 text-sm text-rose-900 shadow-xl flex flex-wrap items-center justify-between gap-3">
    <span className="flex-1 min-w-[200px] leading-snug">{pageError}</span>
    <div className="flex items-center gap-2 shrink-0">
      {isVaultKeyError && (
        <button type="button" onClick={() => setShowVaultModal(true)} className="px-3 py-1.5 rounded-xl bg-[#E8527D] hover:bg-[#D13D68] text-white text-xs font-heading font-bold transition-colors cursor-pointer">
          Unlock Vault
        </button>
      )}
      <button type="button" className="px-2.5 py-1.5 text-xs font-semibold underline cursor-pointer" onClick={() => { setPageError(null); if (!isWriting && !activeLetter) void fetchLetters(); }}>{isWriting || activeLetter ? "Dismiss" : "Try again"}</button>
    </div>
  </div> : null;
  const olderDraftNotice = legacyDraftAvailable && !blocks.some(block => block.type === "cat" || block.value?.trim()) ? <aside className="max-w-lg mx-auto my-4 rounded-xl border border-[var(--border-warm)] bg-white/80 p-4 text-xs text-[var(--ink-mid)]">
    <p>This device has a draft from an older version. It has no account label, so restore it only if it belongs to you.</p>
    <button type="button" onClick={restoreOlderDraft} className="mt-2 underline font-medium">Restore older draft</button>
  </aside> : null;
  if (loading || (pair && (fetching || !draftReady))) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center sanctuary-page-pane">
        {errorNotice}{vaultModal}
        <Navigation />
        <Loader2 className="w-5 h-5 text-[var(--seal-red)] animate-spin" />
      </div>
    );
  }

  // COMPOSE: Heirloom 3-step writing desk (Write -> Envelope -> Seal & Deliver)
  if (isWriting) {
    const cfg = STYLES[style] || STYLES.classic;
    const styleSubtitles: Record<string, string> = {
      classic: "Warm ivory cotton",
      velvet: "Soft petal linen",
      midnight: "Deep evening navy",
      kraft: "Artisan kraft paper",
    };

    const stepItems = [
      { n: 1, label: "Write" },
      { n: 2, label: "Envelope" },
      { n: 3, label: "Seal" },
    ];

    return (
      <div
        className="min-h-screen relative"
        style={{ background: "var(--bg)" }}
      >
        <main id="main-content" tabIndex={-1} className="max-w-xl mx-auto px-5 sm:px-8 py-10 pb-28">
          {vaultBanner}
          {/* Clean Top Bar + 3-Step Indicator (Zero monospace clutter) */}
          <div className="flex items-center justify-between gap-4 mb-8">
            <motion.button
              type="button"
              whileTap={{ x: -2 }}
              onClick={() => {
                setIsWriting(false);
                setStep(1);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59474C] hover:text-[#1F1619] cursor-pointer transition-colors"
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} />
              <span>Cancel</span>
            </motion.button>

            <div className="flex items-center gap-1.5">
              {stepItems.map((item) => {
                const isCurrent = step === item.n;
                const isDone = step > item.n;
                return (
                  <button
                    key={item.n}
                    type="button"
                    disabled={item.n > step && blocks.every((b) => b.type === "text" && !b.value.trim())}
                    onClick={() => setStep(item.n)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                      isCurrent
                        ? "bg-[#E8527D] text-white shadow-2xs"
                        : isDone
                        ? "bg-[#FFE4EC] text-[#D13D68]"
                        : "text-[#857276]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {/* STEP 1: Seamless Cotton Stationery Composer */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#1F1619]">
                    Write your letter
                  </h1>
                  <p className="text-sm text-[#59474C]">
                    Pour your heart onto cotton paper, or start with a gentle prompt.
                  </p>
                </div>

                {/* Clean Emoji-Free Occasion Starters */}
                <div className="flex flex-wrap gap-2">
                  {OCCASIONS.map((occ) => (
                    <button
                      key={occ.label}
                      type="button"
                      onClick={() => handleApplyOccasion(occ.prompt)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold border border-[#F5CAD6] bg-white hover:border-[#E8527D] hover:text-[#E8527D] text-[#4A2E3B] cursor-pointer transition-all shadow-2xs"
                    >
                      {occ.label}
                    </button>
                  ))}
                </div>

                {/* Live Stationery Swatch Picker */}
                <div className="grid grid-cols-2 sm:flex sm:flex-nowrap sm:items-center gap-2" role="group" aria-label="Stationery template">
                  {(Object.keys(STATIONERY_THEMES) as Array<keyof typeof STATIONERY_THEMES>).map((key) => {
                    const theme = STATIONERY_THEMES[key];
                    const active = resolveStationeryVariant(style) === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStyle(key)}
                        aria-pressed={active}
                        className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full text-[11px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? "border-[#E8527D] bg-[#FFE8F0] text-[#D13D68] shadow-2xs"
                            : "border-[#F5CAD6] bg-white/90 text-[#59474C] hover:border-[#E8527D]/60"
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full border shrink-0"
                          style={{ backgroundColor: theme.swatchBg, borderColor: theme.swatchBorder }}
                        />
                        <span>{theme.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Handmade Illustrated Stationery Paper Sheet */}
                <LetterStationerySheet variant={style}>
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1">
                      <span className="font-handwriting text-[28px] sm:text-[32px] font-medium leading-tight">
                        Dear {formatLetterName(toName || partner?.display_name, "My Love")},
                      </span>
                      <span
                        className="text-xs font-serif tracking-wide tabular-nums opacity-65"
                      >
                        {format(new Date(), "MMMM d, yyyy")}
                      </span>
                    </div>

                    <div className="space-y-5">
                      {blocks.map((block, idx) => (
                        <div key={idx} className="relative group">
                          {(blocks.length > 1 || block.type === "cat") && (
                            <button
                              type="button"
                              aria-label="Remove block"
                              onClick={() => setBlocks(current => {
                                const remaining = current.filter((_, index) => index !== idx);
                                return remaining.length ? remaining : [{ type: "text", value: "" }];
                              })}
                              className="absolute right-0 top-0 bg-white/90 rounded-full p-2 text-[#8C6D56] hover:text-rose-600 cursor-pointer z-10 shadow-xs"
                            >
                              <PikaIcon icon={MultipleCrossCancelDuoStrokeIcon} size={14} />
                            </button>
                          )}
                          {block.type === "text" ? (
                            <AutoResizeLetterArea
                              value={block.value}
                              onChange={(nextVal) => {
                                const u = [...blocks];
                                u[idx].value = nextVal;
                                setBlocks(u);
                              }}
                              placeholder={
                                idx === 0
                                  ? "Remember when we laughed until we couldn't breathe…"
                                  : "Add another thought…"
                              }
                              className={`w-full bg-transparent border-0 p-0 resize-none font-handwriting text-[25px] sm:text-[28px] leading-[1.48] placeholder:opacity-45 focus:outline-none ${blocks.length > 1 ? "pr-10" : ""}`}
                            />
                          ) : (
                            <div className="flex justify-center py-2">
                              <div className="max-w-[220px] drop-shadow-[0_8px_16px_rgba(45,25,30,0.16)]">
                                {block.giphy_id ? <GiphyRenderer key={block.giphy_id} giphyId={block.giphy_id} /> : <img src={block.media_url} alt="Letter sticker" className="max-h-44 object-contain rounded-lg" />}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 text-xs opacity-65 font-serif tabular-nums">
                      <span>With love, {formatLetterName(fromName || profile?.display_name, "Always Yours")}</span>
                      <span>
                        {blocks.reduce((sum, b) => sum + (b.type === "text" ? b.value.length : 0), 0)} / 2000
                      </span>
                    </div>
                  </div>
                </LetterStationerySheet>

                {/* Quiet Paper Tools (Outside the Stationery Sheet) */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setBlocks([...blocks, { type: "text", value: "" }])
                      }
                      className="text-xs font-semibold text-[#59474C] hover:text-[#1F1619] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <PikaIcon icon={PlusDuoStrokeIcon} size={14} />
                      <span>Add paragraph</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGalleryOpen(true)}
                      className="text-xs font-semibold text-[#59474C] hover:text-[#E8527D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <PikaIcon icon={SparkleAi01DuoStrokeIcon} size={14} />
                      <span>Add sticker</span>
                    </button>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep(2)}
                    disabled={blocks.every(
                      (b) => b.type === "text" && !b.value.trim()
                    )}
                    className="px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Choose envelope</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 2: Tactile Folded Envelope & Wax Seal Picker */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#1F1619]">
                    Pick an envelope
                  </h1>
                  <p className="text-sm text-[#59474C]">
                    Choose the paper finish and wax seal for your letter.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(STYLES).map(([key, itemCfg]) => {
                    const sel = style === key;
                    return (
                      <motion.button
                        key={key}
                        type="button"
                        onClick={() => setStyle(key)}
                        aria-pressed={sel}
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        className={`relative rounded-[22px] p-4 text-left cursor-pointer transition-all border bg-white ${
                          sel
                            ? "border-[#E8527D] ring-2 ring-[#E8527D]/20 shadow-[0_14px_28px_-10px_rgba(232,82,125,0.26)]"
                            : "border-[#F5CAD6] hover:border-[#E8527D]/50 shadow-2xs"
                        }`}
                      >
                        <div className="mb-3 px-1 py-2">
                          <EnvelopePreview variant={key} compact reducedMotion={true} />
                        </div>
                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <div>
                            <p className="font-heading font-bold text-sm text-[#1F1619]">
                              {itemCfg.name}
                            </p>
                            <p className="text-xs text-[#736065]">
                              {styleSubtitles[key] || "Fine stationery"}
                            </p>
                          </div>
                          {sel && (
                            <PikaIcon
                              icon={CheckTickCircleDuoStrokeIcon}
                              size={18}
                              className="text-[#E8527D] shrink-0"
                            />
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-5 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-xs font-semibold text-[#59474C] hover:text-[#1F1619] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
                    <span>Back</span>
                  </button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setStep(3)}
                    className="px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span>Seal &amp; address</span>
                    <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* STEP 3: Live Sealed Envelope Preview + Address & Deliver */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h1 className="font-heading font-bold text-3xl tracking-[-0.03em] text-[#1F1619]">
                    Seal &amp; deliver
                  </h1>
                  <p className="text-sm text-[#59474C]">
                    Confirm the names on your envelope and send it straight to their inbox.
                  </p>
                </div>

                <div className="rounded-[24px] border border-[#E9DDCD] bg-white p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
                  <div className="w-full max-w-[260px] flex-[1.1]">
                    <EnvelopePreview variant={style} reducedMotion={Boolean(reduceReadingMotion)} />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1 self-stretch flex flex-col justify-center">
                    <p className="text-xs font-medium text-[#7C5A46]">{cfg.name} envelope</p>
                    <p className="font-heading font-bold text-lg text-[#1F1619] break-words">For {formatLetterName(toName, "My Love")}</p>
                    <p className="text-xs font-medium text-[#6E5240] break-words">From {formatLetterName(fromName, "Always Yours")}</p>
                  </div>
                </div>
                {/* Address Form + Clean Time-Capsule Toggle */}
                <div className="bg-white border border-[#F5CAD6] rounded-[26px] p-6 space-y-4 shadow-2xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      {
                        label: "To",
                        val: toName,
                        set: setToName,
                        placeholder: "My Love",
                      },
                      {
                        label: "From",
                        val: fromName,
                        set: setFromName,
                        placeholder: "Your name",
                      },
                    ].map((f) => (
                      <div key={f.label} className="space-y-1.5">
                        <label className="text-xs font-semibold text-[#59474C] block">
                          {f.label}
                        </label>
                        <input
                          type="text"
                          aria-label={f.label}
                          maxLength={100}
                          value={f.val}
                          onChange={(e) => f.set(e.target.value)}
                          placeholder={f.placeholder}
                          className="w-full rounded-xl border border-[#DFD3C3] bg-[#FFF5F8] px-3.5 py-2.5 text-sm font-medium text-[#1F1619] placeholder:text-[#9A7A88] focus:outline-none focus:border-[#E8527D] transition-colors"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Future Time-Capsule Toggle (Clean tactile switch, no slop PLUS pill) */}
                  {pair && (
                    <div className="pt-4 border-t border-[#F5CAD6]/70">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#1F1619]">
                            <PikaIcon icon={LockCloseDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                            <span>Schedule future unseal date</span>
                          </div>
                          <p className="text-xs text-[#736065] leading-relaxed">
                            Seal this letter as a time-capsule that opens on a future anniversary or birthday.{!isPlus ? " Included with Pairfect Plus." : ""}
                          </p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={scheduleUnseal}
                          aria-label="Schedule future unseal date"
                          onClick={() => {
                            if (!scheduleUnseal && !isPlus) {
                              setIsPaywallOpen(true);
                              return;
                            }
                            setScheduleUnseal((prev) => !prev);
                          }}
                          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer mt-0.5 ${
                            scheduleUnseal ? "bg-[#E8527D]" : "bg-[#EAD4DC]"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                              scheduleUnseal ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {scheduleUnseal && (
                        <div className="mt-3">
                          <input
                            type="date"
                            value={unsealDate}
                            onChange={(e) => setUnsealDate(e.target.value)}
                            aria-label="Opening date"
                            min={scheduleBounds.min}
                            max={scheduleBounds.max}
                            className="w-full rounded-xl border border-[#DFD3C3] bg-[#FFF5F8] px-3.5 py-2.5 text-sm font-medium text-[#1F1619] focus:outline-none focus:border-[#E8527D]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Download Keepsake Option */}
                <button
                  type="button"
                  onClick={handleExportPNG}
                  disabled={isExporting}
                  className="w-full p-4 rounded-2xl border border-[#F5CAD6] bg-white hover:border-[#E8527D]/55 text-left transition-all shadow-2xs cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#FFF4F7] border border-[#F5CAD6] text-[#E8527D] flex items-center justify-center shrink-0">
                      <PikaIcon icon={DownloadBarDownDuoStrokeIcon} size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F1619]">
                        {isExporting ? "Rendering keepsake..." : "Download keepsake image"}
                      </p>
                      <p className="text-xs text-[#736065]">
                        Save a 1200 px wide image with the full letter and stickers.
                      </p>
                    </div>
                  </div>
                  <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} className="text-[#857276] shrink-0" />
                </button>
                {!scheduleUnseal && (
                  <div className="rounded-2xl border border-[#F5CAD6] bg-white p-4">
                    <button type="button" onClick={handleCopyShareLink} className="font-semibold text-[#1F1619] underline underline-offset-4">
                      {copiedLink ? "Link copied" : "Copy letter link"}
                    </button>
                    <p className="mt-1 text-xs text-[#736065]">Anyone with the link can read this letter.</p>
                  </div>
                )}

                {/* Bottom Actions */}
                <div className="flex items-center justify-between pt-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-5 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-xs font-semibold text-[#59474C] hover:text-[#1F1619] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={14} />
                    <span>Back</span>
                  </button>

                  {pair ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleSend}
                      disabled={sending || !toName.trim()}
                      className="px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
                    >
                      {sending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sealing...</span>
                        </>
                      ) : (
                        <>
                          <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} />
                          <span>Seal &amp; send letter</span>
                        </>
                      )}
                    </motion.button>
                  ) : (
                    <Link
                      href="/onboarding"
                      className="px-7 py-3 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2"
                    >
                      <PikaIcon icon={EnvelopeDuoStrokeIcon} size={16} />
                      <span>Connect partner to send</span>
                    </Link>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {errorNotice}{vaultModal}
        {olderDraftNotice}
        {/* Giphy sticker modal */}
        <AnimatePresence>
          {galleryOpen && (
            <motion.div
              key="giphy"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ type: "spring", stiffness: 400, damping: 36 }}
                className="bg-[var(--bg)] rounded-3xl max-w-sm w-full max-h-[70vh] flex flex-col border border-[var(--border-mid)] overflow-hidden shadow-2xl"
              >
                <div className="p-4 border-b border-[var(--border-mid)] flex items-center justify-between">
                  <p className="text-sm font-bold text-[var(--ink-dark)]">
                    Pick a sticker
                  </p>
                  <button
                    onClick={() => setGalleryOpen(false)}
                    className="p-1.5 rounded-lg text-[var(--ink-mid)] hover:bg-[var(--muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="px-4 py-2.5 border-b border-[var(--border-mid)]">
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => {
                        setSearchQ(e.target.value);
                      }}
                      placeholder="Search..."
                      className="w-full pl-8 pr-4 py-2 border border-[var(--border-mid)] bg-[var(--muted)] rounded-xl text-xs focus:outline-none"
                    />
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--ink-light)]" />
                  </div>
                </div>
                <div className="p-4 overflow-y-auto flex-1">
                  {stickerError ? (
                    <p role="alert" className="p-4 text-sm text-rose-800">{stickerError}</p>
                  ) : searching ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-[var(--ink-light)]" />
                    </div>
                  ) : stickers.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {stickers.map((s: any) => (
                        <button
                          key={s.id}
                          onClick={() => {
                            setBlocks([
                              ...blocks,
                              { type: "cat", giphy_id: s.id },
                            ]);
                            setGalleryOpen(false);
                          }}
                          className="rounded-xl border border-[var(--border-mid)] bg-white dark:bg-[var(--muted)] p-1 cursor-pointer hover:scale-105 transition-all h-20 flex items-center justify-center"
                        >
                          <img
                            src={
                              s.images?.fixed_height_small?.url ||
                              s.images?.fixed_height?.url
                            }
                            alt="Sticker"
                            className="max-h-16 object-contain"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-mono text-[var(--ink-light)] text-center py-8">
                      No stickers found
                    </p>
                  )}
                </div>
                <div className="px-4 py-2 border-t border-[var(--border-mid)] text-center">
                  <span className="text-[8px] font-mono uppercase tracking-widest text-[var(--ink-light)]">
                    Powered by GIPHY
                  </span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Time-Capsule Love Letters"
          featureDescription="Write and seal notes now with digital wax that only open on a future date or anniversary."
        />
      </div>
    );
  }

  // READ: the delivery and private reading surface
  if (activeLetter) {
    const content = activeLetter.content as LetterBlock[];
    const to = formatLetterName(activeLetter.recipient_name, "My Love");
    const from = formatLetterName(activeLetter.sender_name, "Always Yours");
    const letterDate = format(parseISO(activeLetter.sent_at), "MMMM d, yyyy");
    const letterHeader = (
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="font-handwriting text-[30px] sm:text-[34px] font-medium leading-tight">
          Dear {to},
        </h1>
        <time
          className="text-xs font-serif tracking-wide tabular-nums opacity-65"
          dateTime={activeLetter.sent_at}
        >
          {letterDate}
        </time>
      </header>
    );
    const signature = (
      <p className="pt-4 text-right font-handwriting text-[26px] sm:text-[29px] font-medium leading-tight">
        With love, {from}
      </p>
    );
    const firstMedia = content.findIndex((block) => block.type !== "text");
    const preview = content.slice(0, firstMedia < 0 ? 12 : Math.min(firstMedia, 12));
    const unfoldInk = (
      <div className="px-7 py-10 sm:px-10 sm:py-12 text-[#4A181F]">
        {letterHeader}
        <div className="space-y-4 py-5">
          {preview.map((block, index) => (
            <p className="font-handwriting text-[24px] sm:text-[27px] leading-[1.45] whitespace-pre-wrap" key={index}>
              {block.type === "text" ? block.value.slice(0, 2500) : null}
            </p>
          ))}
        </div>
        {preview.length === content.length && signature}
      </div>
    );
    const readToggles = [
      { icon: Flame, label: "Warm light", active: candle, toggle: () => setCandle(!candle) },
      { icon: Keyboard, label: "Typewriter", active: typewriter, toggle: () => setTypewriter(!typewriter) },
      ...(typewriter ? [{
        icon: Volume2, label: "Typewriter sound", active: typeSound, toggle: () => {
          if (!typeSound) void getAudioContext()?.resume().catch(() => {});
          setTypeSound(!typeSound);
        },
      }] : []),
    ];

    return (
      <div
        className="relative min-h-screen font-sans transition-colors duration-300"
        style={{
          background: candle
            ? "linear-gradient(160deg, #120C07 0%, #1A120A 100%)"
            : "var(--card)",
        }}
      >
        {errorNotice}{vaultModal}
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[580px] px-4 sm:px-6 pt-5 pb-32">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <button
              onClick={() => {
                setActiveLetter(null);
                setReplayNonce(0);
                setPageError(null);
                fetchLetters();
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-medium cursor-pointer transition-colors"
              style={{
                color: candle ? "rgba(245, 210, 150, 0.84)" : "#59474C",
              }}
            >
              <PikaIcon icon={ArrowLeftDuoStrokeIcon} size={15} /> Inbox
            </button>
            <div className="flex items-center gap-1">
              {readToggles.map(({ icon: Icon, label, active, toggle }) => (
                <button
                  key={label}
                  type="button"
                  onClick={toggle}
                  aria-label={label}
                  aria-pressed={active}
                  title={label}
                  className="grid size-9 place-items-center rounded-full cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active
                      ? candle
                        ? "rgba(245, 200, 120, 0.2)"
                        : "#FFE8F0"
                      : "transparent",
                    color: active
                      ? candle
                        ? "#F7D59C"
                        : "#D13D68"
                      : candle
                      ? "rgba(245, 210, 150, 0.72)"
                      : "#6B4E5D",
                  }}
                >
                  <Icon className="size-4" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setReplayNonce((n) => n + 1)}
                aria-label="Replay opening animation"
                title="Re-seal and unfold again"
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  color: candle ? "rgba(245, 210, 150, 0.8)" : "#6B4E5D",
                }}
              >
                <PikaIcon icon={RefreshDuoStrokeIcon} size={14} />
                <span>Replay</span>
              </button>
            </div>
          </div>
          <LetterEnvelope
            key={`${activeLetter.id}:${replayNonce}`}
            to={to}
            from={from}
            variant={activeLetter.envelope_style}
            alreadyOpen={replayNonce === 0 && Boolean(activeLetter.is_opened)}
            candle={candle}
            ink={unfoldInk}
            onUnseal={() => {
              if (!activeLetter.isShared && user?.id && user.id !== activeLetter.sender_id) {
                shareMoment("letter", activeLetter.id);
              }
            }}
            onRead={async () => {
              if (activeLetter.isShared || !user?.id || user.id === activeLetter.sender_id) return;
              try {
                const response = await fetch("/api/love-letters", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ pairId: pair?.id, id: activeLetter.id }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || "Could not save the opening receipt.");
                if (sessionAlive.current) {
                  setLettersList(previous => previous.map(letter =>
                    letter.id === activeLetter.id ? { ...letter, ...result.letter } : letter));
                }
              } catch (error) {
                if (sessionAlive.current) setPageError(error instanceof Error ? error.message : "Could not save the opening receipt.");
              }
            }}
          >
            <div>
              <LetterStationerySheet variant={activeLetter.envelope_style} candle={candle}>
                <article className="space-y-5">
                  {letterHeader}
                  <div className="space-y-6 py-2">
                    {content.map((block, index: number) =>
                      block.type === "text" ? (
                        <p
                          className="font-handwriting text-[25px] sm:text-[28px] leading-[1.46] whitespace-pre-wrap break-words"
                          key={index}
                        >
                          {typewriter && !reduceReadingMotion ? (
                            <TypewriterText text={block.value || ""} sound={typeSound} />
                          ) : (
                            block.value
                          )}
                        </p>
                      ) : (
                        <div key={index} className="flex justify-center py-2">
                          <div className="max-w-[230px] drop-shadow-[0_10px_18px_rgba(45,25,30,0.18)]">
                            {block.giphy_id ? (
                              <GiphyRenderer giphyId={block.giphy_id} />
                            ) : (
                              block.media_url && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={block.media_url}
                                  alt="Letter attachment"
                                  className="max-w-full rounded-lg"
                                />
                              )
                            )}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                  {signature}
                </article>
              </LetterStationerySheet>

              {/* Quiet Actions Outside the Stationery Sheet */}
              <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={handleExportPNG}
                  disabled={isExporting}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#F5CAD6] bg-white/95 px-5 text-xs font-semibold text-[#1F1619] hover:bg-white cursor-pointer shadow-xs transition-colors"
                >
                  <PikaIcon icon={DownloadBarDownDuoStrokeIcon} size={15} className="text-[#E8527D]" />
                  <span>{isExporting ? "Saving…" : "Save keepsake"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsWriting(true);
                    setStep(1);
                    setToName(formatLetterName(activeLetter.sender_name, ""));
                    setBlocks([{ type: "text", value: "" }]);
                    setActiveLetter(null);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] px-6 text-xs font-semibold text-white cursor-pointer shadow-[0_8px_20px_-6px_rgba(209,61,104,0.45)]"
                >
                  <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
                  <span>Write a reply</span>
                </button>
              </div>
            </div>
          </LetterEnvelope>
        </main>
      </div>
    );
  }


  // INBOX: Sentimental Wax-Sealed Correspondence Desk
  const filteredLetters = lettersList.filter((l) => {
    if (inboxFilter === "received") return l.sender_id !== user?.id;
    if (inboxFilter === "sent") return l.sender_id === user?.id;
    return true;
  });

  const isUnopened = (letter: { sender_id: string; is_opened: boolean; locked?: boolean }) =>
    letter.sender_id !== user?.id && (letter.locked || !letter.is_opened);
  const unread = filteredLetters.filter(isUnopened);
  const read = filteredLetters.filter(letter => !isUnopened(letter));
  const receivedCount = lettersList.filter((l) => l.sender_id !== user?.id).length;
  const sentCount = lettersList.filter((l) => l.sender_id === user?.id).length;

  return (
    <div className="relative min-h-screen sanctuary-page-pane" style={{ background: "var(--bg)" }}>
      {errorNotice}{vaultModal}
      <Navigation />
      <main id="main-content" tabIndex={-1} className="max-w-2xl mx-auto px-5 sm:px-8 pt-20 pb-28 lg:pb-20 space-y-8">
        {vaultBanner}
        {/* Clean Mode Switcher: Love Letters & Digital Bouquets (Pikaicons + Roobert, zero emojis) */}
        <div className="flex items-center justify-center">
          <div className="inline-flex p-1 rounded-full bg-white/85 border border-[#F5CAD6] shadow-2xs">
            <span className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[#FFE8F0] text-[#1F1619] inline-flex items-center gap-1.5">
              <PikaIcon icon={EnvelopeDuoStrokeIcon} size={14} className="text-[#E8527D]" />
              <span>Love Letters</span>
            </span>
            <Link
              href="/bouquet"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-[#736065] hover:text-[#1F1619] transition-colors inline-flex items-center gap-1.5"
            >
              <PikaIcon icon={GiftDuoStrokeIcon} size={14} className="text-[#E8527D]/70" />
              <span>Digital Bouquets</span>
            </Link>
          </div>
        </div>

        {/* Clean Editorial Header with Pairfect Bean IP (Zero slop kicker or clipart square) */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)]/70 pb-5"
        >
          <div className="flex items-center gap-4">
            <CoupleBeansMascot className="w-16 h-12 mx-0 shrink-0 hidden sm:flex" interactive />
            <div className="space-y-1 text-left">
              <h1 className="font-heading font-bold text-3xl sm:text-4xl tracking-[-0.03em] text-[#1F1619] leading-tight">
                Love Letters
              </h1>
              <p className="text-sm text-[#59474C]">
                Wax-sealed notes &amp; time-capsule letters kept privately between the two of you.
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.025, y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setIsWriting(true);
              setStep(1);
            }}
            className="self-start sm:self-center px-5 py-2.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold tracking-tight shadow-[0_10px_24px_-8px_rgba(209,61,104,0.48)] inline-flex items-center gap-2 cursor-pointer shrink-0"
          >
            <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
            <span>Write a letter</span>
          </motion.button>
        </motion.header>

        {olderDraftNotice}
        {/* Unpaired Prompt */}
        {!pair ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-12 flex flex-col items-center gap-5 border border-[#F5CAD6] rounded-[28px] p-8 bg-white/80 shadow-xs"
          >
            <CoupleBeansMascot className="w-28 h-22 mx-auto" interactive />
            <div className="space-y-2 max-w-sm">
              <h2 className="font-heading font-bold text-2xl tracking-[-0.025em] text-[#1F1619]">
                Wax-Sealed Love Letters
              </h2>
              <p className="text-sm text-[#59474C] leading-relaxed">
                Write a letter on cotton stationery, seal it with wax, and download it or share a link. Connect with your partner to send letters to your shared inbox.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsWriting(true);
                  setStep(1);
                }}
                className="px-6 py-2.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold shadow-sm cursor-pointer inline-flex items-center gap-2"
              >
                <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
                <span>Write a letter</span>
              </button>
              <Link
                href="/onboarding"
                className="px-6 py-2.5 rounded-full bg-white border border-[#F5CAD6] text-sm font-semibold text-[#1F1619] hover:border-[#E8527D]/60 transition-colors"
              >
                Connect partner
              </Link>
            </div>
          </motion.div>
        ) : !inboxLoaded ? (
          <p className="py-10 text-center text-sm text-[#59474C]">Your letters could not be loaded. Use Try again to reconnect.</p>
        ) : lettersList.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-14 px-6 rounded-[28px] bg-white/80 border border-[#F5CAD6] flex flex-col items-center gap-4 shadow-xs"
          >
            <MiniEnvelopeEmblem isSealed isLocked={false} isMine={false} />
            <div className="space-y-1 max-w-xs">
              <p className="font-heading font-bold text-xl text-[#1F1619]">
                Your letterbox is waiting
              </p>
              <p className="text-sm text-[#59474C]">
                Write the first wax-sealed note for {formatLetterName(partner?.display_name, "your partner")} to open.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsWriting(true);
                setStep(1);
              }}
              className="mt-1 px-6 py-2.5 rounded-full bg-gradient-to-b from-[#F0628C] to-[#D13D68] text-white text-sm font-semibold shadow-sm cursor-pointer inline-flex items-center gap-2"
            >
              <PikaIcon icon={PencilEditDuoStrokeIcon} size={15} />
              <span>Write your first letter</span>
            </button>
          </motion.div>
        ) : (
          <div className="space-y-5">
            {/* Quiet Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-full bg-white border border-[#F5CAD6]">
                {(
                  [
                    { id: "all", label: `All (${lettersList.length})` },
                    { id: "received", label: `Received (${receivedCount})` },
                    { id: "sent", label: `Sent (${sentCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInboxFilter(tab.id)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      inboxFilter === tab.id
                        ? "bg-[#E8527D] text-white"
                        : "text-[#59474C] hover:text-[#1F1619]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <p className="text-xs font-medium text-[#736065]">
                Tap any envelope to unseal &amp; read
              </p>
            </div>

            {filteredLetters.length === 0 ? (
              <div className="rounded-3xl bg-white/75 border border-[#F5CAD6] py-10 px-6 text-center text-sm text-[#736065]">
                No letters in this folder yet.
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Unopened / Sealed Heirloom Envelopes */}
                {unread.map((l, i) => {
                  const isLocked = Boolean(l.locked);
                  const senderDisplay = formatLetterName(l.sender_name, "Your Partner");

                  return (
                    <motion.button
                      key={l.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => !isLocked && handleUnseal(l)}
                      className={`w-full text-left group ${
                        isLocked ? "cursor-default opacity-85" : "cursor-pointer"
                      }`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06, ease: [0.23, 1, 0.32, 1] }}
                      whileHover={!isLocked ? { y: -2 } : undefined}
                      whileTap={!isLocked ? { scale: 0.99 } : undefined}
                    >
                      <div
                        className="relative rounded-[22px] border border-[#E2C8A5] px-5 py-4 flex items-center justify-between gap-4 transition-shadow group-hover:shadow-[0_14px_30px_-10px_rgba(128,32,48,0.18)]"
                        style={{
                          background: "linear-gradient(180deg, #FFFDF9 0%, #F8EFE0 100%)",
                          boxShadow: "0 8px 22px -10px rgba(102, 58, 36, 0.18)",
                        }}
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <MiniEnvelopeEmblem isSealed isLocked={isLocked} isMine={false} />
                          <div className="min-w-0">
                            <p className="font-heading font-bold text-base text-[#1F1619] truncate">
                              From {senderDisplay}
                            </p>
                            {isLocked ? (
                              <p className="text-xs font-medium text-[#8A1C2D] mt-0.5">
                                Time-capsule · Unseals {format(parseISO(l.unseal_at), "MMMM d, yyyy")}
                              </p>
                            ) : (
                              <p className="text-xs font-medium text-[#7C5A46] mt-0.5">
                                {format(parseISO(l.sent_at), "MMMM d, yyyy")} · Wax-sealed for you
                              </p>
                            )}
                          </div>
                        </div>

                        {!isLocked && (
                          <span className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A1C2D] group-hover:translate-x-0.5 transition-transform">
                            <span className="hidden sm:inline">Break seal</span>
                            <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}

                {unread.length > 0 && read.length > 0 && (
                  <div className="flex items-center gap-3 py-1">
                    <div className="flex-1 h-px bg-[#F5CAD6]/80" />
                    <span className="text-[11px] font-medium text-[#7A5665]">
                      Keepsake archive
                    </span>
                    <div className="flex-1 h-px bg-[#F5CAD6]/80" />
                  </div>
                )}

                {/* Sent & Opened Heirloom Envelopes */}
                {read.map((l, i) => {
                  const isMine = l.sender_id === user?.id;
                  const titleName = isMine
                    ? `To ${formatLetterName(l.recipient_name, formatLetterName(partner?.display_name, "Your Partner"))}`
                    : `From ${formatLetterName(l.sender_name, "Your Partner")}`;
                  const isFutureLocked = Boolean(l.locked || l.scheduled);

                  return (
                    <motion.button
                      key={l.id}
                      type="button"
                      onClick={() => handleUnseal(l)}
                      className="w-full text-left cursor-pointer group"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: (unread.length + i) * 0.05, ease: [0.23, 1, 0.32, 1] }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.99 }}
                    >
                      <div className="rounded-[22px] bg-white border border-[#F5CAD6]/90 px-5 py-4 flex items-center justify-between gap-4 shadow-[0_6px_18px_-10px_rgba(54,28,22,0.14)] group-hover:border-[#E8527D]/55 group-hover:shadow-[0_12px_26px_-10px_rgba(54,28,22,0.2)] transition-all">
                        <div className="flex items-center gap-4 min-w-0">
                          <MiniEnvelopeEmblem
                            isSealed={false}
                            isLocked={isFutureLocked}
                            isMine={isMine}
                          />
                          <div className="min-w-0">
                            <p className="font-heading font-bold text-[15.5px] text-[#1F1619] truncate">
                              {titleName}
                            </p>
                            <p className="text-xs font-medium text-[#736065] mt-0.5 tabular-nums">
                              {format(parseISO(l.sent_at), "MMMM d, yyyy")}
                              {" · "}
                              {isFutureLocked
                                ? `Scheduled for ${format(parseISO(l.unseal_at), "MMM d, yyyy")}`
                                : isMine
                                ? l.is_opened
                                  ? "Opened"
                                  : "Sealed & delivered"
                                : "Opened keepsake"}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 w-8 h-8 rounded-full bg-[#FFF4F7] group-hover:bg-[#FFE4EC] text-[#E8527D] flex items-center justify-center transition-colors">
                          <PikaIcon icon={ArrowRightDuoStrokeIcon} size={15} />
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <PlusPaywallModal
          isOpen={isPaywallOpen}
          onClose={() => setIsPaywallOpen(false)}
          featureTitle="Time-Capsule Love Letters"
          featureDescription="Write and seal notes now with digital wax that only open on a future date or anniversary."
        />
      </main>
    </div>
  );
}

export default function LoveLetterPage() {
  const { user, pair } = useAuth();
  const pairId = pair?.status === "active" ? pair.id : "unpaired";
  return <LoveLetterContent key={`${user?.id || "guest"}:${pairId}`} />;
}
