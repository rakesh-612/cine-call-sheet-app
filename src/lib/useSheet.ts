"use client";

import { useEffect, useReducer, useState } from "react";
import type { SceneDraft } from "./parse";
import { loadSheet, saveSheet } from "./storage";
import {
  emptySheet,
  type CastMember,
  type Scene,
  type Sheet,
  type ShootDay,
} from "./types";

export type Action =
  | { type: "setDay"; field: keyof ShootDay; value: string }
  | { type: "addScene"; scene: Omit<Scene, "id"> }
  | { type: "addScenes"; scenes: SceneDraft[] }
  | { type: "updateScene"; scene: Scene }
  | { type: "removeScene"; id: string }
  | { type: "restoreScene"; scene: Scene }
  | { type: "addCast"; member: Omit<CastMember, "id"> }
  | { type: "updateCast"; member: CastMember }
  | { type: "removeCast"; id: string }
  | { type: "restoreCast"; member: CastMember }
  | { type: "replace"; sheet: Sheet }
  | { type: "clear" };

const newId = () => crypto.randomUUID();

export function sheetReducer(sheet: Sheet, action: Action): Sheet {
  switch (action.type) {
    case "setDay":
      return { ...sheet, day: { ...sheet.day, [action.field]: action.value } };
    case "addScene":
      return {
        ...sheet,
        scenes: [...sheet.scenes, { ...action.scene, id: newId() }],
      };
    case "addScenes":
      return {
        ...sheet,
        scenes: [
          ...sheet.scenes,
          ...action.scenes.map((s) => ({ ...s, id: newId() })),
        ],
      };
    case "updateScene":
      return {
        ...sheet,
        scenes: sheet.scenes.map((s) =>
          s.id === action.scene.id ? action.scene : s,
        ),
      };
    case "restoreScene":
      return sheet.scenes.some((s) => s.id === action.scene.id)
        ? sheet
        : { ...sheet, scenes: [...sheet.scenes, action.scene] };
    case "removeScene":
      return {
        ...sheet,
        scenes: sheet.scenes.filter((s) => s.id !== action.id),
      };
    case "addCast":
      return {
        ...sheet,
        cast: [...sheet.cast, { ...action.member, id: newId() }],
      };
    case "updateCast":
      return {
        ...sheet,
        cast: sheet.cast.map((c) =>
          c.id === action.member.id ? action.member : c,
        ),
      };
    case "restoreCast":
      return sheet.cast.some((c) => c.id === action.member.id)
        ? sheet
        : { ...sheet, cast: [...sheet.cast, action.member] };
    case "removeCast":
      return { ...sheet, cast: sheet.cast.filter((c) => c.id !== action.id) };
    case "replace":
      return action.sheet;
    case "clear":
      return emptySheet();
  }
}

/** The sheet being edited, saved to this browser on every change. */
export function useSheet() {
  const [sheet, dispatch] = useReducer(sheetReducer, undefined, () =>
    loadSheet(),
  );
  // Checked once: if the browser blocks storage (some private modes), say so instead of pretending.
  const [saved] = useState(() => saveSheet(loadSheet()));
  useEffect(() => {
    saveSheet(sheet);
  }, [sheet]);
  return { sheet, dispatch, saved };
}
