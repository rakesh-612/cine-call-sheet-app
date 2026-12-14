import { describe, expect, it, vi } from "vitest";
import { readSceneList } from "./readSceneList";

const reply = (status: number, body: unknown) =>
  vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );

describe("readSceneList", () => {
  it("uses the AI helper when it answers", async () => {
    const fetcher = reply(200, {
      scenes: [{ number: "3", description: "Car", time: "19:00" }],
      skipped: [],
    });
    const out = await readSceneList("anything", fetcher);
    expect(out.source).toBe("ai");
    expect(out.scenes).toEqual([
      { number: "3", description: "Car", time: "19:00" },
    ]);
    expect(fetcher).toHaveBeenCalledWith(
      "/api/parse-scenes",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("falls back to the built-in parser when the helper is not configured", async () => {
    const out = await readSceneList(
      "Sc 9 Harbour wall 15:00",
      reply(503, { error: "not configured" }),
    );
    expect(out.source).toBe("parser");
    expect(out.scenes).toEqual([
      { number: "9", description: "Harbour wall", time: "15:00" },
    ]);
  });

  it("falls back when offline", async () => {
    const out = await readSceneList(
      "4 Kitchen 10:00",
      vi.fn().mockRejectedValue(new TypeError("offline")),
    );
    expect(out.source).toBe("parser");
    expect(out.scenes).toHaveLength(1);
  });
});
