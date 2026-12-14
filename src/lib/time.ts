import type { Time } from "./types";

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(t: string): t is Time {
  return TIME_RE.test(t);
}

/** "06:30" -> { clock: "6:30", period: "AM" }. Empty or bad input gives a placeholder. */
export function formatTime(t: Time): { clock: string; period: string } {
  if (!isValidTime(t)) return { clock: "--:--", period: "" };
  const [h, m] = t.split(":").map(Number);
  return {
    clock: `${h % 12 || 12}:${String(m).padStart(2, "0")}`,
    period: h >= 12 ? "PM" : "AM",
  };
}

export function formatTimeText(t: Time): string {
  const { clock, period } = formatTime(t);
  return period ? `${clock} ${period}` : clock;
}

/** Sorts valid times first, in order; anything without a time goes last. */
export function compareTimes(a: Time, b: Time): number {
  const va = isValidTime(a);
  const vb = isValidTime(b);
  if (va && vb) return a.localeCompare(b);
  if (va) return -1;
  if (vb) return 1;
  return 0;
}

/** "2026-12-19" -> "Saturday, 19 December 2026". */
export function formatDate(
  date: string,
  style: "long" | "short" = "long",
): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(
    "en-GB",
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { weekday: "short", day: "numeric", month: "short" },
  );
}
