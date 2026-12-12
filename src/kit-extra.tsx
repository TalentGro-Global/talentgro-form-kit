"use client";

/**
 * Form Kit extra inputs: number stepper, rating 1 to 5, checkbox group,
 * PIN code with city fill, GSTIN with a format check.
 *
 * Same rules as the rest of the kit: 44 px boxes and buttons, 16 px text,
 * keys that do not fit are blocked with a short note, red only on a real
 * failure, and an error clears as soon as the value is right.
 *
 * @module components/form-kit/kit-extra
 */

import { useRef, useState } from "react";
import { useFormKit } from "./kit-provider.js";
import { HugeiconsIcon } from "@hugeicons/react";
import { Location01Icon, MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { KitCheckbox, KitError, KitTextInput, kitBox } from "./kit-field.js";
import { KIT_INPUT, KIT_NOTE } from "./kit-styles.js";

/* ─── Number stepper ─────────────────────────────────────────────────────── */

export interface KitStepperProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** What is counted, for the buttons' names ("seats"). */
  unit?: string;
}

const STEP_BUTTON =
  "grid size-11 shrink-0 cursor-pointer place-items-center text-[var(--fk-tx2)] transition-[background-color,color] duration-150 hover:bg-[var(--fk-hover)] hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--fk-or)] aria-disabled:cursor-default aria-disabled:text-[var(--fk-line)] aria-disabled:hover:bg-transparent";

/** − value + in one 44 px box. Arrow Up/Down also change it. */
export function KitStepper({ id, value, onChange, min = 0, max = 99, step = 1, unit = "" }: KitStepperProps): React.JSX.Element {
  // What is typed while the box has focus; null shows the value itself.
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (n: number): number => Math.min(max, Math.max(min, n));
  const atMin = value <= min;
  const atMax = value >= max;
  const what = unit ? ` ${unit}` : "";
  return (
    <div className={kitBox(false, "w-40 overflow-hidden")}>
      <button type="button" aria-label={`Fewer${what}`} aria-controls={id} aria-disabled={atMin || undefined} onClick={() => {
          setDraft(null);
          if (!atMin) onChange(clamp(value - step));
        }} className={cn(STEP_BUTTON, "border-r border-[var(--fk-rule)]")}>
        <HugeiconsIcon icon={MinusSignIcon} className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      </button>
      <input
        id={id}
        role="spinbutton"
        inputMode="numeric"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        value={draft ?? String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, String(max).length);
          setDraft(digits);
          if (digits) onChange(clamp(Number(digits)));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setDraft(null);
            onChange(clamp(value + (e.key === "ArrowUp" ? step : -step)));
          }
        }}
        className={cn(KIT_INPUT, "px-1 text-center tabular-nums")}
      />
      <button type="button" aria-label={`More${what}`} aria-controls={id} aria-disabled={atMax || undefined} onClick={() => {
          setDraft(null);
          if (!atMax) onChange(clamp(value + step));
        }} className={cn(STEP_BUTTON, "border-l border-[var(--fk-rule)]")}>
        <HugeiconsIcon icon={PlusSignIcon} className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

/* ─── Rating 1 to 5 ──────────────────────────────────────────────────────── */

export interface KitRatingProps {
  id: string;
  /** 0 when not picked yet. */
  value: number;
  onChange: (value: number) => void;
  /** Words for 1 to 5, read out and shown after the stars. */
  labels?: readonly [string, string, string, string, string];
  invalid?: boolean;
  disabled?: boolean;
}

const RATING_WORDS = ["Poor", "Fair", "Good", "Very good", "Excellent"] as const;

/**
 * Five 40 px yellow stars as a radio group (owner, round 18: bigger, yellow
 * not orange). Each tap target is 48 px. Tab lands on it, the arrow keys move
 * the pick (native radios), a small pop on pick. The word sits after the stars.
 */
export function KitRating({ id, value, onChange, labels = RATING_WORDS, invalid, disabled }: KitRatingProps): React.JSX.Element {
  const [hover, setHover] = useState(0);
  const [popped, setPopped] = useState(0);
  const shown = hover || value;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", disabled && "opacity-60")}>
      <div
        id={id}
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-describedby={invalid ? `${id}-error` : undefined}
        aria-disabled={disabled || undefined}
        className="-ml-1 flex gap-0.5"
        onPointerLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const filled = n <= shown;
          return (
            <label
              key={n}
              onPointerEnter={(e) => !disabled && e.pointerType === "mouse" && setHover(n)}
              className={cn(
                "grid size-12 place-items-center rounded-xl has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[var(--fk-or)]",
                disabled ? "cursor-not-allowed" : "cursor-pointer",
              )}
            >
              <input
                type="radio"
                name={id}
                value={n}
                checked={value === n}
                disabled={disabled}
                onChange={() => {
                  setPopped(n);
                  onChange(n);
                }}
                aria-label={`${n} of 5, ${labels[n - 1]}`}
                className="sr-only"
              />
              <svg
                viewBox="0 0 24 24"
                data-filled={filled || undefined}
                className={cn("size-10 transition-transform duration-150 motion-reduce:transition-none", popped === n && value === n && "fk-star-pop")}
                onAnimationEnd={() => setPopped(0)}
                aria-hidden="true"
                style={{ transform: hover === n && popped !== n ? "scale(1.08)" : undefined }}
              >
                <path
                  d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.9 1.05-6.13L3.1 9.3l6.15-.9L12 2.8z"
                  fill={filled ? "var(--fk-star)" : "none"}
                  stroke={filled ? "var(--fk-star-edge)" : invalid ? "var(--fk-rd)" : "var(--fk-ctl)"}
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                  className="transition-[fill,stroke] duration-150"
                />
              </svg>
            </label>
          );
        })}
      </div>
      <span className="min-w-[5.5rem] text-base text-[var(--fk-tx2)]" aria-hidden="true">
        {shown ? labels[shown - 1] : ""}
      </span>
    </div>
  );
}

/* ─── Checkbox group ─────────────────────────────────────────────────────── */

export interface KitCheckboxGroupProps {
  id: string;
  options: ReadonlyArray<{ id: string; label: string }>;
  value: readonly string[];
  onChange: (value: string[]) => void;
  invalid?: boolean;
  /** Two columns on a laptop for short labels. */
  columns?: 1 | 2;
}

/** Several ticks under one label (use `KitField group`). */
export function KitCheckboxGroup({ id, options, value, onChange, invalid, columns = 1 }: KitCheckboxGroupProps): React.JSX.Element {
  return (
    <div id={id} role="group" tabIndex={-1} aria-labelledby={`${id}-label`} aria-describedby={invalid ? `${id}-error` : undefined} className={cn("-my-1.5 grid outline-none", columns === 2 && "sm:grid-cols-2 sm:gap-x-4")}>
      {options.map((o) => (
        <KitCheckbox
          key={o.id}
          id={`${id}-${o.id}`}
          checked={value.includes(o.id)}
          invalid={invalid}
          onChange={(on) => onChange(on ? [...value, o.id] : value.filter((x) => x !== o.id))}
        >
          {o.label}
        </KitCheckbox>
      ))}
    </div>
  );
}

/* ─── PIN code with city fill ────────────────────────────────────────────── */

/** An Indian PIN code: 6 digits, not starting with 0. */
export const PIN_PATTERN = /^[1-9]\d{5}$/;

export interface KitPlace {
  city: string;
  state: string;
}

export interface KitPinCodeProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Finds the place for a full PIN (server route in real forms); null when there is none. */
  lookup: (pin: string) => Promise<KitPlace | null>;
  /** The place found, or null while typing or when none was found. */
  onPlace?: (place: KitPlace | null) => void;
}

type PinState = { at: "idle" } | { at: "checking" } | { at: "found"; place: KitPlace } | { at: "failed"; message: string };

/** 6 digits; once full, a grey "Checking PIN code..." then the city and state, or a short red line. */
export function KitPinCode({ id, value, onChange, lookup, onPlace }: KitPinCodeProps): React.JSX.Element {
  const [state, setState] = useState<PinState>({ at: "idle" });
  const ask = useRef(0);
  const { reportError } = useFormKit();

  function change(next: string): void {
    onChange(next);
    if (next === value) return;
    const n = ++ask.current;
    if (next.length < 6) {
      setState({ at: "idle" });
      onPlace?.(null);
      return;
    }
    if (!PIN_PATTERN.test(next)) {
      setState({ at: "failed", message: "A PIN code does not start with 0." });
      onPlace?.(null);
      return;
    }
    setState({ at: "checking" });
    lookup(next).then(
      (place) => {
        if (n !== ask.current) return; // the PIN changed while we looked
        setState(place ? { at: "found", place } : { at: "failed", message: "We could not find this PIN code. Check it." });
        onPlace?.(place);
      },
      (err: unknown) => {
        if (n !== ask.current) return;
        reportError(err, { tags: { component: "kit-pin-code" } });
        setState({ at: "failed", message: "We could not check this PIN code. Try again." });
        onPlace?.(null);
      },
    );
  }

  const failed = state.at === "failed";
  return (
    <>
      <KitTextInput
        id={id}
        value={value}
        onChange={change}
        clean={(raw) => raw.replace(/\D/g, "").slice(0, 6)}
        isBlocked={(raw) => /[^\d\s]/.test(raw)}
        blockedNote="Numbers only."
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="6-digit PIN code"
        invalid={failed}
        aria-busy={state.at === "checking" || undefined}
        suffix={
          state.at === "checking" ? (
            <span className="mr-3.5 size-4 shrink-0 animate-spin rounded-full border-2 border-[var(--fk-rule)] border-t-[var(--fk-tx3)] motion-reduce:animate-none" aria-hidden="true" />
          ) : undefined
        }
      />
      <p className={cn(KIT_NOTE, "flex items-center gap-1.5", state.at === "idle" || failed ? "sr-only" : "")} aria-live="polite" id={`${id}-place`}>
        {state.at === "checking" && "Checking PIN code..."}
        {state.at === "found" && (
          <>
            <HugeiconsIcon icon={Location01Icon} className="size-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
            {state.place.city}, {state.place.state}
          </>
        )}
      </p>
      <KitError id={`${id}-error`} message={failed ? state.message : null} />
    </>
  );
}

/* ─── GSTIN ──────────────────────────────────────────────────────────────── */

/** 15 characters: state code, PAN, entity number, Z, check character. */
export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidGstin(value: string): boolean {
  return GSTIN_PATTERN.test(value);
}

/** Upper case, letters and numbers only, up to 15. */
export function cleanGstin(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 15);
}

export interface KitGstinProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

/** GSTIN box: upper case as typed; a short red line when 15 characters do not fit the format, or on leaving a part-typed box. */
export function KitGstin({ id, value, onChange }: KitGstinProps): React.JSX.Element {
  const [left, setLeft] = useState(false);
  const full = value.length === 15;
  const bad = value.length > 0 && !isValidGstin(value) && (full || left);
  return (
    <>
      <KitTextInput
        id={id}
        value={value}
        onChange={(v) => {
          setLeft(false);
          onChange(v);
        }}
        onBlur={() => setLeft(true)}
        clean={cleanGstin}
        isBlocked={(raw) => /[^A-Za-z0-9\s]/.test(raw)}
        blockedNote="Letters and numbers only."
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="15-character GSTIN"
        invalid={bad}
        className="tracking-[0.04em] placeholder:tracking-normal"
      />
      <KitError id={`${id}-error`} message={bad ? (full ? "Check the GSTIN. The format does not match." : "A GSTIN has 15 characters.") : null} />
    </>
  );
}
