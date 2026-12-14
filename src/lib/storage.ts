import { emptySheet, type Sheet } from "./types";

const KEY = "cine.callsheet.v1";

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Accepts anything (old saves, shared links) and returns a well-formed Sheet. */
export function normaliseSheet(input: unknown): Sheet {
  const base = emptySheet();
  if (!input || typeof input !== "object") return base;
  const o = input as Record<string, unknown>;
  const day = (o.day ?? {}) as Record<string, unknown>;
  const list = (v: unknown) =>
    (Array.isArray(v)
      ? v.filter((x) => x && typeof x === "object")
      : []) as Record<string, unknown>[];
  return {
    day: {
      title: str(day.title),
      date: str(day.date),
      location: str(day.location),
      callTime: str(day.callTime),
    },
    scenes: list(o.scenes).map((s, i) => ({
      id: str(s.id) || `s${i}`,
      number: str(s.number),
      description: str(s.description),
      time: str(s.time),
    })),
    cast: list(o.cast).map((c, i) => ({
      id: str(c.id) || `c${i}`,
      name: str(c.name),
      character: str(c.character),
      callTime: str(c.callTime),
    })),
  };
}

export function loadSheet(storage: Storage = localStorage): Sheet {
  try {
    const raw = storage.getItem(KEY);
    return raw ? normaliseSheet(JSON.parse(raw)) : emptySheet();
  } catch {
    return emptySheet();
  }
}

export function saveSheet(
  sheet: Sheet,
  storage: Storage = localStorage,
): boolean {
  try {
    storage.setItem(KEY, JSON.stringify(sheet));
    return true;
  } catch {
    return false; // private mode or storage full: the app keeps working, just without saving
  }
}
