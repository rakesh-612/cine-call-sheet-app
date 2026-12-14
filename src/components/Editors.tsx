"use client";

import { useRef, useState, type Dispatch, type FormEvent } from "react";
import { examplePaste } from "../lib/example";
import { readSceneList } from "../lib/readSceneList";
import { formatTime, isValidTime } from "../lib/time";
import { byTime } from "../lib/timeline";
import type { Action } from "../lib/useSheet";
import type { CastMember, Scene, ShootDay, Sheet } from "../lib/types";
import type { Notify } from "./App";
import { Icon } from "./Icon";
import { DateInput, TimeInput } from "./Pickers";

type Props = { sheet: Sheet; dispatch: Dispatch<Action>; notify: Notify };

function Field({
  label,
  ...input
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input className="field__input" {...input} />
    </label>
  );
}

function TimeCell({ time }: { time: string }) {
  const t = formatTime(time);
  return (
    <span className="row__time">
      {t.clock} <span>{t.period}</span>
    </span>
  );
}

export function DayForm({
  sheet,
  dispatch,
  onNext,
}: Props & { onNext: () => void }) {
  const set =
    (field: keyof ShootDay) => (e: React.ChangeEvent<HTMLInputElement>) =>
      dispatch({ type: "setDay", field, value: e.target.value });
  const { day } = sheet;
  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Set up the shoot day</h1>
        <p className="lede">Where everyone goes, and when the day starts.</p>
      </div>
      <div className="card form">
        <Field
          label="Production"
          value={day.title}
          onChange={set("title")}
          placeholder="e.g. Golden Hour"
          autoComplete="off"
        />
        <div className="form__pair form__pair--wide">
          <DateInput
            label="Shoot date"
            value={day.date}
            onChange={(v) =>
              dispatch({ type: "setDay", field: "date", value: v })
            }
          />
          <TimeInput
            label="General call time"
            value={day.callTime}
            onChange={(v) =>
              dispatch({ type: "setDay", field: "callTime", value: v })
            }
          />
        </div>
        <Field
          label="Location"
          value={day.location}
          onChange={set("location")}
          placeholder="Studio, street address or meeting point"
          autoComplete="off"
        />
      </div>
      <button
        type="button"
        className="btn btn--primary btn--block-mobile"
        onClick={onNext}
      >
        Next: scenes and cast
      </button>
    </div>
  );
}

/**
 * An error belongs to the moment it was raised: it disappears as soon as the person changes
 * the form, or the list changes some other way (the paste helper adds scenes, a row is removed).
 */
function useFormError(listLength: number) {
  const [error, setError] = useState<{ msg: string; at: number } | null>(null);
  return {
    error: error && error.at === listLength ? error.msg : "",
    raise: (msg: string) => setError({ msg, at: listLength }),
    clear: () => setError(null),
  };
}

/** Moves the form into view and puts the cursor in its first field (used when editing a row). */
function focusForm(form: HTMLFormElement | null) {
  if (!form) return;
  form.scrollIntoView?.({ behavior: "smooth", block: "center" });
  form.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
}

const emptyScene = { number: "", description: "", time: "" };

export function ScenesEditor({ sheet, dispatch, notify }: Props) {
  const [draft, setDraftState] = useState(emptyScene);
  const [editing, setEditing] = useState<string | null>(null);
  const { error, raise, clear } = useFormError(sheet.scenes.length);
  const [pasteOpen, setPasteOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const setDraft = (next: typeof draft) => {
    setDraftState(next);
    clear();
  };

  const number = draft.number.trim();
  const duplicate =
    number !== "" &&
    sheet.scenes.some(
      (s) =>
        s.id !== editing &&
        s.number.trim().toLowerCase() === number.toLowerCase(),
    );

  const reset = () => {
    setDraftState(emptyScene);
    setEditing(null);
    clear();
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!number || !draft.description.trim() || !isValidTime(draft.time)) {
      raise("Add a scene number, a short description and a time.");
      return;
    }
    const scene = {
      number,
      description: draft.description.trim(),
      time: draft.time,
    };
    if (editing) {
      dispatch({ type: "updateScene", scene: { ...scene, id: editing } });
      notify(`Scene ${number} updated.`);
    } else {
      dispatch({ type: "addScene", scene });
      notify(`Scene ${number} added.`);
    }
    reset();
  };

  const edit = (s: Scene) => {
    setDraftState({
      number: s.number,
      description: s.description,
      time: s.time,
    });
    setEditing(s.id);
    clear();
    requestAnimationFrame(() => focusForm(formRef.current));
  };

  const remove = (s: Scene) => {
    dispatch({ type: "removeScene", id: s.id });
    if (editing === s.id) reset();
    notify(`Scene ${s.number} removed.`, {
      label: "Undo",
      run: () => dispatch({ type: "restoreScene", scene: s }),
    });
  };

  const scenes = [...sheet.scenes].sort(byTime((s) => s.time));
  return (
    <div className="stack">
      <h1 className="sr-only">Scenes</h1>
      <button
        type="button"
        className="btn btn--dashed"
        aria-expanded={pasteOpen}
        onClick={() => setPasteOpen(!pasteOpen)}
      >
        <Icon name="clipboard" />
        {pasteOpen ? "Close the paste helper" : "Paste a scene list"}
      </button>
      {pasteOpen && (
        <PasteHelper
          dispatch={dispatch}
          notify={notify}
          onDone={() => setPasteOpen(false)}
        />
      )}

      {scenes.length > 0 && (
        <ul className="rows" aria-label="Scenes">
          {scenes.map((s) => (
            <li
              key={s.id}
              className={`row card ${editing === s.id ? "row--editing" : ""}`}
            >
              <button
                type="button"
                className="row__open"
                onClick={() => edit(s)}
                aria-label={`Edit scene ${s.number}`}
              >
                <TimeCell time={s.time} />
                <span className="row__main">
                  <span className="chip chip--scene">Sc {s.number}</span>
                  <span className="row__text">{s.description}</span>
                </span>
                <span className="row__edit" aria-hidden="true">
                  <Icon name="edit" />
                </span>
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove scene ${s.number}`}
                onClick={() => remove(s)}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        ref={formRef}
        className={`card form ${editing ? "form--editing" : ""}`}
        onSubmit={save}
        noValidate
      >
        <h2 className="form__title">
          {editing ? "Edit scene" : "Add a scene"}
        </h2>
        <div className="form__pair form__pair--wide">
          <Field
            label="Scene no."
            value={draft.number}
            onChange={(e) => setDraft({ ...draft, number: e.target.value })}
            placeholder="12A"
            autoComplete="off"
            aria-describedby={duplicate ? "scene-dup" : undefined}
          />
          <TimeInput
            label="Time"
            value={draft.time}
            onChange={(v) => setDraft({ ...draft, time: v })}
          />
        </div>
        {duplicate && (
          <p className="form__warn" id="scene-dup">
            Scene {number} is already on the list. You can still save it, for
            example if it shoots in two parts.
          </p>
        )}
        <Field
          label="Short description"
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          placeholder="INT. Kitchen, Maya finds the letter"
          autoComplete="off"
        />
        {error && (
          <p className="form__error" role="alert">
            {error}
          </p>
        )}
        <div className="form__actions">
          <button type="submit" className="btn btn--primary">
            {editing ? "Save changes" : "Add scene"}
          </button>
          {editing && (
            <button type="button" className="btn btn--outline" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function PasteHelper({
  dispatch,
  notify,
  onDone,
}: Omit<Props, "sheet"> & { onDone: () => void }) {
  const [text, setText] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const fill = async () => {
    setBusy(true);
    const { scenes, skipped, source } = await readSceneList(text);
    setBusy(false);
    setSkipped(skipped);
    if (scenes.length === 0) {
      notify(
        "No scenes with times found. Put a time like 14:30 or 2:30 pm on each line.",
      );
      return;
    }
    dispatch({ type: "addScenes", scenes });
    const who = source === "ai" ? "Read by AI" : "Read by the built-in reader";
    notify(
      `${who}: ${scenes.length} scene${scenes.length === 1 ? "" : "s"} added. Check them before you share.`,
    );
    if (skipped.length === 0) onDone();
    setText("");
  };

  return (
    <div className="paste">
      <label className="field">
        <span className="field__label">
          One scene per line: number, description and time
        </span>
        <textarea
          className="field__input field__input--area"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={examplePaste}
        />
      </label>
      <p className="paste__hint">
        <Icon name="sparkle" />
        Any layout works: an email, a breakdown or a chat message. AI picks out
        each scene, its number and its time, and leaves anything unclear for you
        to check.
      </p>
      {skipped.length > 0 && (
        <div className="form__error" role="alert">
          Couldn&apos;t place{" "}
          {skipped.length === 1 ? "this line" : "these lines"}, so{" "}
          {skipped.length === 1 ? "it was" : "they were"} not added:
          <ul>
            {skipped.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="paste__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={fill}
          disabled={!text.trim() || busy}
          aria-busy={busy}
        >
          {busy ? "Reading your list…" : "Fill in the scenes"}
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setText(examplePaste)}
        >
          Use an example
        </button>
      </div>
    </div>
  );
}

const emptyMember = { name: "", character: "", callTime: "" };

export function CastEditor({ sheet, dispatch, notify }: Props) {
  const [draft, setDraftState] = useState(emptyMember);
  const [editing, setEditing] = useState<string | null>(null);
  const { error, raise, clear } = useFormError(sheet.cast.length);
  const formRef = useRef<HTMLFormElement>(null);
  const setDraft = (next: typeof draft) => {
    setDraftState(next);
    clear();
  };
  const reset = () => {
    setDraftState(emptyMember);
    setEditing(null);
    clear();
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name || !draft.character.trim() || !isValidTime(draft.callTime)) {
      raise("Add a name, a character and a call time.");
      return;
    }
    const member = {
      name,
      character: draft.character.trim(),
      callTime: draft.callTime,
    };
    if (editing) {
      dispatch({ type: "updateCast", member: { ...member, id: editing } });
      notify(`${name} updated.`);
    } else {
      dispatch({ type: "addCast", member });
      notify(`${name} added to the cast.`);
    }
    reset();
  };

  const edit = (c: CastMember) => {
    setDraftState({
      name: c.name,
      character: c.character,
      callTime: c.callTime,
    });
    setEditing(c.id);
    clear();
    requestAnimationFrame(() => focusForm(formRef.current));
  };

  const remove = (c: CastMember) => {
    dispatch({ type: "removeCast", id: c.id });
    if (editing === c.id) reset();
    notify(`${c.name} removed.`, {
      label: "Undo",
      run: () => dispatch({ type: "restoreCast", member: c }),
    });
  };

  const cast = [...sheet.cast].sort(byTime((c) => c.callTime));
  return (
    <div className="stack">
      <h1 className="sr-only">Cast</h1>
      {cast.length > 0 && (
        <ul className="rows" aria-label="Cast">
          {cast.map((c) => (
            <li
              key={c.id}
              className={`row card ${editing === c.id ? "row--editing" : ""}`}
            >
              <button
                type="button"
                className="row__open"
                onClick={() => edit(c)}
                aria-label={`Edit ${c.name}`}
              >
                <span className="avatar" aria-hidden="true">
                  {initials(c.name)}
                </span>
                <span className="row__main">
                  <span className="row__name">{c.name}</span>
                  <span className="row__sub">as {c.character}</span>
                </span>
                <TimeCell time={c.callTime} />
                <span className="row__edit" aria-hidden="true">
                  <Icon name="edit" />
                </span>
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${c.name}`}
                onClick={() => remove(c)}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        ref={formRef}
        className={`card form ${editing ? "form--editing" : ""}`}
        onSubmit={save}
        noValidate
      >
        <h2 className="form__title">
          {editing ? "Edit cast member" : "Add cast"}
        </h2>
        <Field
          label="Name"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="Actor's name"
          autoComplete="off"
        />
        <div className="form__pair form__pair--wide">
          <Field
            label="Character"
            value={draft.character}
            onChange={(e) => setDraft({ ...draft, character: e.target.value })}
            placeholder="Maya"
            autoComplete="off"
          />
          <TimeInput
            label="Call time"
            value={draft.callTime}
            onChange={(v) => setDraft({ ...draft, callTime: v })}
          />
        </div>
        {error && (
          <p className="form__error" role="alert">
            {error}
          </p>
        )}
        <div className="form__actions">
          <button type="submit" className="btn btn--primary">
            {editing ? "Save changes" : "Add to cast"}
          </button>
          {editing && (
            <button type="button" className="btn btn--outline" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
