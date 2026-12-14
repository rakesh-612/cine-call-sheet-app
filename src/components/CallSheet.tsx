"use client";

import { formatDate, formatTime } from "../lib/time";
import { buildTimeline, type TimelineKind } from "../lib/timeline";
import type { Sheet } from "../lib/types";
import { Icon } from "./Icon";

const CHIP: Record<TimelineKind, string> = {
  crew: "Crew",
  cast: "Cast",
  scene: "Shoot",
};

/** The sheet everyone on the shoot reads. Used for the live preview and the shared link. */
export function CallSheet({
  sheet,
  layout = "stack",
}: {
  sheet: Sheet;
  layout?: "stack" | "wide";
}) {
  const { day } = sheet;
  const rows = buildTimeline(sheet);
  const call = formatTime(day.callTime);
  const date = formatDate(day.date);

  return (
    <article className={`sheet sheet--${layout}`} aria-label="Call sheet">
      <header className="sheet__info">
        <p className="eyebrow eyebrow--gold">Call sheet</p>
        <h2 className="sheet__title">{day.title || "Untitled shoot"}</h2>
        <ul className="sheet__facts">
          <li>
            <Icon name="calendar" />
            <span>{date || "Date to be set"}</span>
          </li>
          <li>
            <Icon name="pin" />
            <span>{day.location || "Location to be set"}</span>
          </li>
        </ul>
        <div className="sheet__call">
          <div>
            <p className="sheet__call-label">General call</p>
            <p className="sheet__call-time">
              {call.clock} <span>{call.period}</span>
            </p>
          </div>
          <p className="sheet__counts">
            {sheet.cast.length} cast
            <br />
            {sheet.scenes.length} scenes
          </p>
        </div>
      </header>

      <section className="sheet__day" aria-labelledby="day-heading">
        <h3 id="day-heading" className="eyebrow">
          The day, in time order
        </h3>
        {rows.length === 0 ? (
          <p className="card empty">
            Add a call time, scenes and cast, and the day appears here in order.
          </p>
        ) : (
          <ol className="card timeline" aria-label="Schedule">
            {rows.map((r) => {
              const t = formatTime(r.time);
              return (
                <li
                  key={r.key}
                  className={`timeline__row timeline__row--${r.kind}`}
                >
                  <time
                    className="timeline__time"
                    dateTime={r.time || undefined}
                  >
                    {t.clock} <span>{t.period}</span>
                  </time>
                  <span className="timeline__dot" aria-hidden="true" />
                  <div className="timeline__what">
                    <p className="timeline__title">{r.title}</p>
                    {r.detail && <p className="timeline__detail">{r.detail}</p>}
                  </div>
                  <span className={`chip chip--${r.kind}`}>{CHIP[r.kind]}</span>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </article>
  );
}
