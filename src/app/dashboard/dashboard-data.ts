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

interface DashboardSummary {
  counts: { letters: number; gratitude: number; mixtapes: number };
  recentLetters: LetterSummary[];
  recentMoments: MomentSummary[];
  recentGratitude: GratitudeSummary[];
  latestMixtape: MixtapeSummary | null;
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
  const data = body as DashboardSummary | null;
  if (!data?.counts || !Array.isArray(data.recentLetters) ||
      !Array.isArray(data.recentMoments) || !Array.isArray(data.recentGratitude)) {
    throw new Error("Invalid dashboard summary");
  }
  return data;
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
