"use client";

import { Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  BookOpen, Brain, ChevronDown, ChevronRight, CircleHelp, Disc3, Heart,
  MessagesSquare, NotebookTabs, Puzzle, Timer, type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import Navigation from "@/components/navigation";
import { DateRoom } from "@/components/ui/date-room";
import { showPress } from "@/components/ui/press-feedback";
import RoomLink from "@/components/ui/room-link";
import styles from "./activities.module.css";

const moods = {
  quick: "Quick & playful",
  romantic: "Deep & romantic",
  debate: "Quizzes & debates",
  coop: "Chill & co-op",
};
type Mood = keyof typeof moods;
type View = "all" | "games" | "keepsakes" | Mood;

type Activity = {
  title: string;
  href: string;
  description: string;
  moods: Mood[];
  duration?: string;
  players?: string;
} & ({ icon: LucideIcon } | { art: string });

const games: Activity[] = [
  { title: "Love Match", href: "/play/love-match", icon: Heart, description: "Answer separately, then compare.", duration: "3 min", players: "For two", moods: ["quick", "debate"] },
  { title: "Know Me Quiz", href: "/quiz", icon: CircleHelp, description: "Guess each other’s answers.", duration: "5 min", players: "For two", moods: ["quick", "debate"] },
  { title: "Date Roulette", href: "/roulette", icon: Disc3, description: "Spin for dinner, a treat or a plan.", duration: "1 min", players: "Solo or two", moods: ["quick", "coop"] },
  { title: "IQ Duel", href: "/iq-duel", icon: Brain, description: "Race through memory and logic rounds.", duration: "3 min", players: "For two", moods: ["quick", "debate"] },
  { title: "Riddle Night", href: "/riddle", icon: Puzzle, description: "Solve a puzzle against the clock.", duration: "5 min", players: "For two", moods: ["coop", "debate"] },
  { title: "Between the Lines", href: "/vibe-judge", icon: MessagesSquare, description: "Pick a topic and take opposite sides.", duration: "5–10 min", players: "For two", moods: ["debate"] },
];

const keepsakes: Activity[] = [
  { title: "Shared Wall", href: "/moments", icon: NotebookTabs, description: "Pin photos or browse your archive.", moods: [] },
  { title: "Love Letters", href: "/love-letter", art: "letter", description: "Seal a letter for now or later.", duration: "5–10 min", moods: ["romantic"] },
  { title: "Floral Studio", href: "/bouquet", art: "flowers", description: "Choose flowers, a wrap and a ribbon.", duration: "3 min", moods: ["romantic"] },
  { title: "Whisper Radio", href: "/whisper", art: "radio", description: "Record a message or tune in.", moods: ["romantic", "coop"] },
  { title: "Mixtape", href: "/mixtape", art: "cassette", description: "Put your songs on a shared tape.", duration: "10 min", moods: ["romantic", "coop"] },
  { title: "Gratitude Jar", href: "/gratitude-jar", art: "jar", description: "Leave a note or draw one.", duration: "2 min", moods: ["romantic", "coop"] },
];

const quiet: Activity[] = [
  { title: "Focus", href: "/focus", icon: Timer, description: "Start a shared study or work timer.", duration: "25 min", moods: ["coop"] },
  { title: "Stories & Archive", href: "/stories", icon: BookOpen, description: "Read and save your stories.", moods: ["romantic", "debate"] },
];

function Section({ title, items }: { title: string; items: Activity[] }) {
  if (!items.length) return null;
  return (
    <section className={styles.section} aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {items.map(item => (
          <li key={item.href}>
            <RoomLink href={item.href} className={styles.entry}>
              {"art" in item
                ? <Image src={`/keepsakes/${item.art}.webp`} alt="" width={54} height={54} unoptimized />
                : <span className={styles.symbol}><item.icon aria-hidden="true" size={21} strokeWidth={1.7} /></span>}
              <div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              <small>{item.duration}{item.players && <span>{item.players}</span>}</small>
              <ChevronRight size={16} aria-hidden="true" />
            </RoomLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

function readView(value: string | null): View {
  if (value === "games" || value === "keepsakes") return value;
  return value && Object.hasOwn(moods, value) ? value as Mood : "all";
}

function chooseView(view: View) {
  const url = new URL(window.location.href);
  if (view === "all") url.searchParams.delete("show");
  else url.searchParams.set("show", view);
  window.history.replaceState(null, "", url);
}

function Activities() {
  const { partner, authStatus, pairingStatus } = useAuth();
  const paired = pairingStatus === "active";
  const view = readView(useSearchParams().get("show"));
  const mood = view === "all" || view === "games" || view === "keepsakes" ? null : view;
  const filter = (items: Activity[]) => mood ? items.filter(item => item.moods.includes(mood)) : items;
  const play = view === "keepsakes" ? [] : filter(games);
  const make = view === "games" ? [] : filter(keepsakes);
  const relax = view === "games" || view === "keepsakes" ? [] : filter(quiet);
  const booth = view === "all" || mood === "quick" || mood === "romantic" || mood === "coop";
  const cinema = view === "all" || mood === "romantic" || mood === "coop";
  const total = play.length + make.length + relax.length + Number(booth) + Number(cinema);

  return (
    <>
      <Navigation keepsakesView={view === "keepsakes"} onActivityView={chooseView} />
      <main id="main-content" className={styles.main}>
        <header className={styles.header}>
          <h1>Activities</h1>
          {authStatus === "authenticated" && pairingStatus !== "unavailable" && pairingStatus !== "loading" && (
            <RoomLink href={paired ? "/profile" : "/onboarding"}>
              <span>{paired ? partner?.display_name?.trim() || "Your partner" : "Invite your partner"}</span>
              <ChevronRight size={15} aria-hidden="true" />
            </RoomLink>
          )}
        </header>
        <div role="group" aria-label="Show activities" className={styles.controls}>
          {(["all", "games", "keepsakes"] as const).map(key => (
            <button key={key} type="button" onPointerDownCapture={showPress} aria-pressed={view === key} onClick={() => chooseView(key)}>
              {key === "all" ? "All" : key === "games" ? "Games" : "Keepsakes"}
            </button>
          ))}
          <label className={styles.mood} onPointerDownCapture={showPress} data-active={!!mood}>
            Mood <ChevronDown size={14} aria-hidden="true" />
            <select aria-label="Browse by mood" value={mood ?? ""} onChange={event => chooseView(readView(event.target.value))}>
              <option value="">All moods</option>
              {Object.entries(moods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <p role="status" className={mood ? styles.result : "sr-only"}>
          {mood ? moods[mood] : view === "all" ? "All" : view} · {total} activities
        </p>
        {booth && (
          <section aria-label="Date night" className={styles.rooms}>
            <h2 className="sr-only">Date night</h2>
            <DateRoom object="camera" />
            {cinema && <DateRoom object="projector" />}
          </section>
        )}
        <div className={styles.groups} data-single={!play.length || !make.length}>
          <Section title="Games" items={play} />
          <Section title="Keepsakes" items={make} />
          <Section title="Quiet time" items={relax} />
        </div>
      </main>
    </>
  );
}

export default function GamesHubPage() {
  return (
    <div className="min-h-dvh bg-white sanctuary-page-pane transition-none!">
      <Suspense fallback={<main className={styles.main} role="status">Opening activities…</main>}>
        <Activities />
      </Suspense>
    </div>
  );
}
