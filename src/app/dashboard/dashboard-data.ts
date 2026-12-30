"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface LetterSummary {
  id: string;
  sender_id?: string;
  sent_at?: string;
  content?: unknown;
}

interface MomentSummary {
  id: string;
  title?: string;
  created_at?: string;
}

interface GratitudeSummary {
  id: string;
  user_id?: string;
  created_at?: string;
  content?: unknown;
}

interface MixtapeSummary {
  id?: string;
  title?: string;
}

interface WhisperSummary {
  frequency?: number;
  title?: string;
}

export interface DashboardSummary {
  counts: { letters: number; moments: number; gratitude: number; mixtapes: number };
  recentLetters: LetterSummary[];
  recentMoments: MomentSummary[];
  recentGratitude: GratitudeSummary[];
  latestMixtape: MixtapeSummary | null;
}

export interface MilestoneInfo {
  next: { days: number; label: string };
  daysToGo: number;
  percent: number;
}

export interface DaysTogetherInfo {
  daysTogether: number;
  anniversaryNotSet: boolean;
  anniversaryDateFormatted: string;
}

export interface NextAnniversaryInfo {
  daysUntil: number;
  dateFormatted: string;
}

export interface TodayRitualPrompt {
  prompt: string;
  greeting: string;
}

const DAY_MS = 86_400_000;

const MILESTONES: ReadonlyArray<{ days: number; label: string }> = [
  { days: 7, label: "1 Week" },
  { days: 14, label: "2 Weeks" },
  { days: 30, label: "1 Month" },
  { days: 50, label: "50 Days" },
  { days: 100, label: "100 Days" },
  { days: 180, label: "6 Months" },
  { days: 200, label: "200 Days" },
  { days: 365, label: "1 Year" },
  { days: 500, label: "500 Days" },
  { days: 730, label: "2 Years" },
  { days: 1000, label: "1,000 Days" },
];

function parseCalendarDate(
  iso?: string | null
): { year: number; month: number; day: number } | null {
  if (!iso || typeof iso !== "string") return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const probe = new Date(year, month - 1, day);
    if (
      probe.getFullYear() !== year ||
      probe.getMonth() !== month - 1 ||
      probe.getDate() !== day
    ) {
      return null;
    }
    return { year, month, day };
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs)) return null;
  const date = new Date(parsedMs);
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

function clampDayInMonth(year: number, month: number, day: number): number {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.min(day, maxDay);
}

export function computeDaysTogether(
  targetDateISO?: string | null,
  nowMs: number = Date.now()
): DaysTogetherInfo {
  const parsed = parseCalendarDate(targetDateISO);
  if (!parsed) {
    return {
      daysTogether: 1,
      anniversaryNotSet: true,
      anniversaryDateFormatted: "",
    };
  }

  const now = new Date(nowMs);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const startUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const diffDays = Math.round((todayUtc - startUtc) / DAY_MS);
  const anniversaryDateFormatted = new Date(
    parsed.year,
    parsed.month - 1,
    parsed.day
  ).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return {
    daysTogether: Math.max(1, diffDays + 1),
    anniversaryNotSet: false,
    anniversaryDateFormatted,
  };
}

export function computeNextAnniversary(
  targetDateISO?: string | null,
  nowMs: number = Date.now()
): NextAnniversaryInfo | null {
  const parsed = parseCalendarDate(targetDateISO);
  if (!parsed) return null;

  const now = new Date(nowMs);
  const currentYear = now.getFullYear();
  const todayUtc = Date.UTC(currentYear, now.getMonth(), now.getDate());

  let nextAnnivYear = currentYear;
  let nextAnnivDay = clampDayInMonth(nextAnnivYear, parsed.month, parsed.day);
  let nextAnnivUtc = Date.UTC(nextAnnivYear, parsed.month - 1, nextAnnivDay);

  if (
    nextAnnivUtc < todayUtc ||
    (nextAnnivUtc === todayUtc && parsed.year >= currentYear)
  ) {
    nextAnnivYear = currentYear + 1;
    nextAnnivDay = clampDayInMonth(nextAnnivYear, parsed.month, parsed.day);
    nextAnnivUtc = Date.UTC(nextAnnivYear, parsed.month - 1, nextAnnivDay);
  }

  const dateFormatted = new Date(nextAnnivUtc).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  return {
    daysUntil: Math.round((nextAnnivUtc - todayUtc) / DAY_MS),
    dateFormatted,
  };
}

export function computeDaysUntilAnniversary(
  targetDateISO?: string | null,
  nowMs: number = Date.now()
): number | null {
  return computeNextAnniversary(targetDateISO, nowMs)?.daysUntil ?? null;
}

export function getUpcomingMilestone(currentDays: number): MilestoneInfo {
  const safeDays =
    Number.isFinite(currentDays) && currentDays > 0 ? Math.floor(currentDays) : 1;
  const next = MILESTONES.find((m) => m.days > safeDays) ?? {
    days: safeDays + 100,
    label: `${(safeDays + 100).toLocaleString("en-US")} Days`,
  };
  const daysToGo = next.days - safeDays;
  const percent = Math.min(100, Math.max(5, Math.round((safeDays / next.days) * 100)));
  return { next, daysToGo, percent };
}

export function getTodayRitualPrompt(hour: number): TodayRitualPrompt {
  const normalizedHour =
    ((Math.floor(Number.isFinite(hour) ? hour : 12) % 24) + 24) % 24;

  if (normalizedHour >= 5 && normalizedHour <= 11) {
    return {
      greeting: "Good morning",
      prompt: "What made you smile this morning?",
    };
  }
  if (normalizedHour >= 12 && normalizedHour <= 17) {
    return {
      greeting: "Good afternoon",
      prompt: "What made you smile today?",
    };
  }
  if (normalizedHour >= 18 && normalizedHour <= 22) {
    return {
      greeting: "Good evening",
      prompt: "One small thing you loved today?",
    };
  }
  return {
    greeting: "Good evening",
    prompt: "Leave a quiet note for tomorrow morning?",
  };
}

interface WhisperOverview {
  count: number;
  latest: WhisperSummary | null;
}

type Snapshot<T> = {
  status: "idle" | "loading" | "ready" | "error";
  data?: T;
  connectionChanged?: boolean;
};

const idle = { status: "idle" } as const;
const getServerSnapshot = () => idle;
const CACHE_FRESHNESS_MS = 30_000;
const REQUEST_DEADLINE_MS = 12_000;

function createDashboardResource<T>(read: (body: unknown) => T) {
  const listeners = new Set<() => void>();
  let entry: { key: string; snapshot: Snapshot<T>; updatedAt: number } | undefined;

  function publish(key: string, snapshot: Snapshot<T>, updatedAt: number) {
    entry = { key, snapshot, updatedAt };
    for (const listener of listeners) listener();
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot(key: string | null): Snapshot<T> {
      return entry?.key === key ? entry.snapshot : idle;
    },
    load(key: string, url: string, force: boolean) {
      const previous = entry?.key === key ? entry : undefined;
      if (!force && previous?.snapshot.status === "ready" &&
          Date.now() - previous.updatedAt < CACHE_FRESHNESS_MS) return;

      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_DEADLINE_MS)]);
      const cached = previous?.snapshot.data;
      const updatedAt = previous?.updatedAt ?? 0;
      publish(key, { status: "loading", data: cached }, updatedAt);
      const pending = entry;

      void (async () => {
        let connectionChanged = false;
        try {
          const response = await fetch(url, { signal });
          if (!response.ok) {
            connectionChanged = [401, 403, 404, 409].includes(response.status);
            throw new Error(`Dashboard request failed (${response.status})`);
          }
          const data = read(await response.json());
          signal.throwIfAborted();
          if (entry === pending && !controller.signal.aborted) {
            publish(key, { status: "ready", data }, Date.now());
          }
        } catch {
          if (entry === pending && !controller.signal.aborted) {
            publish(key, { status: "error", data: connectionChanged ? undefined : cached, connectionChanged }, updatedAt);
          }
        }
      })();

      return () => {
        controller.abort();
        if (entry === pending) {
          publish(key, cached === undefined ? idle : { status: "ready", data: cached }, updatedAt);
        }
      };
    },
  };
}

const summaryResource = createDashboardResource<DashboardSummary>((body) => {
  const data = body as (Omit<DashboardSummary, "counts"> & {
    counts?: Partial<DashboardSummary["counts"]>;
  }) | null;
  if (
    !data?.counts ||
    !Array.isArray(data.recentLetters) ||
    !Array.isArray(data.recentMoments) ||
    !Array.isArray(data.recentGratitude)
  ) {
    throw new Error("Invalid dashboard summary");
  }
  return {
    ...data,
    counts: {
      letters: typeof data.counts.letters === "number" ? data.counts.letters : 0,
      moments: typeof data.counts.moments === "number" ? data.counts.moments : 0,
      gratitude: typeof data.counts.gratitude === "number" ? data.counts.gratitude : 0,
      mixtapes: typeof data.counts.mixtapes === "number" ? data.counts.mixtapes : 0,
    },
  };
});

const whisperResource = createDashboardResource<WhisperOverview>((body) => {
  if (!Array.isArray(body)) throw new Error("Invalid Whisper response");
  const first = body[0] as WhisperSummary | undefined;
  return {
    count: body.length,
    latest: first ? { title: first.title, frequency: first.frequency } : null,
  };
});

export function useDashboardData(userId?: string, pairId?: string) {
  const key = userId && pairId ? `${userId}:${pairId}` : null;
  const [retry, setRetry] = useState(0);
  const summary = useSyncExternalStore(
    summaryResource.subscribe,
    () => summaryResource.snapshot(key),
    getServerSnapshot,
  );
  const whispers = useSyncExternalStore(
    whisperResource.subscribe,
    () => whisperResource.snapshot(key),
    getServerSnapshot,
  );

  useEffect(() => {
    if (!key || !pairId) return;
    return summaryResource.load(
      key,
      `/api/dashboard-summary?pairId=${encodeURIComponent(pairId)}`,
      retry > 0,
    );
  }, [key, pairId, retry]);

  useEffect(() => {
    if (!key || !pairId) return;
    return whisperResource.load(key, `/api/whisper?pairId=${encodeURIComponent(pairId)}`, false);
  }, [key, pairId]);

  return { summary, whispers, retrySummary: () => setRetry((attempt) => attempt + 1) };
}
