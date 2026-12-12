"use client";

/**
 * Form Kit date box and calendar (owner, 11 Dec 2026: "Dates use our
 * calendar: tap the month or the year to jump to it").
 *
 * Value is "YYYY-MM-DD" (same as a native date input, so payloads do not
 * change). Today and past days are blocked unless `min` says otherwise.
 * Keyboard: arrows move a day or a week, PageUp/PageDown a month,
 * Shift+PageUp/PageDown a year, Home/End the week, Enter picks, Esc steps
 * back (years or months to days, then closes).
 *
 * @module components/form-kit/kit-date
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { kitBox } from "./kit-field.js";
import { KIT_MENU } from "./kit-styles.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** "YYYY-MM-DD" in the person's own time zone (India for most). */
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseIsoDay(s: string | undefined | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null;
}

/** "12 Apr 2026" (owner date format). */
export function formatKitDate(s: string): string {
  const d = parseIsoDay(s);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]!.slice(0, 3)} ${d.getFullYear()}` : "";
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

function addMonths(d: Date, n: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
}

export interface KitDateProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  /** First day allowed, "YYYY-MM-DD". Default: tomorrow (today and past blocked). */
  min?: string;
  /** Last day allowed. Default: two years ahead. */
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Days that cannot be picked (for example Sundays). */
  isBlocked?: (iso: string) => boolean;
  /** Open on this month when nothing is picked. */
  startMonth?: string;
}

type View = "days" | "months" | "years";

const HEAD_BTN =
  "inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-base font-medium text-[var(--fk-tx)] hover:bg-[var(--fk-hover)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)] aria-pressed:bg-[var(--fk-or-tint)] aria-pressed:text-[var(--fk-or-ink)]";
const ARROW_BTN =
  "grid size-9 cursor-pointer place-items-center rounded-lg text-[var(--fk-tx2)] hover:bg-[var(--fk-hover)] hover:text-[var(--fk-tx)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]";
const CELL_BTN =
  "relative flex h-11 cursor-pointer items-center justify-center rounded-lg text-[15px] text-[var(--fk-tx)] hover:bg-[var(--fk-hover)] disabled:cursor-not-allowed disabled:text-[var(--fk-tx3)] disabled:opacity-50 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-[var(--fk-or)] aria-pressed:bg-[var(--fk-or)] aria-pressed:text-white aria-selected:bg-[var(--fk-or)] aria-selected:text-white";

/** Where a day sits in a range (drawn as one continuous band). */
export type RangeDayRole = "single" | "start" | "end" | "between" | "preview" | "preview-end" | null;

/**
 * The role of one day in a range. `previewEnd` is the day under the pointer
 * or keyboard focus while the end is being picked (a lighter band).
 */
export function rangeDayRole(day: string, range: KitDateRangeValue, previewEnd?: string | null): RangeDayRole {
  const { from, to } = range;
  if (!from) return null;
  if (to) {
    if (day === from && day === to) return "single";
    if (day === from) return "start";
    if (day === to) return "end";
    return day > from && day < to ? "between" : null;
  }
  const p = previewEnd && previewEnd > from ? previewEnd : null;
  if (day === from) return p ? "start" : "single";
  if (!p) return null;
  if (day === p) return "preview-end";
  return day > from && day < p ? "preview" : null;
}

/** The band behind a day: full width between the ends, half width at each end. */
const BAND: Record<Exclude<RangeDayRole, null | "single">, string> = {
  start: "bg-[linear-gradient(to_right,transparent_50%,var(--fk-band)_50%)]",
  end: "bg-[linear-gradient(to_right,var(--fk-band)_50%,transparent_50%)]",
  between: "bg-[var(--fk-band)]",
  preview: "bg-[var(--fk-band)]",
  "preview-end": "bg-[linear-gradient(to_right,var(--fk-band)_50%,transparent_50%)]",
};

function addMonthsStart(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** A day in range mode: no own fill (the band sits behind it); ends are solid orange. Blocked: grey, no hover. */
const RANGE_CELL =
  "relative flex h-11 w-full cursor-pointer items-center justify-center rounded-lg text-[15px] text-[var(--fk-tx)] transition-[background-color,box-shadow] duration-100 hover:shadow-[inset_0_0_0_1.5px_var(--fk-or)] disabled:cursor-not-allowed disabled:text-[var(--fk-tx3)] disabled:opacity-50 disabled:hover:shadow-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--fk-or)]";

interface CalendarPanelProps {
  focus: Date;
  setFocus: (d: Date) => void;
  view: View;
  setView: (v: View) => void;
  minDate: Date;
  maxDate: Date;
  today: Date;
  allowed: (d: Date) => boolean;
  /** Days drawn as picked (a single day, or both ends of a range). */
  isPicked: (d: Date) => boolean;
  /** Days between the ends of a range (light tint). */
  isBetween?: (d: Date) => boolean;
  onChoose: (d: Date) => void;
  /** Line under the grid ("Pick the last day."). */
  footer?: React.ReactNode;
  /** Range mode: each day's place in the band. */
  rangeRole?: (d: Date) => RangeDayRole;
  /** Range mode: preview band colour while picking the end. */
  /** Months side by side (range on a laptop: 2). */
  months?: 1 | 2;
}

interface MonthGridProps {
  month: Date;
  focus: Date;
  today: Date;
  allowed: (d: Date) => boolean;
  isPicked: (d: Date) => boolean;
  isBetween?: (d: Date) => boolean;
  rangeRole?: (d: Date) => RangeDayRole;
  onChoose: (d: Date) => void;
}

/** One month of days, Monday first. In range mode the days sit edge to edge so the band is one piece. */
function MonthGrid({ month, focus, today, allowed, isPicked, isBetween, rangeRole, onChoose }: MonthGridProps): React.JSX.Element {
  const lead = (month.getDay() + 6) % 7;
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: Array<Date | null> = [...Array.from({ length: lead }, () => null), ...Array.from({ length: daysIn }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const focusIso = isoDay(focus);
  const todayIso = isoDay(today);
  return (
    <div role="grid" aria-label={`${MONTHS[month.getMonth()]} ${month.getFullYear()}`}>
      <div className="fk-cal-grid mb-1" role="row">
        {DAYS.map((d) => (
          <span key={d} role="columnheader" className="py-1 text-center text-[13px] text-[var(--fk-tx2)]">
            {d}
          </span>
        ))}
      </div>
      <div className={cn("fk-cal-grid", rangeRole && "fk-cal-band")} role="row">
        {cells.map((d, i) => {
          if (!d) return <span key={i} aria-hidden="true" />;
          const iso = isoDay(d);
          const ok = allowed(d);
          const role = rangeRole?.(d) ?? null;
          const end = role === "start" || role === "end" || role === "single";
          const inBand = role === "between" || role === "preview";
          const isToday = iso === todayIso;
          const picked = rangeRole ? end : isPicked(d);
          const day = (
            <button
              type="button"
              role="gridcell"
              data-day={iso}
              data-role={role ?? undefined}
              tabIndex={iso === focusIso ? 0 : -1}
              disabled={!ok}
              aria-selected={rangeRole ? end || role === "between" : picked}
              aria-label={`${formatKitDate(iso)}${role === "start" ? ", start" : role === "end" ? ", end" : role === "single" && rangeRole ? ", start" : ""}`}
              aria-current={isToday ? "date" : undefined}
              onClick={() => onChoose(d)}
              className={cn(
                rangeRole ? RANGE_CELL : CELL_BTN,
                rangeRole && end && "bg-[var(--fk-or)] font-medium text-white hover:bg-[var(--fk-or-hover)]",
                rangeRole && inBand && "text-[var(--fk-band-ink)]",
                rangeRole && role === "preview-end" && "shadow-[inset_0_0_0_1.5px_var(--fk-or)]",
                !rangeRole && !picked && isBetween?.(d) && "rounded-none bg-[var(--fk-or-tint)] hover:bg-[var(--fk-or-tint2)]",
              )}
            >
              {d.getDate()}
              {isToday && <span className={cn("absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full", picked ? "bg-white" : "bg-[var(--fk-tx2)]")} aria-hidden="true" />}
            </button>
          );
          if (!rangeRole) return <span key={i} className="contents">{day}</span>;
          const band = role && role !== "single" ? BAND[role] : "";
          return (
            <span key={i} className={cn("block", band, role === "preview" || role === "preview-end" ? "[--fk-band:var(--fk-or-tint)]" : "[--fk-band:var(--fk-or-tint2)]")}>
              {day}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The calendar inside the pop-up: month and year buttons that open their
 * own views, arrows, and the day grid with full keyboard support. Shared by
 * the date box and the date range box.
 */
function CalendarPanel({ focus, setFocus, view, setView, minDate, maxDate, today, allowed, isPicked, isBetween, onChoose, footer, rangeRole, months = 1 }: CalendarPanelProps): React.JSX.Element {
  const gridRef = useRef<HTMLDivElement>(null);
  // The first month shown. With two months it only moves when focus leaves both.
  const [base, setBase] = useState<Date>(() => addMonthsStart(focus, 0));
  const focusMonth = addMonthsStart(focus, 0);
  let first = base;
  if (months === 1 || focusMonth < base) first = focusMonth;
  else if (focusMonth > addMonthsStart(base, months - 1)) first = addMonthsStart(focusMonth, -(months - 1));
  if (first.getTime() !== base.getTime()) setBase(first);
  const clamp = (d: Date): Date => (d < minDate ? minDate : d > maxDate ? maxDate : d);

  // Keep keyboard focus on the focused day.
  useEffect(() => {
    if (view !== "days") return;
    const t = window.setTimeout(() => gridRef.current?.querySelector<HTMLElement>(`[data-day="${isoDay(focus)}"]`)?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [focus, view]);

  function onGridKey(e: React.KeyboardEvent): void {
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
      Home: () => addDays(focus, -((focus.getDay() + 6) % 7)),
      End: () => addDays(focus, 6 - ((focus.getDay() + 6) % 7)),
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      setFocus(clamp(move()));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (allowed(focus)) onChoose(focus);
    }
  }

  const shownMonths = Array.from({ length: months }, (_, i) => addMonthsStart(first, i));
  const canPrev = new Date(first.getFullYear(), first.getMonth(), 0) >= new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const canNext = addMonthsStart(first, months) <= maxDate;
  const years = Array.from({ length: maxDate.getFullYear() - minDate.getFullYear() + 1 }, (_, i) => minDate.getFullYear() + i);
  const step = (n: number): void => {
    setBase(addMonthsStart(first, n));
    setFocus(clamp(addMonths(focus, n)));
  };

  return (
    <>
      <div className={cn("mb-2 items-center gap-1", months === 2 && view === "days" ? "grid grid-cols-2 gap-x-6" : "flex justify-between")}>
        <div className="flex items-center">
          <button type="button" className={HEAD_BTN} aria-pressed={view === "months"} onClick={() => setView(view === "months" ? "days" : "months")}>
            {MONTHS[(view === "days" ? first : focus).getMonth()]}
            <HugeiconsIcon icon={ArrowDown01Icon} className="size-4 text-[var(--fk-tx2)]" strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" className={HEAD_BTN} aria-pressed={view === "years"} onClick={() => setView(view === "years" ? "days" : "years")}>
            {(view === "days" ? first : focus).getFullYear()}
            <HugeiconsIcon icon={ArrowDown01Icon} className="size-4 text-[var(--fk-tx2)]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        {view === "days" && (
          <div className="flex items-center justify-end">
            {months === 2 && shownMonths[1] && (
              // The second month's name, on the same line as the first month's buttons.
              <p className="mr-auto px-2.5 text-base font-medium text-[var(--fk-tx)]" aria-hidden="true">
                {MONTHS[shownMonths[1].getMonth()]} {shownMonths[1].getFullYear()}
              </p>
            )}
            <button type="button" className={ARROW_BTN} disabled={!canPrev} aria-label="Previous month" onClick={() => step(-1)}>
              <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" strokeWidth={2} aria-hidden="true" />
            </button>
            <button type="button" className={ARROW_BTN} disabled={!canNext} aria-label="Next month" onClick={() => step(1)}>
              <HugeiconsIcon icon={ArrowRight01Icon} className="size-5" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {view === "days" && (
        <div ref={gridRef} className={cn(months === 2 && "grid grid-cols-2 gap-6")} onKeyDown={onGridKey}>
          {shownMonths.map((m) => (
            <MonthGrid
              key={isoDay(m)}
              month={m}
              focus={focus}
              today={today}
              allowed={allowed}
              isPicked={isPicked}
              isBetween={isBetween}
              rangeRole={rangeRole}
              onChoose={onChoose}
            />
          ))}
        </div>
      )}

      {view === "months" && (
        <div className="grid grid-cols-3 gap-1.5">
          {MONTHS.map((m, i) => {
            const lastDay = new Date(focus.getFullYear(), i + 1, 0);
            const firstDay = new Date(focus.getFullYear(), i, 1);
            const ok = lastDay >= minDate && firstDay <= maxDate;
            return (
              <button
                key={m}
                type="button"
                disabled={!ok}
                aria-pressed={i === focus.getMonth()}
                onClick={() => {
                  setFocus(clamp(new Date(focus.getFullYear(), i, Math.min(focus.getDate(), lastDay.getDate()))));
                  setView("days");
                }}
                className={CELL_BTN}
              >
                {m.slice(0, 3)}
              </button>
            );
          })}
        </div>
      )}

      {view === "years" && (
        <div className="fk-scroll grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto" ref={(el) => el?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView?.({ block: "center" })}>
          {years.map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={y === focus.getFullYear()}
              onClick={() => {
                setFocus(clamp(new Date(y, focus.getMonth(), 1)));
                setView("months");
              }}
              className={CELL_BTN}
            >
              {y}
            </button>
          ))}
        </div>
      )}
      {footer}
    </>
  );
}

function triggerClass(invalid: boolean | undefined, open: boolean, disabled: boolean | undefined): string {
  return cn(
    kitBox(invalid, "w-full cursor-pointer gap-2.5 px-3.5 text-left text-base outline-none"),
    "focus-visible:border-[var(--fk-or)] focus-visible:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)]",
    open && "border-[var(--fk-or)]",
    disabled && "cursor-not-allowed opacity-60",
  );
}

export function KitDate({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  min,
  max,
  placeholder = "Select a date",
  disabled,
  isBlocked,
  startMonth,
}: KitDateProps): React.JSX.Element {
  const today = useMemo(() => new Date(new Date().setHours(0, 0, 0, 0)), []);
  const minDate = useMemo(() => parseIsoDay(min) ?? addDays(today, 1), [min, today]);
  const maxDate = useMemo(() => parseIsoDay(max) ?? new Date(today.getFullYear() + 2, 11, 31), [max, today]);
  const picked = parseIsoDay(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("days");
  const [focus, setFocus] = useState<Date>(picked ?? minDate);

  const allowed = (d: Date): boolean => d >= minDate && d <= maxDate && !isBlocked?.(isoDay(d));

  useEffect(() => {
    if (!open) return;
    setView("days");
    setFocus(picked ?? parseIsoDay(startMonth) ?? minDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset once per opening
  }, [open]);

  function choose(d: Date): void {
    if (!allowed(d)) return;
    onChange(isoDay(d));
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // Esc steps back: years or months first go to the day grid.
        if (!next && view !== "days" && details.reason === "escape-key") {
          setView("days");
          return;
        }
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <Popover.Trigger
        disabled={disabled}
        render={
          <button
            id={id}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-describedby={invalid ? `${id}-error` : undefined}
            className={triggerClass(invalid, open, disabled)}
          />
        }
      >
        <span className={cn("min-w-0 flex-1 truncate", value ? "text-[var(--fk-tx)]" : "text-[var(--fk-ph)]")}>{value ? formatKitDate(value) : placeholder}</span>
        <HugeiconsIcon icon={Calendar03Icon} className="size-5 shrink-0 text-[var(--fk-tx2)]" strokeWidth={1.7} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-[1000]">
          <Popover.Popup aria-label="Choose a date" initialFocus={false} className={cn(KIT_MENU, "w-[min(320px,calc(100vw-16px))] p-3")}>
            <CalendarPanel
              focus={focus}
              setFocus={setFocus}
              view={view}
              setView={setView}
              minDate={minDate}
              maxDate={maxDate}
              today={today}
              allowed={allowed}
              isPicked={(d) => !!picked && isoDay(d) === isoDay(picked)}
              onChoose={choose}
            />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* ─── Date range ─────────────────────────────────────────────────────────── */

export interface KitDateRangeValue {
  /** "YYYY-MM-DD" or "". */
  from: string;
  to: string;
}

/** Whole days from `from` to `to`, both counted ("1 Jan" to "3 Jan" is 3). */
export function rangeDays(from: string, to: string): number {
  const a = parseIsoDay(from);
  const b = parseIsoDay(to);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
}

/** Which end the next tap sets. */
export type RangeEnd = "start" | "end";

/**
 * One tap on the calendar. First tap (or a tap before From) sets From and
 * clears To. Second tap sets To, unless it makes the range longer than
 * `maxDays` (then it says so and keeps From). `done` means both ends are set.
 * `editing` "start" (the Start box was tapped on a full range): a day up to
 * To moves only the start; a day after To starts over.
 */
export function pickRangeDay(range: KitDateRangeValue, day: string, maxDays?: number, editing?: RangeEnd): { range: KitDateRangeValue; done: boolean; message: string | null } {
  if (editing === "start" && range.to && day <= range.to) {
    if (maxDays !== undefined && rangeDays(day, range.to) > maxDays) return { range, done: false, message: `Pick up to ${maxDays} days.` };
    return { range: { from: day, to: range.to }, done: true, message: null };
  }
  const endEdit = editing === "end" && !!range.from;
  if (!range.from || (range.to && !endEdit) || editing === "start" || day < range.from) return { range: { from: day, to: "" }, done: false, message: null };
  if (maxDays !== undefined && rangeDays(range.from, day) > maxDays) {
    return { range, done: false, message: `Pick up to ${maxDays} days.` };
  }
  return { range: { from: range.from, to: day }, done: true, message: null };
}

/** Which end is being picked now (the box with the orange edge), or null when both are set. */
export function rangeEditing(range: KitDateRangeValue, chosen: RangeEnd | null): RangeEnd | null {
  if (chosen) return chosen;
  if (!range.from) return "start";
  if (!range.to) return "end";
  return null;
}

/** "12 Dec", or "12 Dec 2027" when it is not this year. */
export function shortKitDate(s: string, thisYear = new Date().getFullYear()): string {
  const d = parseIsoDay(s);
  if (!d) return "";
  const dm = `${d.getDate()} ${MONTHS[d.getMonth()]!.slice(0, 3)}`;
  return d.getFullYear() === thisYear ? dm : `${dm} ${d.getFullYear()}`;
}

/** "12 Dec to 18 Dec · 7 days" (or "1 day"). Empty until both ends are set. */
export function rangeSummary(range: KitDateRangeValue, thisYear?: number): string {
  const n = rangeDays(range.from, range.to);
  if (!n) return "";
  return `${shortKitDate(range.from, thisYear)} to ${shortKitDate(range.to, thisYear)} · ${n} ${n === 1 ? "day" : "days"}`;
}

/** True while the screen has room for two months side by side (laptop). */
function useTwoMonths(): boolean {
  const [two, setTwo] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(min-width: 720px)");
    if (!mq) return;
    const on = (): void => setTwo(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return two;
}

/** The error for a range typed or saved elsewhere, or null. */
export function checkDateRange(range: KitDateRangeValue, maxDays?: number): string | null {
  if (!range.from || !range.to) return null;
  if (range.to < range.from) return "The end date cannot be before the start date.";
  if (maxDays !== undefined && rangeDays(range.from, range.to) > maxDays) return `Pick up to ${maxDays} days.`;
  return null;
}

export interface KitDateRangeProps {
  id: string;
  value: KitDateRangeValue;
  onChange: (value: KitDateRangeValue) => void;
  invalid?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  /** Longest range allowed, in days ("up to 90 days"). */
  maxDays?: number;
  isBlocked?: (iso: string) => boolean;
}

const END_BOX =
  "flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded-[10px] border bg-[var(--fk-field)] px-3 py-1.5 text-left transition-[border-color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed";

/**
 * From and To in one calendar. Top: two small boxes "Start" and "End"; the
 * one being picked has the orange edge. Ends are solid orange, the days
 * between one continuous band; while picking the end a lighter band follows
 * the pointer or keyboard focus. Bottom: "12 Dec to 18 Dec · 7 days", Clear
 * and Done. Two months on a laptop, one on a phone. To can never be before From.
 */
export function KitDateRange({ id, value, onChange, invalid, disabled, min, max, maxDays, isBlocked }: KitDateRangeProps): React.JSX.Element {
  const today = useMemo(() => new Date(new Date().setHours(0, 0, 0, 0)), []);
  const minDate = useMemo(() => parseIsoDay(min) ?? addDays(today, 1), [min, today]);
  const maxDate = useMemo(() => parseIsoDay(max) ?? new Date(today.getFullYear() + 2, 11, 31), [max, today]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("days");
  const [focus, setFocus] = useState<Date>(parseIsoDay(value.from) ?? minDate);
  const [message, setMessage] = useState<string | null>(null);
  const [hoverDay, setHoverDay] = useState<string | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const [chosen, setChosen] = useState<RangeEnd | null>(null);
  const two = useTwoMonths();

  useEffect(() => {
    if (!open) return;
    setView("days");
    setMessage(null);
    setChosen(null);
    setHoverDay(null);
    setFocus(parseIsoDay(value.from) ?? minDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset once per opening
  }, [open]);

  const allowed = (d: Date): boolean => d >= minDate && d <= maxDate && !isBlocked?.(isoDay(d));
  const editing = rangeEditing(value, chosen);
  // Preview only while the end is being picked: the day under the pointer, or the keyboard's day.
  const previewEnd = editing === "end" && !value.to ? (keyboard ? isoDay(focus) : hoverDay) : null;
  const shown = value.from ? `${formatKitDate(value.from)}${value.to ? ` to ${formatKitDate(value.to)}` : " to ..."}` : "";
  const days = rangeDays(value.from, value.to);
  const year = today.getFullYear();
  const summary = rangeSummary(value, year);

  const endBox = (which: RangeEnd): React.JSX.Element => {
    const day = which === "start" ? value.from : value.to;
    const active = editing === which;
    return (
      <button
        type="button"
        aria-pressed={active}
        disabled={which === "end" && !value.from}
        onClick={() => setChosen(which)}
        className={cn(END_BOX, active ? "border-[var(--fk-or)] shadow-[0_0_0_3px_rgba(239,72,7,0.12)]" : "border-[var(--fk-line)] hover:border-[var(--fk-tx3)]")}
      >
        <span className="text-[13px] leading-tight text-[var(--fk-tx2)]">{which === "start" ? "Start" : "End"}</span>
        <span className={cn("text-[15px] leading-snug font-medium", day ? "text-[var(--fk-tx)]" : "text-[var(--fk-ph)]")}>{day ? shortKitDate(day, year) : "Pick a date"}</span>
      </button>
    );
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        if (!next && view !== "days" && details.reason === "escape-key") {
          setView("days");
          return;
        }
        setOpen(next);
      }}
    >
      <Popover.Trigger
        disabled={disabled}
        render={
          <button
            id={id}
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-describedby={cn(invalid && `${id}-error`, days > 0 && `${id}-days`) || undefined}
            className={triggerClass(invalid, open, disabled)}
          />
        }
      >
        <span className={cn("min-w-0 flex-1 [overflow-wrap:anywhere]", shown ? "text-[var(--fk-tx)]" : "text-[var(--fk-ph)]")}>{shown || "Select start and end dates"}</span>
        {days > 0 && (
          <span id={`${id}-days`} className="shrink-0 text-sm text-[var(--fk-tx2)] tabular-nums">
            {days} {days === 1 ? "day" : "days"}
          </span>
        )}
        <HugeiconsIcon icon={Calendar03Icon} className="size-5 shrink-0 text-[var(--fk-tx2)]" strokeWidth={1.7} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={8} className="z-[1000]">
          <Popover.Popup
            aria-label="Choose start and end dates"
            initialFocus={false}
            className={cn(KIT_MENU, "p-3", two ? "w-[min(640px,calc(100vw-16px))]" : "w-[min(320px,calc(100vw-16px))]")}
            onPointerOver={(e) => {
              setKeyboard(false);
              setHoverDay((e.target as HTMLElement).closest<HTMLElement>("[data-day]")?.dataset.day ?? null);
            }}
            onPointerLeave={() => setHoverDay(null)}
            onKeyDown={() => setKeyboard(true)}
          >
            <div className="mb-3 flex gap-2" data-range-ends>
              {endBox("start")}
              {endBox("end")}
            </div>
            <CalendarPanel
              focus={focus}
              setFocus={setFocus}
              view={view}
              setView={setView}
              minDate={minDate}
              maxDate={maxDate}
              today={today}
              allowed={allowed}
              isPicked={(d) => isoDay(d) === value.from || isoDay(d) === value.to}
              rangeRole={(d) => rangeDayRole(isoDay(d), value, previewEnd)}
              months={two ? 2 : 1}
              onChoose={(d) => {
                const r = pickRangeDay(value, isoDay(d), maxDays, editing ?? undefined);
                setMessage(r.message);
                if (r.range !== value) onChange(r.range);
                // Next tap: the end after a new start; nothing after a full range.
                setChosen(r.done ? null : r.range.from && !r.range.to ? "end" : chosen);
              }}
            />
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--fk-rule)] pt-3">
              <p className={cn("min-w-0 flex-1 text-[15px]", message ? "text-[var(--fk-rd-ink)]" : summary ? "font-medium text-[var(--fk-tx)]" : "text-[var(--fk-tx2)]")} aria-live="polite">
                {message ?? (summary || (editing === "end" ? `Pick the end date${maxDays ? ` (up to ${maxDays} days)` : ""}.` : "Pick the start date."))}
              </p>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={!value.from}
                  onClick={() => {
                    onChange({ from: "", to: "" });
                    setChosen(null);
                    setMessage(null);
                  }}
                  className="h-10 cursor-pointer rounded-full px-3.5 text-[15px] font-medium text-[var(--fk-tx2)] transition-colors duration-150 hover:text-[var(--fk-tx)] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="h-10 cursor-pointer rounded-full bg-[var(--fk-or)] px-5 text-[15px] font-medium text-white transition-colors duration-150 hover:bg-[var(--fk-or-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)]"
                >
                  Done
                </button>
              </div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
