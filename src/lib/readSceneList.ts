import { parseSceneList, type SceneDraft } from "./parse";

export interface ReadResult {
  scenes: SceneDraft[];
  skipped: string[];
  source: "ai" | "parser";
}

/**
 * Asks the server's AI helper to read a pasted scene list. If the helper is not
 * configured, busy or unreachable, the built-in parser reads it instead, so the
 * feature always works.
 */
export async function readSceneList(
  text: string,
  fetcher: typeof fetch = fetch,
): Promise<ReadResult> {
  try {
    const res = await fetcher("/api/parse-scenes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        scenes?: SceneDraft[];
        skipped?: string[];
      };
      if (Array.isArray(data.scenes)) {
        return {
          scenes: data.scenes,
          skipped: data.skipped ?? [],
          source: "ai",
        };
      }
    }
  } catch {
    // offline or no server: fall through
  }
  return { ...parseSceneList(text), source: "parser" };
}
