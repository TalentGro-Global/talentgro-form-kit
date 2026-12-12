"use client";

/**
 * Form Kit number-like boxes (round 18): slider (one value or a range with
 * two handles), amount in rupees (₹ prefix, Indian grouping as you type) and
 * a link box (LinkedIn or portfolio; never fetches the URL).
 *
 * @module components/form-kit/kit-number
 */

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Link01Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { KitError, kitBox } from "./kit-field.js";
import { KIT_INPUT } from "./kit-styles.js";

/* ─── Slider ─────────────────────────────────────────────────────────────── */

interface SliderCommon {
  id: string;
  min: number;
  max: number;
  step?: number;
  /** What the number is ("hours"), read out and shown. */
  unit?: string;
  disabled?: boolean;
  invalid?: boolean;
}

export type KitSliderProps =
  | (SliderCommon & { range?: false; value: number; onChange: (value: number) => void })
  | (SliderCommon & { range: true; value: readonly [number, number]; onChange: (value: [number, number]) => void });

/** Rounds to the step and keeps inside min and max. */
export function snapToStep(n: number, min: number, max: number, step = 1): number {
  if (!Number.isFinite(n)) return min;
  const snapped = Math.round((n - min) / step) * step + min;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(6))));
}

/** A small number box beside the slider for people who cannot drag. Commits on blur or Enter. */
function NumberBox({ id, value, min, max, step, label, disabled, onCommit }: { id: string; value: number; min: number; max: number; step: number; label: string; disabled?: boolean; onCommit: (n: number) => void }): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (): void => {
    if (draft !== null && draft !== "") onCommit(snapToStep(Number(draft), min, max, step));
    setDraft(null);
  };
  return (
    <div className={kitBox(false, cn("w-[84px] shrink-0", disabled && "opacity-60"))}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        aria-label={label}
        disabled={disabled}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, "").slice(0, 7))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
        }}
        className={cn(KIT_INPUT, "px-2 text-center tabular-nums")}
      />
    </div>
  );
}

/**
 * Native range inputs (keyboard, screen readers and touch for free) in kit
 * colours, min and max under the track, and the value in a number box that
 * can also be typed. Range: two handles on one track; the low one never
 * passes the high one.
 */
export function KitSlider(props: KitSliderProps): React.JSX.Element {
  const { id, min, max, step = 1, unit = "", disabled, invalid } = props;
  const lo = props.range ? props.value[0] : min;
  const hi = props.range ? props.value[1] : props.value;
  const pct = (n: number): number => ((n - min) / (max - min || 1)) * 100;
  const word = (n: number): string => `${n}${unit ? ` ${unit}` : ""}`;
  const thumbAt = (p: number): string => `calc(${p}% + ${((0.5 - p / 100) * 24).toFixed(2)}px)`;
  const setLo = (n: number): void => {
    if (props.range) props.onChange([Math.min(snapToStep(n, min, max, step), hi), hi]);
  };
  const setHi = (n: number): void => {
    if (props.range) props.onChange([lo, Math.max(snapToStep(n, min, max, step), lo)]);
    else props.onChange(snapToStep(n, min, max, step));
  };
  const track = (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[var(--fk-rule)]" aria-hidden="true">
      <div
        className={cn("absolute inset-y-0 rounded-full", invalid ? "bg-[var(--fk-rd)]" : "bg-[var(--fk-or)]")}
        // The thumb (24 px) travels inside the track, so its centre sits at pct% + (0.5 - pct) * 24 px.
        style={{ left: props.range ? thumbAt(pct(lo)) : 0, right: `calc(100% - ${thumbAt(pct(hi))})` }}
      />
    </div>
  );
  return (
    <div className={cn(disabled && "opacity-60")} aria-describedby={invalid ? `${id}-error` : undefined}>
      <div className="flex items-center gap-3">
        {props.range && <NumberBox id={`${id}-lo-box`} value={lo} min={min} max={max} step={step} label={`Lowest, ${unit || "value"}`} disabled={disabled} onCommit={setLo} />}
        <div className="relative h-11 min-w-0 flex-1">
          {track}
          {props.range ? (
            <>
              <input
                id={id}
                type="range"
                min={min}
                max={max}
                step={step}
                value={lo}
                disabled={disabled}
                aria-label="Lowest"
                aria-valuetext={word(lo)}
                aria-describedby={invalid ? `${id}-error` : undefined}
                onChange={(e) => setLo(Number(e.target.value))}
                className="fk-range fk-range-dual"
                style={{ zIndex: lo > max - (max - min) / 10 ? 2 : 1 }}
              />
              <input
                id={`${id}-hi`}
                type="range"
                min={min}
                max={max}
                step={step}
                value={hi}
                disabled={disabled}
                aria-label="Highest"
                aria-valuetext={word(hi)}
                onChange={(e) => setHi(Number(e.target.value))}
                className="fk-range fk-range-dual"
              />
            </>
          ) : (
            <input
              id={id}
              type="range"
              min={min}
              max={max}
              step={step}
              value={hi}
              disabled={disabled}
              aria-valuetext={word(hi)}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid ? `${id}-error` : undefined}
              onChange={(e) => setHi(Number(e.target.value))}
              className="fk-range relative"
            />
          )}
        </div>
        <NumberBox id={`${id}-box`} value={hi} min={min} max={max} step={step} label={props.range ? `Highest, ${unit || "value"}` : `Type a number, ${unit || "value"}`} disabled={disabled} onCommit={setHi} />
      </div>
      <div className={cn("mt-0.5 flex justify-between text-[13px] text-[var(--fk-tx2)] tabular-nums", props.range ? "px-[96px]" : "pr-[96px]")} aria-hidden="true">
        <span>{word(min)}</span>
        <span>{word(max)}</span>
      </div>
    </div>
  );
}

/* ─── Amount (rupees) ────────────────────────────────────────────────────── */

const GROUP = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** 123456 -> "1,23,456" (Indian grouping). */
export function groupIndian(n: number): string {
  return GROUP.format(n);
}

/**
 * Whole rupees from what was typed or pasted: "Rs. 12,000/-" -> 12000,
 * "₹ 1,23,456.00" -> 123456, "INR 5000" -> 5000. Paise are dropped. Returns
 * null when there is no number.
 */
export function parseRupees(raw: string): number | null {
  const cleaned = raw
    .replace(/\/-\s*$/, "")
    .replace(/(rs\.?|inr|₹|rupees?)/gi, "")
    .replace(/[,\s]/g, "");
  const m = cleaned.match(/^\d+(?:\.\d*)?/);
  if (!m) return null;
  const whole = Math.floor(Number(m[0]));
  return Number.isSafeInteger(whole) ? whole : null;
}

/** The message for an amount outside min and max, or null. */
export function amountProblem(n: number | null, min?: number, max?: number): string | null {
  if (n === null) return null;
  if (min !== undefined && n < min) return `Enter at least ₹${groupIndian(min)}.`;
  if (max !== undefined && n > max) return `Enter up to ₹${groupIndian(max)}.`;
  return null;
}

export interface KitAmountProps {
  id: string;
  /** Whole rupees, or null when empty. This number is what is sent. */
  value: number | null;
  onChange: (rupees: number | null) => void;
  min?: number;
  max?: number;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  /** Error from the form (required and so on); min/max messages come from the box. */
  error?: string | null;
}

/** ₹ fixed at the start, "1,23,456" as you type, numeric keyboard; min and max with a clear line. */
export function KitAmount({ id, value, onChange, min, max, invalid, disabled, placeholder = "Enter amount", error }: KitAmountProps): React.JSX.Element {
  const [touched, setTouched] = useState(false);
  const problem = touched ? amountProblem(value, min, max) : null;
  const bad = invalid || !!problem;
  return (
    <>
      <div className={kitBox(bad, cn(disabled && "opacity-60"))}>
        <span className="pl-3.5 text-base text-[var(--fk-tx2)]" aria-hidden="true">
          ₹
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={value === null ? "" : groupIndian(value)}
          onChange={(e) => {
            const raw = e.target.value;
            // Keep the caret steady: count digits before it, put it back after regrouping.
            const caret = e.target.selectionStart ?? raw.length;
            const digitsBefore = raw.slice(0, caret).replace(/\D/g, "").length;
            const n = parseRupees(raw);
            const capped = n === null ? null : Math.min(n, 99_99_99_999);
            onChange(capped);
            const el = e.target;
            requestAnimationFrame(() => {
              if (document.activeElement !== el) return;
              let seen = 0;
              let pos = 0;
              while (pos < el.value.length && seen < digitsBefore) {
                if (/\d/.test(el.value[pos]!)) seen++;
                pos++;
              }
              el.setSelectionRange(pos, pos);
            });
          }}
          onBlur={() => setTouched(true)}
          aria-invalid={bad || undefined}
          aria-describedby={cn(bad && `${id}-error`, `${id}-words`) || undefined}
          className={cn(KIT_INPUT, "pl-1.5 tabular-nums")}
        />
      </div>
      <p id={`${id}-words`} className="sr-only">
        {value === null ? "" : `${value} rupees`}
      </p>
      <KitError id={`${id}-error`} message={problem ?? error ?? null} />
    </>
  );
}

/* ─── Link box ───────────────────────────────────────────────────────────── */

/** Adds https:// when the scheme is missing; trims spaces. */
export function normalizeLink(raw: string): string {
  const t = raw.trim().replace(/\s+/g, "");
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t.replace(/^http:\/\//i, "https://").replace(/^HTTPS:\/\//, "https://");
  return `https://${t.replace(/^\/+/, "")}`;
}

/**
 * Checks a link is a real web address (http/https, a host with a dot and a
 * real ending, no spaces) and, when `domains` is set, that its host is one of
 * them or a subdomain. Never fetches it. Returns the message or null.
 */
export function checkLink(raw: string, domains?: readonly string[], domainMessage?: string): string | null {
  const v = normalizeLink(raw);
  if (!v) return null;
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    return "Enter a full web address.";
  }
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/.test(host) || host.split(".").some((p) => !p || p.startsWith("-") || p.endsWith("-"))) {
    return "Enter a full web address.";
  }
  if (domains?.length && !domains.some((d) => host === d || host.endsWith(`.${d}`))) {
    return domainMessage ?? `Enter a ${domains[0]} link.`;
  }
  return null;
}

export interface KitLinkProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Allowed hosts ("linkedin.com"); subdomains count. */
  domains?: readonly string[];
  /** Message when the host is not allowed ("Kindly enter a LinkedIn profile link."). */
  domainMessage?: string;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  error?: string | null;
}

/** A URL box: adds https:// on leaving the box, checks it, shows a short red line. Never opens or fetches the link. */
export function KitLink({ id, value, onChange, domains, domainMessage, invalid, disabled, placeholder = "Paste your profile link", error }: KitLinkProps): React.JSX.Element {
  const [left, setLeft] = useState(false);
  const problem = left ? checkLink(value, domains, domainMessage) : null;
  const bad = invalid || !!problem;
  return (
    <>
      <div className={kitBox(bad, cn(disabled && "opacity-60"))}>
        <HugeiconsIcon icon={Link01Icon} className="ml-3.5 size-[18px] shrink-0 text-[var(--fk-tx3)]" strokeWidth={1.8} aria-hidden="true" />
        <input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            setLeft(false);
            onChange(e.target.value.replace(/\s/g, ""));
          }}
          onBlur={() => {
            setLeft(true);
            const n = normalizeLink(value);
            if (n !== value) onChange(n);
          }}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? `${id}-error` : undefined}
          className={cn(KIT_INPUT, "pl-2.5")}
        />
      </div>
      <KitError id={`${id}-error`} message={problem ?? error ?? null} />
    </>
  );
}
