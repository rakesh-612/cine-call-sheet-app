"use client";

import { createTheme, ThemeProvider } from "@mui/material/styles";
import { DesktopDatePicker } from "@mui/x-date-pickers/DesktopDatePicker";
import { DesktopTimePicker } from "@mui/x-date-pickers/DesktopTimePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { type Dayjs } from "dayjs";
import "dayjs/locale/en-gb";
import { useId, useState, type FocusEvent, type ReactNode } from "react";
import { renderMultiSectionDigitalClockTimeView } from "@mui/x-date-pickers/timeViewRenderers";
import type {} from "@mui/x-date-pickers/themeAugmentation";

/* MUI theme built from the app's palette, so the pickers look native to Cine. */
const theme = createTheme({
  palette: {
    primary: { main: "#1F4FCC", dark: "#1A3FA8", contrastText: "#FFFFFF" },
    secondary: { main: "#F5A524", contrastText: "#1B2233" },
    text: { primary: "#1B2233", secondary: "#5B6475" },
    background: { default: "#FAF7F2", paper: "#FFFFFF" },
    divider: "#E8E2D6",
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "var(--font-inter), system-ui, sans-serif",
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    // Phone dialogs get a navy header with amber highlights, like the call sheet card.
    MuiPickersToolbar: {
      styleOverrides: {
        root: {
          background: "#1E2A4A",
          color: "#FFFFFF",
          "& .MuiTypography-overline": {
            color: "#F5C46B",
            fontWeight: 700,
            letterSpacing: "0.08em",
          },
          "& .MuiTypography-root": { color: "#FFFFFF" },
        },
      },
    },
    MuiPickersToolbarText: {
      styleOverrides: {
        root: {
          color: "rgba(255, 255, 255, 0.55) !important",
          "&[data-selected]": { color: "#F5A524 !important" },
        },
      },
    },
    MuiClock: { styleOverrides: { clock: { backgroundColor: "#F3EEE4" } } },
    MuiPickersLayout: {
      styleOverrides: {
        actionBar: {
          padding: "8px 16px 16px",
          gap: 4,
          "& .MuiButton-root": {
            borderRadius: 10,
            minHeight: 40,
            paddingInline: 14,
          },
          "& .MuiButton-root:last-of-type": {
            background: "#1F4FCC",
            color: "#FFFFFF",
          },
          "& .MuiButton-root:last-of-type:hover": { background: "#1A3FA8" },
        },
      },
    },
    MuiMultiSectionDigitalClockSection: {
      styleOverrides: {
        item: { borderRadius: 8, marginInline: 4, fontWeight: 500 },
      },
    },
    // Make the "December 2026 v" header look like a button: tapping it opens the year list.
    MuiPickersCalendarHeader: {
      styleOverrides: {
        labelContainer: {
          borderRadius: 10,
          padding: "4px 4px 4px 10px",
          background: "#E3EAFD",
          color: "#1F4FCC",
          fontWeight: 600,
        },
      },
    },
    MuiPickerDay: {
      styleOverrides: {
        root: {
          fontSize: 14,
          fontWeight: 500,
          "&.MuiPickerDay-today:not(.Mui-selected)": {
            border: "2px solid #F5A524",
            background: "#FDF1D8",
          },
        },
      },
    },
  },
});

export function PickerProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider
        dateAdapter={AdapterDayjs}
        adapterLocale="en-gb"
        localeText={{
          fieldMeridiemPlaceholder: () => "AM/PM",
          fieldMonthPlaceholder: () => "MMM",
        }}
      >
        {children}
      </LocalizationProvider>
    </ThemeProvider>
  );
}

/* The field itself matches the app's other inputs: 46 px tall, 12 px corners, warm border. */
const fieldSx = {
  "& .MuiPickersInputBase-root": {
    minHeight: 46,
    borderRadius: "12px",
    background: "#FFFFFF",
    fontSize: 16,
    fontWeight: 500,
    color: "#1B2233",
  },
  "& .MuiPickersOutlinedInput-notchedOutline": { borderColor: "#D9D2C3" },
  "& .MuiPickersInputBase-root:hover .MuiPickersOutlinedInput-notchedOutline": {
    borderColor: "#B9B0A0",
  },
  "& .MuiPickersSectionList-root": { py: "11px" },
  "& .MuiInputAdornment-root .MuiIconButton-root": {
    color: "#1F4FCC",
    width: 44,
    height: 44,
    marginRight: "-6px",
  },
};

const helperSx = {
  mx: 0.5,
  mt: 0.75,
  fontSize: 13,
  color: "#5B6475",
  "&.Mui-error": { color: "#B3261E" },
};

const popupSx = {
  borderRadius: "18px",
  border: "1px solid #E8E2D6",
  boxShadow: "0 18px 40px rgba(30, 42, 74, 0.18)",
};

function Labelled({
  label,
  children,
}: {
  label: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <span className="field__label" id={id}>
        {label}
      </span>
      {children(id)}
    </div>
  );
}

/*
 * Typing and the picker share one value. The field is split into segments (day, month, year or
 * hour, minute, AM/PM), so the format can't come out wrong. Whatever is typed is what the picker
 * opens on, and whatever is picked fills the field. Half-typed values stay local until they are
 * complete; only valid values reach the sheet.
 * The Desktop variants are used on every screen size: on a phone the field still takes typing,
 * and the icon opens the same calendar or time columns.
 */
function useTypedValue(
  value: string,
  parse: (v: string) => Dayjs | null,
  write: (d: Dayjs) => string,
) {
  const [draft, setDraft] = useState<Dayjs | null>(() => parse(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    // The sheet changed from outside (example loaded, new sheet): show that value.
    setSeen(value);
    const next = parse(value);
    if (!(draft?.isValid() && next && write(draft) === value)) setDraft(next);
  }
  return [draft, setDraft] as const;
}

/** On leaving a half-typed field (say 07:mm), say what is missing instead of failing silently. */
function useIncomplete(draft: Dayjs | null) {
  const [incomplete, setIncomplete] = useState(false);
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    const typed = e.currentTarget.querySelector("input")?.value ?? "";
    setIncomplete(/\d/.test(typed) && !draft?.isValid());
  };
  return { incomplete, onBlur, onFocus: () => setIncomplete(false) };
}

const DATE_ERRORS: Record<string, string> = {
  invalidDate: "That date does not exist. Try 19 Dec 2026.",
  minDate: "Pick a date from the year 2000 on.",
  maxDate: "Pick a date before 2041.",
};

const parseDate = (v: string) => (v && dayjs(v).isValid() ? dayjs(v) : null);
const parseTime = (v: string) =>
  v && dayjs(`2000-01-01T${v}`).isValid() ? dayjs(`2000-01-01T${v}`) : null;

/** value and onChange use the app's "YYYY-MM-DD" strings. */
export function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useTypedValue(value, parseDate, (d) =>
    d.format("YYYY-MM-DD"),
  );
  const [invalid, setError] = useState<string | null>(null);
  const { incomplete, ...blur } = useIncomplete(draft);
  const error =
    invalid ?? (incomplete ? "Finish the date, like 19 Dec 2026." : null);
  return (
    <Labelled label={label}>
      {(id) => (
        <div {...blur}>
          <DesktopDatePicker
            value={draft}
            onChange={(d: Dayjs | null) => {
              setDraft(d);
              if (d === null) onChange("");
              else if (d.isValid() && d.year() >= 2000 && d.year() <= 2040)
                onChange(d.format("YYYY-MM-DD"));
            }}
            onError={(reason) =>
              setError(
                reason ? (DATE_ERRORS[reason] ?? "Check this date.") : null,
              )
            }
            format="DD MMM YYYY"
            views={["year", "month", "day"]}
            openTo="day"
            minDate={dayjs("2000-01-01")}
            maxDate={dayjs("2040-12-31")}
            slotProps={{
              textField: {
                fullWidth: true,
                sx: fieldSx,
                "aria-labelledby": id,
                helperText:
                  error ?? "Type it (DD MMM YYYY) or tap the calendar",
                error: Boolean(error),
                FormHelperTextProps: { sx: helperSx },
              } as object,
              desktopPaper: { sx: popupSx },
              actionBar: { actions: ["today", "cancel", "accept"] },
            }}
          />
        </div>
      )}
    </Labelled>
  );
}

/** value and onChange use the app's 24-hour "HH:MM" strings. */
export function TimeInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const [draft, setDraft] = useTypedValue(value, parseTime, (d) =>
    d.format("HH:mm"),
  );
  const [invalid, setError] = useState<string | null>(null);
  const { incomplete, ...blur } = useIncomplete(draft);
  const error =
    invalid ?? (incomplete ? "Finish the time, like 06:02 PM." : null);
  return (
    <Labelled label={label}>
      {(id) => (
        <div {...blur}>
          <DesktopTimePicker
            value={draft}
            onChange={(d: Dayjs | null) => {
              setDraft(d);
              if (d === null) onChange("");
              else if (d.isValid()) onChange(d.format("HH:mm"));
            }}
            onError={(reason) =>
              setError(reason ? "Finish the time, like 06:02 PM." : null)
            }
            ampm
            format="hh:mm A"
            timeSteps={{ minutes: 1 }}
            views={["hours", "minutes"]}
            viewRenderers={{
              hours: renderMultiSectionDigitalClockTimeView,
              minutes: renderMultiSectionDigitalClockTimeView,
              meridiem: renderMultiSectionDigitalClockTimeView,
            }}
            slotProps={{
              textField: {
                fullWidth: true,
                sx: fieldSx,
                "aria-labelledby": id,
                helperText: error ?? "Type it (hh:mm AM/PM) or tap the clock",
                error: Boolean(error),
                FormHelperTextProps: { sx: helperSx },
              } as object,
              desktopPaper: { sx: popupSx },
            }}
          />
        </div>
      )}
    </Labelled>
  );
}
