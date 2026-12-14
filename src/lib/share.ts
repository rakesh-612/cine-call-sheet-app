import { normaliseSheet } from "./storage";
import { formatDate, formatTimeText } from "./time";
import { buildTimeline } from "./timeline";
import type { Sheet } from "./types";

/*
 * There is no server, so a shared sheet travels inside its link:
 * compact JSON, UTF-8, base64url, after "#/sheet/".
 */
type Packed = [
  string,
  string,
  string,
  string,
  [string, string, string][],
  [string, string, string][],
];

export function encodeSheet(sheet: Sheet): string {
  const packed: Packed = [
    sheet.day.title,
    sheet.day.date,
    sheet.day.location,
    sheet.day.callTime,
    sheet.scenes.map((s) => [s.number, s.description, s.time]),
    sheet.cast.map((c) => [c.name, c.character, c.callTime]),
  ];
  const bytes = new TextEncoder().encode(JSON.stringify(packed));
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSheet(code: string): Sheet | null {
  try {
    const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const json = new TextDecoder().decode(
      Uint8Array.from(bin, (c) => c.charCodeAt(0)),
    );
    const p = JSON.parse(json) as Packed;
    if (!Array.isArray(p) || p.length !== 6) return null;
    return normaliseSheet({
      day: { title: p[0], date: p[1], location: p[2], callTime: p[3] },
      scenes: (p[4] ?? []).map(([number, description, time], i) => ({
        id: `s${i}`,
        number,
        description,
        time,
      })),
      cast: (p[5] ?? []).map(([name, character, callTime], i) => ({
        id: `c${i}`,
        name,
        character,
        callTime,
      })),
    });
  } catch {
    return null;
  }
}

export function shareUrl(
  sheet: Sheet,
  base = `${location.origin}${location.pathname}`,
): string {
  return `${base}#/sheet/${encodeSheet(sheet)}`;
}

/** A plain-text version for group chats that strip links. */
export function sheetAsText(sheet: Sheet): string {
  const { day } = sheet;
  const header = [
    day.title || "Call sheet",
    formatDate(day.date),
    day.location,
    day.callTime ? `General call: ${formatTimeText(day.callTime)}` : "",
  ].filter(Boolean);
  const rows = buildTimeline(sheet).map(
    (r) =>
      `${formatTimeText(r.time)}  ${r.title}${r.detail ? `, ${r.detail}` : ""}`,
  );
  return [...header, "", ...rows].join("\n");
}
