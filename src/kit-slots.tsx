"use client";

/**
 * Form Kit time slot picker (round 18): pick a date with the kit calendar,
 * then a grid of slots. Booked slots are greyed and cannot be picked. Times
 * show in India time, 12-hour ("10:30 AM"), whatever the device clock says.
 * The slots come in as a prop; the caller loads them (`loading`) and the box
 * shows skeletons of the same size, so nothing jumps.
 *
 * @module components/form-kit/kit-slots
 */

import { useRef } from "react";
import { cn } from "./cn.js";
import { KitDate } from "./kit-date.js";
import { KitError } from "./kit-field.js";
import { KIT_SECONDARY_BUTTON } from "./kit-styles.js";
import { nextRadioIndex } from "./kit-choice.js";

export interface KitSlot {
  /** Start time, ISO with offset ("2026-12-14T10:30:00+05:30") or any Date-parsable string. */
  start: string;
  booked?: boolean;
}

const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });

/** "10:30 AM" in India time. */
export function formatSlotIst(start: string): string {
  const d = new Date(start);
  if (Number.isNaN(d.getTime())) return "";
  return IST.format(d).replace(/\s?(am|pm)$/i, (m) => ` ${m.trim().toUpperCase()}`);
}

/** Only slots that can be picked: not booked and with a real time. */
export function openSlots(slots: readonly KitSlot[]): KitSlot[] {
  return slots.filter((s) => !s.booked && !Number.isNaN(new Date(s.start).getTime()));
}

/** Picking: a booked or unknown slot is never picked; returns the slot start or null. */
export function pickSlot(slots: readonly KitSlot[], start: string): string | null {
  const s = slots.find((x) => x.start === start);
  return s && !s.booked ? s.start : null;
}

export interface KitTimeSlotsProps {
  id: string;
  date: string;
  onDateChange: (date: string) => void;
  /** Slots for `date`. */
  slots: readonly KitSlot[];
  /** Picked slot start, or "". */
  value: string;
  onChange: (start: string) => void;
  loading?: boolean;
  /** Slots failed to load; shows a short line and Try again. */
  loadError?: string | null;
  onRetry?: () => void;
  invalid?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  isDayBlocked?: (iso: string) => boolean;
}

export function KitTimeSlots({ id, date, onDateChange, slots, value, onChange, loading, loadError, onRetry, invalid, disabled, min, max, isDayBlocked }: KitTimeSlotsProps): React.JSX.Element {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const pickedIndex = slots.findIndex((s) => s.start === value);
  const firstOpen = slots.findIndex((s) => !s.booked);
  const tabStop = pickedIndex >= 0 ? pickedIndex : firstOpen;
  const free = openSlots(slots).length;

  return (
    <div>
      <KitDate
        id={`${id}-date`}
        value={date}
        onChange={(d) => {
          onDateChange(d);
          if (value) onChange("");
        }}
        min={min}
        max={max}
        isBlocked={isDayBlocked}
        disabled={disabled}
        placeholder="Select a date"
      />
      {date && (
        <div className="mt-3" aria-busy={loading || undefined}>
          {loading ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-hidden="true">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className="h-11 animate-pulse rounded-[10px] bg-[var(--fk-hover)] motion-reduce:animate-none" />
              ))}
            </div>
          ) : loadError ? (
            <div>
              <KitError id={`${id}-load`} message={loadError} />
              {onRetry && (
                <button type="button" onClick={onRetry} className={KIT_SECONDARY_BUTTON}>
                  Try again
                </button>
              )}
            </div>
          ) : slots.length === 0 || free === 0 ? (
            <p className="rounded-xl bg-[var(--fk-bg)] px-4 py-3 text-[15px] text-[var(--fk-tx2)]">
              {slots.length === 0 ? "No slots on this day. Pick another date." : "Every slot on this day is booked. Pick another date."}
            </p>
          ) : (
            <div
              id={id}
              role="radiogroup"
              aria-labelledby={`${id}-label`}
              aria-describedby={invalid ? `${id}-error` : undefined}
              className="grid grid-cols-3 gap-2 sm:grid-cols-4"
            >
              {slots.map((s, i) => {
                const on = s.start === value;
                const time = formatSlotIst(s.start);
                return (
                  <button
                    key={s.start}
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-disabled={s.booked || disabled || undefined}
                    aria-label={s.booked ? `${time}, booked` : time}
                    tabIndex={i === tabStop ? 0 : -1}
                    onClick={() => {
                      const p = pickSlot(slots, s.start);
                      if (p && !disabled) onChange(p);
                    }}
                    onKeyDown={(e) => {
                      const n = nextRadioIndex(e.key, i, slots.length, (j) => !!slots[j]?.booked);
                      if (n === null) return;
                      e.preventDefault();
                      onChange(slots[n]!.start);
                      refs.current[n]?.focus();
                    }}
                    className={cn(
                      "h-11 cursor-pointer rounded-[10px] border text-[15px] tabular-nums transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)]",
                      on
                        ? "border-[var(--fk-or)] bg-[var(--fk-or)] font-medium text-white"
                        : s.booked
                          ? "cursor-not-allowed border-[var(--fk-rule)] bg-[var(--fk-bg)] text-[var(--fk-tx3)] line-through"
                          : invalid
                            ? "border-[var(--fk-rd)] bg-[var(--fk-field)] text-[var(--fk-tx)]"
                            : "border-[var(--fk-line)] bg-[var(--fk-field)] text-[var(--fk-tx)] hover:border-[var(--fk-or)] hover:bg-[var(--fk-or-tint)]",
                    )}
                  >
                    {time}
                  </button>
                );
              })}
            </div>
          )}
          {!loading && !loadError && free > 0 && <p className="mt-2 text-[13px] text-[var(--fk-tx2)]">Times are in India time (IST).</p>}
        </div>
      )}
    </div>
  );
}
