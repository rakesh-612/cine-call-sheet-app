import type { Scene } from "./types";

export type SceneDraft = Omit<Scene, "id">;

// 14:30, 9.15, 6:15 pm, 7pm, 10 am
const TIME_RE =
  /\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?![\d:])/i;
// "Sc 12A", "Scene 4", "#7", "12." at the start of the line
const NUMBER_RE = /^\s*(?:sc(?:ene)?\.?\s*|#\s*)?(\d{1,4}[A-Za-z]?)\b[.):]?/i;
const EDGE_JUNK = /^[\s\-–—:|,.;]+|[\s\-–—:|,.;]+$/g;

function findTime(line: string): { time: string; match: string } | null {
  // Look at every candidate and take the first that is clearly a time:
  // it has minutes ("14:30") or an am/pm marker ("7pm").
  const re = new RegExp(TIME_RE.source, "gi");
  for (const m of line.matchAll(re)) {
    const [whole, hRaw, min, ampm] = m;
    if (min === undefined && !ampm) continue;
    let h = Number(hRaw);
    const minutes = Number(min ?? "0");
    const marker = (ampm ?? "").toLowerCase().replace(/\./g, "");
    if (marker && (h < 1 || h > 12)) continue;
    if (marker === "pm" && h < 12) h += 12;
    if (marker === "am" && h === 12) h = 0;
    if (h > 23 || minutes > 59) continue;
    return {
      time: `${String(h).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
      match: whole,
    };
  }
  return null;
}

/**
 * Turns a pasted scene list into scenes, one per line. Each line needs a time;
 * a scene number at the start is used when present. Lines without a time are
 * reported back so nothing is lost silently.
 */
export function parseSceneList(text: string): {
  scenes: SceneDraft[];
  skipped: string[];
} {
  const scenes: SceneDraft[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const found = findTime(line);
    if (!found) {
      skipped.push(line);
      continue;
    }
    let rest = line.replace(found.match, " ");
    const num = rest.match(NUMBER_RE);
    if (num) rest = rest.slice(num[0].length);
    const description = rest
      .replace(/\s+[-–—|]\s+/g, ", ")
      .replace(/\s{2,}/g, " ")
      .replace(EDGE_JUNK, "");
    const number = num ? num[1].toUpperCase() : String(scenes.length + 1);
    scenes.push({
      number,
      description: description || `Scene ${number}`,
      time: found.time,
    });
  }
  return { scenes, skipped };
}
