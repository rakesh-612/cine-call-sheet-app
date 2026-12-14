import { compareTimes } from "./time";
import type { Sheet, Time } from "./types";

export type TimelineKind = "crew" | "cast" | "scene";

export interface TimelineRow {
  key: string;
  kind: TimelineKind;
  time: Time;
  title: string;
  detail: string;
}

const KIND_ORDER: Record<TimelineKind, number> = { crew: 0, cast: 1, scene: 2 };

/**
 * Everything that happens on the day, in time order: the general crew call,
 * each cast member's call and each scene. When two things share a time,
 * crew comes before cast, and cast before the scene they are needed for.
 */
export function buildTimeline(sheet: Sheet): TimelineRow[] {
  const rows: TimelineRow[] = [];
  if (sheet.day.callTime) {
    rows.push({
      key: "crew",
      kind: "crew",
      time: sheet.day.callTime,
      title: "General crew call",
      detail: sheet.day.location,
    });
  }
  for (const c of sheet.cast) {
    rows.push({
      key: `cast-${c.id}`,
      kind: "cast",
      time: c.callTime,
      title: `${c.name} on set`,
      detail: `Playing ${c.character}`,
    });
  }
  for (const s of sheet.scenes) {
    rows.push({
      key: `scene-${s.id}`,
      kind: "scene",
      time: s.time,
      title: `Scene ${s.number}`,
      detail: s.description,
    });
  }
  return rows.sort(
    (a, b) =>
      compareTimes(a.time, b.time) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind],
  );
}

export function byTime<T>(get: (item: T) => Time) {
  return (a: T, b: T) => compareTimes(get(a), get(b));
}
