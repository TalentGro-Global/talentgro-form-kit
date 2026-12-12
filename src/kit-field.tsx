"use client";

/**
 * Form Kit fields: label above the box, a red * for required, a ? that opens
 * extra detail on a click, a short error with a small shake, text boxes that
 * block keys that do not fit (with a short note that hides on the next good
 * key), a textarea with a counter, a checkbox and tiles with a round tick.
 *
 * Owner rules (RULES.md, 11 Dec 2026): no green tick inside boxes, never the
 * word "optional", hints say what to type and never hold a sample value.
 *
 * @module components/form-kit/kit-field
 */

import { useLayoutEffect, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, HelpCircleIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { KIT_BOX, KIT_BOX_BAD, KIT_BOX_FOCUS, KIT_FIELD_GAP, KIT_INPUT, KIT_LABEL, KIT_MSG, KIT_NOTE, KIT_PICKED } from "./kit-styles.js";

/* ─── Error line ─────────────────────────────────────────────────────────── */

/** Short message with a small shake each time it appears or changes. */
export function KitError({ id, message, className }: { id?: string; message?: string | null; className?: string }): React.JSX.Element | null {
  if (!message) return null;
  return (
    <p key={message} id={id} role="alert" className={cn(KIT_MSG, "fk-shake", className)}>
      <HugeiconsIcon icon={AlertCircleIcon} className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

/* ─── Help bubble ────────────────────────────────────────────────────────── */

/**
 * A ? that opens a light bubble with a tail pointing at it (owner, round 18:
 * "not black, with a tail"). Base UI Popover: opens on click, tap, Enter or
 * Space; closes on Esc, a tap outside or a second click; focus goes back to
 * the ?. It flips below when there is no room above and shifts sideways to
 * stay 12 px inside the screen, the tail still on the icon.
 */
export function KitHelp({ text, label }: { text: string; label: string }): React.JSX.Element {
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`More about ${label}`}
        className="-my-2 ml-0.5 grid size-8 cursor-pointer place-items-center rounded-full text-[var(--fk-tx3)] transition-colors duration-150 hover:bg-[var(--fk-or-tint)] hover:text-[var(--fk-or-ink)] data-[popup-open]:bg-[var(--fk-or-tint)] data-[popup-open]:text-[var(--fk-or-ink)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
      >
        <HugeiconsIcon icon={HelpCircleIcon} className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="center" sideOffset={10} collisionPadding={12} arrowPadding={14} className="z-[1000]">
          <Popover.Popup
            initialFocus={false}
            className="fk-menu relative max-w-[min(260px,calc(100vw-24px))] rounded-xl border border-[var(--fk-rule)] bg-[var(--fk-panel)] px-3.5 py-2.5 font-body text-sm leading-snug font-normal text-[var(--fk-tx)] shadow-[var(--fk-shadow-menu)] outline-none"
          >
            <Popover.Arrow className="group/arrow absolute h-[7px] w-3.5 data-[side=bottom]:-top-[7px] data-[side=bottom]:rotate-180 data-[side=top]:-bottom-[7px]">
              <svg viewBox="0 0 14 7" className="block h-[7px] w-3.5" aria-hidden="true">
                <path d="M0 0 L7 7 L14 0" fill="var(--fk-panel)" />
                <path d="M0 0 L7 7 L14 0" fill="none" stroke="var(--fk-rule)" strokeWidth="1" />
              </svg>
            </Popover.Arrow>
            <Popover.Description render={<span className="block" />}>{text}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* ─── Field wrapper ──────────────────────────────────────────────────────── */

export interface KitFieldProps {
  /** Id of the control, so the label points at it. */
  id: string;
  label: string;
  required?: boolean;
  help?: string;
  error?: string | null;
  /** Use a `<p>` label (for groups: tiles, checkboxes) instead of `<label>`. */
  group?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** Label above, the control, then the error line. */
export function KitField({ id, label, required, help, error, group, className, children }: KitFieldProps): React.JSX.Element {
  const Label = group ? "p" : "label";
  return (
    <div className={cn(KIT_FIELD_GAP, className)} data-kit-field={id}>
      <div className="mb-[9px] flex min-h-[17px] items-center">
        <Label {...(group ? { id: `${id}-label` } : { htmlFor: id })} className={KIT_LABEL}>
          {label}
          {required && (
            <span className="ml-0.5 text-[var(--fk-or-ink)]" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {help && <KitHelp text={help} label={label} />}
      </div>
      {children}
      <KitError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Classes for a box wrapper in its state. */
export function kitBox(invalid?: boolean, className?: string): string {
  return cn(KIT_BOX, KIT_BOX_FOCUS, invalid && KIT_BOX_BAD, className);
}

/* ─── Text box ───────────────────────────────────────────────────────────── */

export interface KitTextInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "prefix"> {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Typing rule: returns the value with keys that do not fit removed. */
  clean?: (raw: string) => string;
  /** Note shown when a key was blocked ("Letters only."). Hides on the next good key. */
  blockedNote?: string;
  /** Decides if a typed value had a blocked key (default: a key was dropped). */
  isBlocked?: (raw: string) => boolean;
  invalid?: boolean;
  /** Something fixed at the start of the box ("+91"). */
  prefix?: React.ReactNode;
  /** Something at the end (an icon button). */
  suffix?: React.ReactNode;
  boxClassName?: string;
}

/** One-line text box. */
export function KitTextInput({
  id,
  value,
  onChange,
  clean,
  blockedNote,
  isBlocked,
  invalid,
  prefix,
  suffix,
  boxClassName,
  className,
  ...rest
}: KitTextInputProps): React.JSX.Element {
  const [blocked, setBlocked] = useState(false);
  return (
    <>
      <div className={kitBox(invalid, boxClassName)}>
        {prefix}
        <input
          id={id}
          value={value}
          onChange={(e) => {
            const raw = e.target.value;
            const next = clean ? clean(raw) : raw;
            // A key was dropped (not a cut to the length limit): show the note.
            const dropped = isBlocked ? isBlocked(raw) : next !== raw && raw.length > value.length && next.length <= value.length;
            setBlocked(!!blockedNote && dropped);
            onChange(next);
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={cn(invalid && `${id}-error`, blocked && `${id}-note`) || undefined}
          className={cn(KIT_INPUT, className)}
          {...rest}
        />
        {suffix}
      </div>
      {blocked && blockedNote && !invalid && (
        <p id={`${id}-note`} className={KIT_NOTE} aria-live="polite">
          {blockedNote}
        </p>
      )}
    </>
  );
}

/* ─── Textarea ───────────────────────────────────────────────────────────── */

export interface KitTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  /** Shows "12 / 300" under the box. */
  counterMax?: number;
}

/** "amber" in the last 10 percent, "red" at the limit. */
export function counterTone(length: number, max: number): "calm" | "amber" | "red" {
  if (length >= max) return "red";
  if (length >= Math.ceil(max * 0.9)) return "amber";
  return "calm";
}

/** What a screen reader hears: only near the limit, in steps, never on every key. */
export function counterAnnouncement(length: number, max: number): string {
  const left = max - length;
  if (counterTone(length, max) === "calm") return "";
  if (left <= 0) return "No characters left.";
  // Step of 5 (and the last 5 one by one), so typing does not flood the live region.
  if (left > 5 && left % 5 !== 0) return "";
  return `${left} ${left === 1 ? "character" : "characters"} left.`;
}

const supportsFieldSizing = (): boolean => typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("field-sizing", "content");

/**
 * Starts at 3 lines and grows as the person types, up to about 10 lines, then
 * scrolls. `field-sizing: content` where the browser has it; elsewhere the
 * height follows `scrollHeight` before paint (no flicker).
 */
export function KitTextarea({ id, value, onChange, invalid, counterMax, className, disabled, ...rest }: KitTextareaProps): React.JSX.Element {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [spoken, setSpoken] = useState("");
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cs = window.getComputedStyle(el);
    const max = parseFloat(cs.maxHeight) || Infinity;
    if (!supportsFieldSizing()) {
      el.style.height = "auto";
      const min = parseFloat(cs.minHeight) || 0;
      el.style.height = `${Math.min(max, Math.max(min, el.scrollHeight + 2))}px`;
    }
    el.dataset.full = String(el.scrollHeight > max);
  }, [value]);
  const tone = counterMax === undefined ? "calm" : counterTone(value.length, counterMax);
  return (
    <>
      <div className={cn(kitBox(invalid), "h-auto items-stretch", disabled && "bg-[var(--fk-bg)] opacity-60")}>
        <textarea
          ref={ref}
          id={id}
          value={value}
          rows={3}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value;
            if (counterMax !== undefined) {
              // Spoken only near the limit, in steps (never on every key).
              const words = counterAnnouncement(next.length, counterMax);
              if (words || counterTone(next.length, counterMax) === "calm") setSpoken(words);
            }
            onChange(next);
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={cn(invalid && `${id}-error`, counterMax !== undefined && `${id}-count`) || undefined}
          maxLength={counterMax}
          className={cn(KIT_INPUT, "fk-grow fk-scroll resize-none py-2.5 leading-[1.45]", className)}
          {...rest}
        />
      </div>
      {counterMax !== undefined && (
        <>
          <p
            id={`${id}-count`}
            data-tone={tone}
            className={cn(
              "mt-1.5 text-right text-[13px] tabular-nums transition-colors duration-150",
              tone === "red" ? "text-[var(--fk-rd-ink)]" : tone === "amber" ? "text-[var(--fk-am-ink)]" : "text-[var(--fk-tx2)]",
            )}
            aria-hidden="true"
          >
            {value.length} / {counterMax}
          </p>
          <span className="sr-only" aria-live="polite" data-testid={`${id}-count-live`}>
            {spoken}
          </span>
        </>
      )}
    </>
  );
}

/* ─── Checkbox ───────────────────────────────────────────────────────────── */

export interface KitCheckboxProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  invalid?: boolean;
  className?: string;
  disabled?: boolean;
}

/**
 * Plays the orange ripple once when a box becomes ticked by a real change
 * (never on page load). Returns the `data-pop` value and a starter.
 */
export function useRipple(): { pop: "on" | undefined; start: () => void; end: () => void } {
  const [n, setN] = useState(0);
  return { pop: n > 0 ? "on" : undefined, start: () => setN((x) => x + 1), end: () => setN(0) };
}

/**
 * 20 px square with a 1.5 px edge in `--fk-ctl` (3:1 or more in light and
 * dark), orange when ticked, the tick grows in with one soft ripple. Rows are
 * 36 px; the whole row is the tap target; long labels wrap with the box on
 * the first line.
 */
export function KitCheckbox({ id, checked, onChange, children, invalid, className, disabled }: KitCheckboxProps): React.JSX.Element {
  const ripple = useRipple();
  return (
    <label
      htmlFor={id}
      className={cn("fk-cb flex min-h-9 cursor-pointer items-start gap-3 py-1.5 text-base leading-[1.4] text-[var(--fk-tx)]", disabled && "cursor-not-allowed opacity-60", className)}
    >
      <span className="fk-ripple relative mt-px grid size-5 shrink-0 place-items-center rounded-md" data-pop={ripple.pop} onAnimationEnd={ripple.end}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.checked) ripple.start();
            onChange(e.target.checked);
          }}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={cn(
            "peer size-5 cursor-pointer appearance-none rounded-md border-[1.5px] bg-[var(--fk-field)] transition-[background-color,border-color] duration-150 checked:border-[var(--fk-or)] checked:bg-[var(--fk-or)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed",
            invalid ? "border-[var(--fk-rd)]" : "border-[var(--fk-ctl)] hover:border-[var(--fk-or)]",
          )}
        />
        <HugeiconsIcon icon={Tick02Icon} className="fk-cb-tick pointer-events-none absolute size-3.5 text-white" strokeWidth={3} aria-hidden="true" />
      </span>
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/* ─── Tiles ──────────────────────────────────────────────────────────────── */

export interface KitTileOption {
  id: string;
  label: string;
}

export interface KitTilesProps {
  id: string;
  name: string;
  options: readonly KitTileOption[];
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
}

/** Two or three short choices in one row, each with a round tick. */
export function KitTiles({ id, name, options, value, onChange, invalid }: KitTilesProps): React.JSX.Element {
  const [popped, setPopped] = useState<string | null>(null);
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-describedby={invalid ? `${id}-error` : undefined}
      id={id}
      tabIndex={-1}
      className="grid gap-2.5 outline-none"
      style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 3)}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = value === o.id;
        return (
          <label
            key={o.id}
            className={cn(
              "relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border bg-[var(--fk-field)] px-3.5 py-2 text-[15px] leading-tight text-[var(--fk-tx)] shadow-[var(--fk-shadow-box)] transition-[border-color,background-color] duration-150 hover:border-[var(--fk-tx3)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--fk-or)]",
              on ? KIT_PICKED : invalid ? "border-[var(--fk-rd)]" : "border-[var(--fk-line)]",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.id}
              checked={on}
              onChange={() => {
                setPopped(o.id);
                onChange(o.id);
              }}
              className="sr-only"
            />
            <span
              className={cn(
                "fk-ripple relative grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-150",
                on ? "border-[var(--fk-or)] bg-[var(--fk-or)]" : "border-[var(--fk-ctl)]",
              )}
              data-pop={on && popped === o.id ? "on" : undefined}
              onAnimationEnd={() => setPopped(null)}
              aria-hidden="true"
            >
              <HugeiconsIcon
                icon={Tick02Icon}
                className={cn("size-3 text-white transition-[opacity,transform] duration-300 ease-[var(--fk-spring)] motion-reduce:transition-none", on ? "scale-100 opacity-100" : "scale-[0.4] opacity-0")}
                strokeWidth={3}
              />
            </span>
            <span className="min-w-0 truncate">{o.label}</span>
          </label>
        );
      })}
    </div>
  );
}
