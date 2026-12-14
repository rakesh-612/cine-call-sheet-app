"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { CallSheet } from "./CallSheet";
import { CastEditor, DayForm, ScenesEditor } from "./Editors";
import { Icon } from "./Icon";
import { PickerProvider } from "./Pickers";
import { exampleSheet } from "../lib/example";
import { decodeSheet, sheetAsText, shareUrl } from "../lib/share";
import { formatDate } from "../lib/time";
import type { Sheet } from "../lib/types";
import { useSheet } from "../lib/useSheet";

type EditTab = "day" | "scenes" | "cast";

function useHash() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("hashchange", cb);
      return () => window.removeEventListener("hashchange", cb);
    },
    () => window.location.hash,
    () => "",
  );
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export type ToastAction = { label: string; run: () => void };
export type Notify = (msg: string, action?: ToastAction) => void;

function useToast() {
  const [toast, setToast] = useState<{ msg: string; action?: ToastAction }>({
    msg: "",
  });
  const timer = useRef<number | undefined>(undefined);
  const notify = useCallback<Notify>((msg, action) => {
    setToast({ msg, action });
    window.clearTimeout(timer.current);
    // Messages with an Undo stay longer, so there is time to reach the button.
    timer.current = window.setTimeout(
      () => setToast({ msg: "" }),
      action ? 7000 : 3000,
    );
  }, []);
  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setToast({ msg: "" });
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { toast, notify, dismiss };
}

const noop = () => () => {};

export default function App() {
  // Everything here lives in the browser (localStorage, the link's #hash), so render after hydration.
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const hash = useHash();
  if (!mounted) return <div className="app" aria-busy="true" />;
  const shared = hash.startsWith("#/sheet/")
    ? hash.slice("#/sheet/".length)
    : null;
  return shared !== null ? (
    <SharedView code={shared} />
  ) : (
    <PickerProvider>
      <EditorApp />
    </PickerProvider>
  );
}

function Brand({ sheet }: { sheet?: Sheet }) {
  return (
    <div className="brand">
      <span className="brand__mark">
        <Icon name="clapper" size={20} />
      </span>
      <span className="brand__name">Cine</span>
      {sheet?.day.title && (
        <span className="brand__context">
          <span className="brand__title">{sheet.day.title}</span>
          <span className="brand__date">
            {formatDate(sheet.day.date, "short")}
          </span>
        </span>
      )}
    </div>
  );
}

function ShareActions({ sheet, notify }: { sheet: Sheet; notify: Notify }) {
  const share = async () => {
    const url = shareUrl(sheet);
    const title = `${sheet.day.title || "Call sheet"}: call sheet`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      notify(
        "Link copied. Anyone with it can open the sheet, no sign-in needed.",
      );
    } catch {
      window.prompt("Copy this link to share the sheet:", url);
    }
  };
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(sheetAsText(sheet));
      notify("Sheet copied as text, ready for a group chat.");
    } catch {
      notify("Your browser blocked copying. Try Share instead.");
    }
  };
  return (
    <div className="actions">
      <button type="button" className="btn btn--primary" onClick={share}>
        <Icon name="share" />
        Share link
      </button>
      <button type="button" className="btn btn--outline" onClick={copyText}>
        <Icon name="copy" />
        Copy text
      </button>
      <button
        type="button"
        className="btn btn--outline"
        onClick={() => window.print()}
      >
        <Icon name="print" />
        Print
      </button>
    </div>
  );
}

/** What a crew member would need but the sheet doesn't say yet. */
export function missingDetails(sheet: Sheet) {
  const missing: string[] = [];
  if (!sheet.day.date) missing.push("shoot date");
  if (!sheet.day.callTime) missing.push("general call time");
  if (!sheet.day.location.trim()) missing.push("location");
  return missing;
}

function MissingNote({ sheet, onFix }: { sheet: Sheet; onFix: () => void }) {
  const missing = missingDetails(sheet);
  if (missing.length === 0) return null;
  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`;
  return (
    <div className="missing" role="note">
      <p>
        <strong>Before you share:</strong> add the {list}, so the crew knows
        when and where to come.
      </p>
      <button
        type="button"
        className="btn btn--ghost missing__btn"
        onClick={onFix}
      >
        Add {missing.length === 1 ? "it" : "them"}
      </button>
    </div>
  );
}

function EditorApp() {
  const { sheet, dispatch, saved } = useSheet();
  const { toast, notify, dismiss } = useToast();
  const desktop = useMedia("(min-width: 1024px)");
  const [tab, setTab] = useState<EditTab>("day");
  const [mobileSheet, setMobileSheet] = useState(false);

  const isEmpty =
    !sheet.day.title &&
    !sheet.day.location &&
    sheet.scenes.length === 0 &&
    sheet.cast.length === 0;
  const showSheet = !desktop && mobileSheet;
  const tabs: [EditTab, string][] = desktop
    ? [
        ["day", "Shoot day"],
        ["scenes", `Scenes · ${sheet.scenes.length}`],
        ["cast", `Cast · ${sheet.cast.length}`],
      ]
    : [
        ["scenes", `Scenes · ${sheet.scenes.length}`],
        ["cast", `Cast · ${sheet.cast.length}`],
      ];

  const go = (view: "day" | "build" | "sheet") => {
    setMobileSheet(view === "sheet");
    if (view === "day") setTab("day");
    if (view === "build" && tab === "day") setTab("scenes");
    window.scrollTo({ top: 0 });
  };
  const mobileView = mobileSheet ? "sheet" : tab === "day" ? "day" : "build";

  const startOver = () => {
    if (
      window.confirm(
        "Clear this call sheet and start a new one? This cannot be undone.",
      )
    ) {
      dispatch({ type: "clear" });
      setTab("day");
      notify("Started a new sheet.");
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <Brand sheet={sheet} />
        <div className="topbar__end">
          <span className={`saved ${saved ? "" : "saved--off"}`}>
            <span className="saved__dot" aria-hidden="true" />
            {saved ? "Saved in this browser" : "Not saved: storage is off"}
          </span>
          {desktop && <ShareActions sheet={sheet} notify={notify} />}
        </div>
      </header>

      <div className="workspace">
        {!showSheet && (
          <main className="editor" id="main">
            {isEmpty && tab === "day" && (
              <div className="welcome">
                <p>
                  <strong>New here?</strong> Fill in your day below, or see how
                  it works with a sample shoot.
                </p>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    dispatch({ type: "replace", sheet: exampleSheet() });
                    notify("Example loaded. Change anything you like.");
                  }}
                >
                  Try an example
                </button>
              </div>
            )}
            {(desktop || tab !== "day") && (
              <div
                className="segmented"
                role="tablist"
                aria-label="What to edit"
              >
                {tabs.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className="segmented__tab"
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {tab === "day" && (
              <DayForm
                sheet={sheet}
                dispatch={dispatch}
                notify={notify}
                onNext={() => setTab("scenes")}
              />
            )}
            {tab === "scenes" && (
              <ScenesEditor sheet={sheet} dispatch={dispatch} notify={notify} />
            )}
            {tab === "cast" && (
              <CastEditor sheet={sheet} dispatch={dispatch} notify={notify} />
            )}
            {!desktop && tab !== "day" && (
              <button
                type="button"
                className="btn btn--dark"
                onClick={() => go("sheet")}
              >
                See the call sheet
              </button>
            )}
            {!isEmpty && (
              <button type="button" className="link-btn" onClick={startOver}>
                Start a new sheet
              </button>
            )}
          </main>
        )}

        {(desktop || showSheet) && (
          <PreviewRegion desktop={desktop}>
            {!desktop && <h1 className="sr-only">Call sheet</h1>}
            {desktop && (
              <p className="eyebrow preview__label">
                Live preview: what your crew sees
              </p>
            )}
            {(!isEmpty || !desktop) && (
              <MissingNote sheet={sheet} onFix={() => go("day")} />
            )}
            <CallSheet sheet={sheet} />
            {!desktop && <ShareActions sheet={sheet} notify={notify} />}
          </PreviewRegion>
        )}
      </div>

      {/* 9: the browser's own Print (menu or Ctrl+P) always prints the call sheet, whatever page is open. */}
      {!desktop && !showSheet && (
        <div className="print-only">
          <CallSheet sheet={sheet} />
        </div>
      )}

      {!desktop && (
        <nav className="bottomnav" aria-label="Sections">
          <button
            type="button"
            aria-current={mobileView === "day" ? "page" : undefined}
            onClick={() => go("day")}
          >
            <Icon name="calendar" size={22} />
            Shoot day
          </button>
          <button
            type="button"
            aria-current={mobileView === "build" ? "page" : undefined}
            onClick={() => go("build")}
          >
            <Icon name="film" size={22} />
            Scenes and cast
          </button>
          <button
            type="button"
            aria-current={mobileView === "sheet" ? "page" : undefined}
            onClick={() => go("sheet")}
          >
            <Icon name="sheet" size={22} />
            Call sheet
          </button>
        </nav>
      )}
      <Toast toast={toast} dismiss={dismiss} />
    </div>
  );
}

/** On desktop the preview sits beside the editor; on a phone it is the page itself, so it is the main region. */
function PreviewRegion({
  desktop,
  children,
}: {
  desktop: boolean;
  children: React.ReactNode;
}) {
  return desktop ? (
    <section className="preview" aria-label="Live preview">
      {children}
    </section>
  ) : (
    <main className="preview" id="main">
      {children}
    </main>
  );
}

function SharedView({ code }: { code: string }) {
  const sheet = decodeSheet(code);
  const { toast, notify, dismiss } = useToast();
  const desktop = useMedia("(min-width: 1024px)");
  useEffect(() => {
    document.title = sheet?.day.title
      ? `${sheet.day.title}: call sheet`
      : "Call sheet";
  }, [sheet?.day.title]);

  return (
    <div className="app app--shared">
      <header className="topbar">
        <Brand sheet={sheet ?? undefined} />
        <div className="topbar__end">
          {sheet && desktop && <ShareActions sheet={sheet} notify={notify} />}
          <a className="btn btn--outline make-own" href="#/">
            Make your own
          </a>
        </div>
      </header>
      <main className="shared" id="main">
        {sheet ? (
          <>
            <CallSheet sheet={sheet} layout={desktop ? "wide" : "stack"} />
            {!desktop && <ShareActions sheet={sheet} notify={notify} />}
          </>
        ) : (
          <div className="card empty">
            <h1 className="page-title">This link doesn&apos;t open a sheet</h1>
            <p className="lede">
              It may have been cut off when it was copied. Ask for the link
              again, or make your own sheet.
            </p>
          </div>
        )}
      </main>
      <Toast toast={toast} dismiss={dismiss} />
    </div>
  );
}

function Toast({
  toast,
  dismiss,
}: {
  toast: { msg: string; action?: ToastAction };
  dismiss?: () => void;
}) {
  return (
    <div
      className={`toast ${toast.msg ? "toast--show" : ""} ${toast.action ? "toast--action" : ""}`}
      role="status"
      aria-live="polite"
    >
      <span>{toast.msg}</span>
      {toast.action && (
        <button
          type="button"
          className="toast__btn"
          onClick={() => {
            toast.action?.run();
            dismiss?.();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
