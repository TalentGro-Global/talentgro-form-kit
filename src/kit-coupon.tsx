"use client";

/**
 * Form Kit coupon box and price summary.
 *
 * Coupon: a 44 px box with "Apply" inside it on the right. States: applying
 * (a spinner in place of Apply), applied (the code, "−₹500" and a Remove
 * link), invalid and expired (a short red line under the box). The code is
 * upper case as typed; letters and numbers only.
 *
 * The real check runs on the server (`onApply`); the box never trusts its own
 * idea of a discount. Price summary: Indian number format (`₹1,23,456`).
 *
 * @module components/form-kit/kit-coupon
 */

import { useRef, useState } from "react";
import { useFormKit } from "./kit-provider.js";
import { cn } from "./cn.js";
import { KitError, kitBox } from "./kit-field.js";
import { KIT_INPUT, KIT_RULE } from "./kit-styles.js";

/* ─── Money ──────────────────────────────────────────────────────────────── */

const INR = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** `₹1,23,456` (whole rupees, Indian grouping). Negative amounts get a real minus: `−₹500`. */
export function formatInr(amount: number): string {
  const n = Math.round(amount);
  return `${n < 0 ? "−" : ""}₹${INR.format(Math.abs(n))}`;
}

/* ─── Coupon ─────────────────────────────────────────────────────────────── */

export type KitCouponStatus = "idle" | "applying" | "applied" | "invalid" | "expired";

/** What the server says about a code. */
export type KitCouponResult = { ok: true; discount: number } | { ok: false; reason: "invalid" | "expired" };

export const KIT_COUPON_MESSAGES = {
  invalid: "This code is not valid.",
  expired: "This code has expired.",
} as const;

/** Letters and numbers only, upper case, up to 20. */
export function cleanCouponCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
}

export interface KitCouponBoxProps {
  id: string;
  code: string;
  status: KitCouponStatus;
  /** Rupees off, shown as "−₹500" once applied. */
  discount?: number;
  onCodeChange: (code: string) => void;
  onApply: () => void;
  onRemove: () => void;
  /** Overrides the default invalid / expired line. */
  message?: string | null;
}

/** The coupon box as a pure view (states come from the caller). */
export function KitCouponBox({ id, code, status, discount = 0, onCodeChange, onApply, onRemove, message }: KitCouponBoxProps): React.JSX.Element {
  const applied = status === "applied";
  const applying = status === "applying";
  const failed = status === "invalid" || status === "expired";
  const canApply = code.length > 0 && !applying;
  const error = failed ? (message ?? KIT_COUPON_MESSAGES[status]) : null;
  return (
    <div data-coupon-status={status}>
      <div className={kitBox(failed, cn("pr-1", applied && "bg-[var(--fk-bg)]"))}>
        <input
          id={id}
          value={code}
          onChange={(e) => onCodeChange(cleanCouponCode(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (canApply && !applied) onApply();
            }
          }}
          readOnly={applied || applying}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Enter coupon code"
          aria-invalid={failed || undefined}
          aria-describedby={failed ? `${id}-error` : applied ? `${id}-applied` : undefined}
          className={cn(KIT_INPUT, "tracking-[0.04em] uppercase placeholder:tracking-normal placeholder:normal-case")}
        />
        {applied ? (
          <span id={`${id}-applied`} className="flex shrink-0 items-center gap-1 pr-1">
            <span className="text-base font-medium text-[var(--fk-gr)] tabular-nums">{formatInr(-discount)}</span>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove coupon ${code}`}
              className="h-9 cursor-pointer rounded-lg px-2.5 text-sm text-[var(--fk-tx2)] underline underline-offset-2 transition-colors duration-150 hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
            >
              Remove
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (canApply) onApply();
            }}
            aria-disabled={!canApply || undefined}
            aria-busy={applying || undefined}
            aria-label={applying ? "Applying coupon" : undefined}
            className="grid h-9 min-w-[72px] shrink-0 cursor-pointer place-items-center rounded-lg px-3 text-[15px] font-medium text-[var(--fk-or-ink)] transition-[background-color,color] duration-150 hover:bg-[var(--fk-or-tint)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)] aria-disabled:cursor-default aria-disabled:text-[var(--fk-tx3)] aria-disabled:hover:bg-transparent aria-busy:cursor-progress"
          >
            {applying ? (
              <span className="size-[18px] animate-spin rounded-full border-2 border-[var(--fk-or-tint2)] border-t-[var(--fk-or)] motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              "Apply"
            )}
          </button>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {applied ? `Coupon ${code} applied. ${formatInr(discount)} off.` : applying ? "Applying coupon" : ""}
      </p>
      <KitError id={`${id}-error`} message={error} />
    </div>
  );
}

export interface KitCouponProps {
  id: string;
  /** Asks the server about a code. Never decide a discount in the browser. */
  onApply: (code: string) => Promise<KitCouponResult>;
  /** Rupees off once applied, 0 after Remove. */
  onDiscountChange?: (discount: number, code: string | null) => void;
  initialCode?: string;
}

/** Coupon box with its own state: type, Apply, see the result, Remove. */
export function KitCoupon({ id, onApply, onDiscountChange, initialCode = "" }: KitCouponProps): React.JSX.Element {
  const [code, setCode] = useState(cleanCouponCode(initialCode));
  const [status, setStatus] = useState<KitCouponStatus>("idle");
  const [discount, setDiscount] = useState(0);
  const ask = useRef(0);
  const { reportError } = useFormKit();

  async function apply(): Promise<void> {
    const n = ++ask.current;
    setStatus("applying");
    try {
      const r = await onApply(code);
      if (n !== ask.current) return; // a newer Apply or Remove came first
      if (r.ok) {
        setDiscount(r.discount);
        setStatus("applied");
        onDiscountChange?.(r.discount, code);
      } else {
        setStatus(r.reason);
      }
    } catch (err) {
      if (n !== ask.current) return;
      reportError(err, { tags: { component: "kit-coupon" } });
      setStatus("invalid");
    }
  }

  return (
    <KitCouponBox
      id={id}
      code={code}
      status={status}
      discount={discount}
      onCodeChange={(c) => {
        setCode(c);
        // The error line clears as soon as the code changes.
        if (status === "invalid" || status === "expired") setStatus("idle");
      }}
      onApply={() => void apply()}
      onRemove={() => {
        ask.current++;
        setStatus("idle");
        setDiscount(0);
        setCode("");
        onDiscountChange?.(0, null);
        requestAnimationFrame(() => document.getElementById(id)?.focus());
      }}
    />
  );
}

/* ─── Price summary ──────────────────────────────────────────────────────── */

export interface KitPriceLine {
  label: string;
  /** Rupees; a discount is negative. */
  amount: number;
  /** Small grey note after the label ("18%"). */
  note?: string;
}

export interface KitPriceSummaryProps {
  lines: readonly KitPriceLine[];
  total: number;
  totalLabel?: string;
  className?: string;
}

/** Fee, Discount, GST, then a line and the Total. The total is read out when it changes. */
export function KitPriceSummary({ lines, total, totalLabel = "Total", className }: KitPriceSummaryProps): React.JSX.Element {
  return (
    <div className={cn("rounded-xl bg-[var(--fk-bg)] px-4 py-3.5 text-[15px]", className)}>
      <dl className="space-y-2">
        {lines.map((l) => (
          <div key={l.label} className="flex items-baseline justify-between gap-3">
            <dt className="text-[var(--fk-lab)]">
              {l.label}
              {l.note && <span className="ml-1 text-[13px] text-[var(--fk-tx2)]">{l.note}</span>}
            </dt>
            <dd className={cn("tabular-nums", l.amount < 0 ? "text-[var(--fk-gr)]" : "text-[var(--fk-tx)]")}>{formatInr(l.amount)}</dd>
          </div>
        ))}
      </dl>
      <hr className={cn(KIT_RULE, "mx-0 my-3")} />
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-[var(--fk-tx)]">{totalLabel}</span>
        <span className="text-lg font-medium text-[var(--fk-tx)] tabular-nums" aria-live="polite">
          {formatInr(total)}
        </span>
      </div>
    </div>
  );
}
