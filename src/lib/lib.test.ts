import { describe, expect, it } from "vitest";
import { parseSceneList } from "./parse";
import { decodeSheet, encodeSheet, sheetAsText } from "./share";
import { loadSheet, normaliseSheet, saveSheet } from "./storage";
import { compareTimes, formatTime } from "./time";
import { buildTimeline } from "./timeline";
import { emptySheet, type Sheet } from "./types";
import { sheetReducer } from "./useSheet";

const sample = (): Sheet => ({
  day: {
    title: "Golden Hour",
    date: "2026-12-19",
    location: "Stage 2",
    callTime: "06:30",
  },
  scenes: [
    { id: "a", number: "7", description: "Kitchen", time: "13:30" },
    { id: "b", number: "1", description: "Rooftop", time: "07:30" },
  ],
  cast: [
    { id: "x", name: "Daniel Okafor", character: "Sam", callTime: "11:30" },
    { id: "y", name: "Priya Nair", character: "Maya", callTime: "07:30" },
  ],
});

describe("time", () => {
  it("formats 24-hour times as 12-hour", () => {
    expect(formatTime("06:30")).toEqual({ clock: "6:30", period: "AM" });
    expect(formatTime("00:05")).toEqual({ clock: "12:05", period: "AM" });
    expect(formatTime("12:00")).toEqual({ clock: "12:00", period: "PM" });
    expect(formatTime("")).toEqual({ clock: "--:--", period: "" });
  });
  it("puts missing times last", () => {
    expect(["", "09:00", "07:15"].sort(compareTimes)).toEqual([
      "07:15",
      "09:00",
      "",
    ]);
  });
});

describe("buildTimeline", () => {
  it("merges crew, cast and scenes in time order", () => {
    const rows = buildTimeline(sample());
    expect(rows.map((r) => `${r.time} ${r.kind}`)).toEqual([
      "06:30 crew",
      "07:30 cast",
      "07:30 scene",
      "11:30 cast",
      "13:30 scene",
    ]);
  });
  it("skips the crew row when there is no call time", () => {
    expect(buildTimeline(emptySheet())).toEqual([]);
  });
});

describe("parseSceneList", () => {
  it("reads numbers, descriptions and many time styles", () => {
    const { scenes, skipped } = parseSceneList(
      "Sc 9  EXT. Harbour wall, Sam waits  15:00\nScene 12a: INT. Bus - 4.30 pm\n14 - EXT. Pier at dusk - 6:15 pm\n#3 Car interior 7pm\nlunch break",
    );
    expect(scenes).toEqual([
      {
        number: "9",
        description: "EXT. Harbour wall, Sam waits",
        time: "15:00",
      },
      { number: "12A", description: "INT. Bus", time: "16:30" },
      { number: "14", description: "EXT. Pier at dusk", time: "18:15" },
      { number: "3", description: "Car interior", time: "19:00" },
    ]);
    expect(skipped).toEqual(["lunch break"]);
  });
  it("does not mistake a scene number for a time", () => {
    expect(parseSceneList("12 Kitchen 09:45").scenes[0]).toEqual({
      number: "12",
      description: "Kitchen",
      time: "09:45",
    });
  });
  it("handles 12 am and 12 pm", () => {
    expect(
      parseSceneList("1 Night 12:10 am\n2 Noon 12:00 pm").scenes.map(
        (s) => s.time,
      ),
    ).toEqual(["00:10", "12:00"]);
  });
});

describe("share links", () => {
  it("round-trips a sheet, including non-ASCII text", () => {
    const sheet = sample();
    sheet.day.location = "Café Zoë, 東京";
    const back = decodeSheet(encodeSheet(sheet))!;
    expect(back.day).toEqual(sheet.day);
    expect(back.scenes.map((s) => s.number)).toEqual(["7", "1"]);
    expect(back.cast.map((c) => c.name)).toEqual([
      "Daniel Okafor",
      "Priya Nair",
    ]);
  });
  it("rejects a broken link", () => {
    expect(decodeSheet("not-a-sheet")).toBeNull();
  });
  it("writes a plain-text version in time order", () => {
    const text = sheetAsText(sample());
    expect(text).toContain("General call: 6:30 AM");
    expect(text.indexOf("Scene 1")).toBeLessThan(text.indexOf("Scene 7"));
  });
});

describe("storage", () => {
  it("saves and loads", () => {
    const store = new Map<string, string>();
    const fake = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as Storage;
    expect(saveSheet(sample(), fake)).toBe(true);
    expect(loadSheet(fake)).toEqual(sample());
  });
  it("survives junk", () => {
    expect(normaliseSheet({ day: 5, scenes: [null, { number: 3 }] })).toEqual({
      day: { title: "", date: "", location: "", callTime: "" },
      scenes: [{ id: "s0", number: "", description: "", time: "" }],
      cast: [],
    });
  });
});

describe("sheetReducer", () => {
  it("adds and removes", () => {
    let s = sheetReducer(emptySheet(), {
      type: "addScene",
      scene: { number: "1", description: "A", time: "08:00" },
    });
    expect(s.scenes).toHaveLength(1);
    s = sheetReducer(s, { type: "removeScene", id: s.scenes[0].id });
    expect(s.scenes).toHaveLength(0);
  });

  it("updates a row in place and restores a removed one only once", () => {
    let s = sheetReducer(emptySheet(), {
      type: "addCast",
      member: { name: "Priya", character: "Maya", callTime: "07:00" },
    });
    const m = s.cast[0];
    s = sheetReducer(s, {
      type: "updateCast",
      member: { ...m, callTime: "06:02" },
    });
    expect(s.cast).toEqual([{ ...m, callTime: "06:02" }]);
    s = sheetReducer(s, { type: "removeCast", id: m.id });
    s = sheetReducer(s, { type: "restoreCast", member: m });
    s = sheetReducer(s, { type: "restoreCast", member: m });
    expect(s.cast).toEqual([m]);
  });
});
