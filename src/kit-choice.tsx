"use client";

/**
 * Form Kit choices beyond tiles (round 18): a switch for an on/off setting,
 * a segmented bar for 2 to 4 short options, and choice cards for picking a
 * plan (title, one line, an optional price and "Popular" chip).
 *
 * All controlled (`value` + `onChange`), each takes `id`, `invalid`,
 * `disabled`, and points at its error line (`${id}-error`) with
 * `aria-describedby`, like the rest of the kit.
 *
 * @module components/form-kit/kit-choice
 */

import { useRef } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";

/* ─── Switch ─────────────────────────────────────────────────────────────── */

export interface KitSwitchProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * The approved "Switch, no ripple": a 44 x 26 pill, a filled grey track off
 * (no dark outline), orange on, a white knob with a soft shadow that slides
 * with a spring. `role="switch"` on a native checkbox, so Space
 * toggles it and screen readers say "on" or "off". The whole row is the tap target.
 */
export function KitSwitch({ id, checked, onChange, children, invalid, disabled, className }: KitSwitchProps): React.JSX.Element {
  return (
    <label
      htmlFor={id}
      className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-4 text-base leading-[1.4] text-[var(--fk-tx)]", disabled && "cursor-not-allowed opacity-60", className)}
    >
      <span className="min-w-0">{children}</span>
      <span className="relative inline-flex h-[26px] w-11 shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={cn(
            // Off: a filled grey track, no outline (owner, round 19). On: orange. Disabled: lighter.
            "peer absolute inset-0 m-0 size-full cursor-pointer appearance-none rounded-full bg-[var(--fk-switch-off)] transition-[background-color,box-shadow] duration-200 checked:bg-[var(--fk-or)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed disabled:bg-[var(--fk-switch-dis)] disabled:checked:bg-[var(--fk-or-off)]",
            invalid && "shadow-[0_0_0_1.5px_var(--fk-rd)]",
          )}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-[0_1px_2px_rgba(16,24,40,0.12),0_1px_3px_rgba(16,24,40,0.1)] transition-transform duration-250 ease-[var(--fk-spring)] peer-checked:translate-x-[18px] motion-reduce:transition-none"
        />
      </span>
    </label>
  );
}

/* ─── Roving radio keys (shared) ─────────────────────────────────────────── */

/** Arrow keys move and pick (WAI-ARIA radio group); Home and End jump. Returns the next index or null. */
export function nextRadioIndex(key: string, index: number, count: number, isDisabled: (i: number) => boolean = () => false): number | null {
  const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0;
  if (key === "Home" || key === "End") {
    const order = Array.from({ length: count }, (_, i) => (key === "Home" ? i : count - 1 - i));
    return order.find((i) => !isDisabled(i)) ?? null;
  }
  if (!step) return null;
  for (let n = 1; n <= count; n++) {
    const i = (index + step * n + count * n) % count;
    if (!isDisabled(i)) return i;
  }
  return null;
}

function useRadioKeys<T extends { id: string; disabled?: boolean }>(options: readonly T[], value: string, onChange: (id: string) => void, disabled?: boolean) {
  const refs = useRef<Array<HTMLElement | null>>([]);
  const current = Math.max(0, options.findIndex((o) => o.id === value));
  const firstEnabled = options.findIndex((o) => !o.disabled);
  // Only one stop in the Tab order: the picked option, or the first one.
  const tabStop = value && options[current] && !options[current].disabled ? current : firstEnabled;
  function onKeyDown(e: React.KeyboardEvent, i: number): void {
    if (disabled) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!options[i]?.disabled) onChange(options[i]!.id);
      return;
    }
    const n = nextRadioIndex(e.key, i, options.length, (j) => !!options[j]?.disabled);
    if (n === null) return;
    e.preventDefault();
    onChange(options[n]!.id);
    refs.current[n]?.focus();
  }
  return { refs, tabStop, onKeyDown };
}

/* ─── Segmented choice ───────────────────────────────────────────────────── */

export interface KitSegmentOption {
  id: string;
  label: string;
  disabled?: boolean;
}

export interface KitSegmentedProps {
  id: string;
  options: readonly KitSegmentOption[];
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** Accessible name when there is no `KitField group` label. */
  ariaLabel?: string;
}

/**
 * 2 to 4 short options in one 44 px bar ("Online / Offline / Hybrid"). A radio
 * group: arrows move and pick. The pick is the kit's "chosen" look (orange
 * edge, orange tint) on one thumb that slides to the new option (transform
 * only, 200 ms, none with reduced motion).
 */
export function KitSegmented({ id, options, value, onChange, invalid, disabled, ariaLabel }: KitSegmentedProps): React.JSX.Element {
  const { refs, tabStop, onKeyDown } = useRadioKeys(options, value, onChange, disabled);
  const picked = options.findIndex((o) => o.id === value);
  const n = Math.max(1, options.length);
  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={ariaLabel ? undefined : `${id}-label`}
      aria-label={ariaLabel}
      aria-describedby={invalid ? `${id}-error` : undefined}
      aria-invalid={invalid || undefined}
      aria-disabled={disabled || undefined}
      className={cn(
        "relative grid h-11 gap-1 rounded-[10px] border bg-[var(--fk-bg)] p-1",
        invalid ? "border-[var(--fk-rd)]" : "border-[var(--fk-rule)]",
        disabled && "opacity-60",
      )}
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        data-seg-thumb
        className={cn(
          "pointer-events-none absolute top-1 bottom-1 left-1 rounded-[6px] border-[1.5px] border-[var(--fk-or)] bg-[var(--fk-or-tint)] transition-[transform,opacity] duration-200 ease-[var(--fk-ease)] motion-reduce:transition-none",
          picked < 0 && "opacity-0",
        )}
        style={{
          width: `calc((100% - 8px - ${(n - 1) * 4}px) / ${n})`,
          // translateX in % is the thumb's own width; +4px per step is the gap.
          transform: `translateX(calc(${Math.max(0, picked)} * (100% + 4px)))`,
        }}
      />
      {options.map((o, i) => {
        const on = value === o.id;
        const off = disabled || o.disabled;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={off}
            tabIndex={i === tabStop ? 0 : -1}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "relative h-full min-w-0 cursor-pointer rounded-[6px] px-2 text-[15px] leading-tight transition-colors duration-200 ease-[var(--fk-ease)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--fk-or)] disabled:cursor-not-allowed disabled:opacity-50",
              on ? "font-medium text-[var(--fk-or-ink)]" : "text-[var(--fk-tx2)] enabled:hover:text-[var(--fk-tx)]",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ─── Choice cards ───────────────────────────────────────────────────────── */

export interface KitChoiceCard {
  id: string;
  title: string;
  /** One line under the title. */
  text?: string;
  /** Right side, already formatted ("₹4,999"). */
  price?: string;
  /** Small chip after the title ("Popular"). */
  chip?: string;
  disabled?: boolean;
}

export interface KitChoiceCardsProps {
  id: string;
  options: readonly KitChoiceCard[];
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** Side by side on a laptop (2 or 3); always stacked on a phone. */
  columns?: 1 | 2 | 3;
}

/** Radio cards: round tick, title, one line, price on the right, "Popular" chip. Stack on phones. */
export function KitChoiceCards({ id, options, value, onChange, invalid, disabled, columns = 1 }: KitChoiceCardsProps): React.JSX.Element {
  const { refs, tabStop, onKeyDown } = useRadioKeys(options, value, onChange, disabled);
  return (
    <div
      id={id}
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-describedby={invalid ? `${id}-error` : undefined}
      aria-invalid={invalid || undefined}
      aria-disabled={disabled || undefined}
      className={cn("grid gap-2.5", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3")}
    >
      {options.map((o, i) => {
        const on = value === o.id;
        const off = disabled || o.disabled;
        return (
          <div
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="radio"
            aria-checked={on}
            aria-disabled={off || undefined}
            aria-labelledby={`${id}-${o.id}-t`}
            aria-describedby={o.text || o.price ? `${id}-${o.id}-d` : undefined}
            tabIndex={i === tabStop && !off ? 0 : -1}
            onClick={() => !off && onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              "relative flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border bg-[var(--fk-field)] px-3.5 py-3 shadow-[var(--fk-shadow-box)] transition-[border-color,background-color] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)]",
              on ? "border-[var(--fk-or)] bg-[var(--fk-or-tint)]" : invalid ? "border-[var(--fk-rd)]" : "border-[var(--fk-line)] hover:border-[var(--fk-tx3)]",
              off && "cursor-not-allowed opacity-55 hover:border-[var(--fk-line)]",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-150",
                on ? "border-[var(--fk-or)] bg-[var(--fk-or)]" : "border-[var(--fk-ctl)]",
              )}
              aria-hidden="true"
            >
              <HugeiconsIcon
                icon={Tick02Icon}
                className={cn("size-3 text-white transition-[opacity,transform] duration-300 ease-[var(--fk-spring)] motion-reduce:transition-none", on ? "scale-100 opacity-100" : "scale-[0.4] opacity-0")}
                strokeWidth={3}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span id={`${id}-${o.id}-t`} className="text-base leading-snug font-medium text-[var(--fk-tx)]">
                  {o.title}
                </span>
                {o.chip && (
                  <span className="rounded-full bg-[var(--fk-or-tint2)] px-2 py-0.5 text-[13px] leading-tight font-medium text-[var(--fk-or-ink)]">{o.chip}</span>
                )}
              </span>
              <span id={`${id}-${o.id}-d`} className="mt-0.5 block text-sm leading-snug text-[var(--fk-tx2)]">
                {o.text}
                {o.price && <span className="sr-only">, {o.price}</span>}
              </span>
            </span>
            {o.price && (
              <span className="shrink-0 text-base font-medium text-[var(--fk-tx)] tabular-nums" aria-hidden="true">
                {o.price}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
