import type { DashboardSummary } from "./dashboard-data";

type Event = {
  id: string;
  type: "letter" | "gratitude" | "moment";
  actor?: string;
  title?: string;
  timestamp: number;
  count: number;
};

// Group consecutive items from the fetched preview only. A memory has its own title.
export function recentActivity(summary: DashboardSummary | null | undefined, userId: string | undefined, partner: string) {
  if (!summary) return [];
  const events: Event[] = [];
  for (const letter of summary.recentLetters) {
    events.push({ id: letter.id, type: "letter", actor: letter.sender_id, timestamp: Date.parse(letter.sent_at ?? "") || 0, count: 1 });
  }
  for (const note of summary.recentGratitude) {
    events.push({ id: note.id, type: "gratitude", actor: note.user_id, timestamp: Date.parse(note.created_at ?? "") || 0, count: 1 });
  }
  for (const moment of summary.recentMoments) {
    events.push({ id: moment.id, type: "moment", title: moment.title, timestamp: Date.parse(moment.created_at ?? "") || 0, count: 1 });
  }

  const groups: Event[] = [];
  for (const item of events.sort((a, b) => b.timestamp - a.timestamp)) {
    const prior = groups.at(-1);
    if (item.type !== "moment" && item.actor && prior?.type === item.type && item.actor === prior.actor &&
        item.timestamp && new Date(item.timestamp).toDateString() === new Date(prior.timestamp).toDateString()) {
      prior.count++;
    } else {
      groups.push(item);
    }
  }

  return groups.slice(0, 3).map(({ id, type, title, actor, timestamp, count }) => {
    const mine = actor === userId;
    const subject = mine ? "You" : partner;
    const key = type + "-" + id;
    if (type === "moment") {
      return { key, timestamp, href: "/moments", art: "camera", text: title || "Added a memory" };
    }
    if (type === "letter") {
      const object = count === 1 ? "a letter" : count + " letters";
      return { key, timestamp, href: "/love-letter", art: "letter", text: (mine ? "You wrote " : partner + " sent you ") + object };
    }
    const object = count === 1 ? "a gratitude note" : count + " gratitude notes";
    return { key, timestamp, href: "/gratitude-jar", art: "jar", text: subject + " added " + object };
  });
}
