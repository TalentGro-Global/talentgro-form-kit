"use client";

/**
 * Form Kit card, footer and thanks screen.
 *
 * Card: the first row holds only the heading (in a pop-up also a 40 px close
 * button, top right), then a thin line, then the boxes. No description, no
 * step counter. Same space on every side: 32 px laptop, 20 px phone.
 *
 * Footer: a thin line, a quiet Back on the left, the orange pill. The pill
 * stays faded with no hover until the step is filled; tapping it then jumps
 * to the first empty box and never turns the form red. The consent line
 * sits last, small and grey.
 *
 * Thanks: the card keeps its size; the thanks sits in its middle, a small
 * tick and one celebration: the kit confetti bursting from the tick
 * (`kit-confetti.ts`; reduced motion: only the tick).
 *
 * @module components/form-kit/kit-card
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormKit } from "./kit-provider.js";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, ArrowLeft01Icon, ArrowRight01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { fireKitConfetti, originFromElement } from "./kit-confetti.js";
import { KIT_BACK, KIT_BUTTON, KIT_CARD, KIT_CONSENT, KIT_HEADING, KIT_RULE } from "./kit-styles.js";


/* ─── Card ───────────────────────────────────────────────────────────────── */

export interface KitCardProps {
  title: React.ReactNode;
  titleId?: string;
  /** Heading element; a dialog passes its own title part. */
  titleAs?: React.ElementType;
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Pop-up close button (40 px). A form on the page has none. */
  close?: React.ReactNode;
  /** "page": white card with shadow. "popup": the dialog is the card already. */
  variant?: "page" | "popup";
  className?: string;
  /** Lets a form keep its size on the thanks screen. */
  bodyRef?: React.Ref<HTMLDivElement>;
  bodyStyle?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Phones: once the keyboard opens, the focused box must not hide under it
 * or under a sticky footer (round 17 M). Waits for the keyboard (visual
 * viewport) and scrolls the box to the middle only when it is covered.
 */
export function keepFocusedBoxInView(target: EventTarget | null): void {
  if (!(target instanceof HTMLElement) || typeof window === "undefined") return;
  if (!target.matches("input, textarea, button[role=combobox]")) return;
  window.setTimeout(() => {
    if (document.activeElement !== target) return;
    const viewport = window.visualViewport;
    const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    const box = target.getBoundingClientRect();
    // 96 px: room for a sticky footer button above the keyboard.
    if (box.bottom > visibleBottom - 96 || box.top < 0) target.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, 320);
}

export function KitCard({ title, titleId, titleAs: Title = "h2", headingRef, close, variant = "page", className, bodyRef, bodyStyle, children }: KitCardProps): React.JSX.Element {
  return (
    <div
      data-kit-card
      className={cn(variant === "page" ? KIT_CARD : "relative w-full font-body text-[var(--fk-tx)]", "p-[var(--fk-pad)]", className)}
      onFocus={(e) => keepFocusedBoxInView(e.target)}
    >
      <div className="flex min-h-7 items-center justify-between gap-3">
        <Title id={titleId} ref={headingRef} tabIndex={-1} className={KIT_HEADING}>
          {title}
        </Title>
        {close}
      </div>
      <hr className={cn(KIT_RULE, "mt-4 mb-6")} />
      <div ref={bodyRef} style={bodyStyle}>
        {children}
      </div>
    </div>
  );
}

/** The 40 px close button for a pop-up header. Pass a Base UI Close as `render`-less child wrapper. */
export const KIT_CLOSE_CLASS =
  "-my-1.5 -mr-1.5 grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-[var(--fk-rule)] bg-[var(--fk-panel)] text-[var(--fk-tx2)] transition-colors duration-150 hover:bg-[var(--fk-hover)] hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]";

export function KitCloseIcon(): React.JSX.Element {
  return <HugeiconsIcon icon={Cancel01Icon} className="size-5" strokeWidth={1.8} aria-hidden="true" />;
}

/* ─── Footer ─────────────────────────────────────────────────────────────── */

export interface KitFooterProps {
  label: React.ReactNode;
  /** Every required box in the step is filled. */
  ready: boolean;
  sending?: boolean;
  /** Called on a tap while not ready (jump to the first empty box). */
  onNotReady?: () => void;
  onBack?: () => void;
  /** "submit" (default) or "button" with onClick. */
  type?: "submit" | "button";
  onClick?: () => void;
  /** Error after sending (network, server). */
  sendError?: string | null;
  /**
   * The one small grey line under the button, last in the card (13 px): the
   * consent line on lead forms, the refund policy line on paid forms.
   */
  note?: React.ReactNode;
  /** Button words while `sending` (default "Sending"; offline: "Waiting for internet"). */
  sendingLabel?: string;
  /** Shown under the button while sending (a slow send: "Still sending..."). */
  status?: React.ReactNode;
  className?: string;
}

export function KitFooter({ label, ready, sending, onNotReady, onBack, type = "submit", onClick, sendError, note, status, sendingLabel = "Sending", className }: KitFooterProps): React.JSX.Element {
  return (
    <div className={className}>
      {sendError && (
        <p role="alert" className="fk-shake mb-4 flex items-start gap-2 rounded-xl bg-[var(--fk-rd-tint)] px-3.5 py-3 text-[15px] leading-snug text-[var(--fk-rd-ink)]">
          <HugeiconsIcon icon={AlertCircleIcon} className="mt-0.5 size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{sendError}</span>
        </p>
      )}
      <hr className={cn(KIT_RULE, "mt-2 mb-4")} />
      <div className="flex items-center gap-2.5">
        {onBack && (
          <button type="button" onClick={onBack} className={KIT_BACK}>
            <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" strokeWidth={2} aria-hidden="true" />
            Back
          </button>
        )}
        <button
          type={type}
          aria-disabled={!ready || undefined}
          aria-busy={sending || undefined}
          onClick={(e) => {
            if (sending) {
              e.preventDefault();
              return;
            }
            if (!ready) {
              e.preventDefault();
              onNotReady?.();
              return;
            }
            onClick?.();
          }}
          className={cn(KIT_BUTTON, "flex-1")}
        >
          {sending ? (
            <>
              <span className="size-[18px] animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" aria-hidden="true" />
              {sendingLabel}
            </>
          ) : (
            <>
              {label}
              {label === "Continue" && <KitArrow />}
            </>
          )}
        </button>
      </div>
      {status && (
        <p className="mt-2.5 text-center text-sm text-[var(--fk-tx2)]" aria-live="polite">
          {status}
        </p>
      )}
      {note && <p className={cn(KIT_CONSENT, "mt-3.5")}>{note}</p>}
    </div>
  );
}

/** The small right arrow after "Continue" (kit). */
export function KitArrow(): React.JSX.Element {
  return <HugeiconsIcon icon={ArrowRight01Icon} className="-mr-1 size-[18px]" strokeWidth={2} aria-hidden="true" />;
}

/** The paid-form line under the button: "By submitting, you agree to our Refund Policy." (opens in a new tab). */
export function KitPolicyText({ href = "/refund-policy", name = "Refund Policy" }: { href?: string; name?: string }): React.JSX.Element {
  const { linkComponent: Link } = useFormKit();
  return (
    <>
      By submitting, you agree to our{" "}
      <Link href={href} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[var(--fk-tx2)]">
        {name}
      </Link>
      .
    </>
  );
}

/** The default consent line: a few words and the privacy link. */
export function KitConsentText(): React.JSX.Element {
  const { linkComponent: Link } = useFormKit();
  return (
    <>
      By sending, you agree we may contact you.{" "}
      <Link href="/privacy-policy" className="underline underline-offset-2 hover:text-[var(--fk-tx2)]">
        Privacy Policy
      </Link>
    </>
  );
}

/* ─── Jump to the first empty box ────────────────────────────────────────── */

/** Focuses the first id whose box is empty, and scrolls it into view. */
export function focusFirstEmpty(fields: ReadonlyArray<readonly [id: string, filled: boolean]>): void {
  const first = fields.find(([, filled]) => !filled);
  if (!first) return;
  const el = document.getElementById(first[0]);
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/* ─── Keep the card size ─────────────────────────────────────────────────── */

/** Measure the body before the thanks screen, so the card keeps its size. */
export function useKeepHeight(): { ref: React.RefObject<HTMLDivElement | null>; minHeight: number | undefined; freeze: () => void } {
  const ref = useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = useState<number | undefined>(undefined);
  const freeze = useCallback(() => setMinHeight(ref.current?.offsetHeight), []);
  return { ref, minHeight, freeze };
}

/**
 * Fires the kit confetti from the tick, over the whole screen (owner pick:
 * the "Realistic" burst). Off with reduced motion. `replay` fires it again
 * (preview page).
 */
function useKitConfetti(from: React.RefObject<HTMLElement | null>, replay: number): void {
  const { reportError } = useFormKit();
  useEffect(() => {
    // A short wait so the tick pops first.
    const t = window.setTimeout(() => {
      fireKitConfetti({ origin: originFromElement(from.current) }).catch((err: unknown) => {
        // Confetti is decoration: a failure only loses the burst.
        reportError(err, { tags: { component: "kit-thanks-confetti" } });
      });
    }, 320);
    return () => window.clearTimeout(t);
  }, [from, replay, reportError]);
}

/* ─── Thanks ─────────────────────────────────────────────────────────────── */

export interface KitThanksProps {
  /** "Thanks, Asha" (owner: "Thanks", never "Thank you"). */
  title: string;
  text: React.ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
  children?: React.ReactNode;
  className?: string;
  /** Change this number to play the celebration again (preview page). */
  replay?: number;
}

/**
 * The thanks screen: sits in the vertical middle of the kept card height,
 * a small tick, the title, the text, then the celebration.
 */
export function KitThanks({ title, text, headingRef, children, className, replay = 0 }: KitThanksProps): React.JSX.Element {
  const tickRef = useRef<HTMLSpanElement>(null);
  useKitConfetti(tickRef, replay);
  return (
    <div
      className={cn("relative z-[1] flex h-full min-h-[inherit] flex-col items-center justify-center gap-2 py-4 text-center", className)}
      role="status"
      aria-live="polite"
    >
      <span ref={tickRef} key={replay} className="fk-tick relative mb-2 grid size-14 place-items-center rounded-full bg-[var(--fk-gr-tint)] text-[var(--fk-gr)]" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" className="relative size-7">
          <path d="M5 12.5l4.2 4.2L19 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <h3 ref={headingRef} tabIndex={-1} className={KIT_HEADING}>
        {title}
      </h3>
      <p className="max-w-xs text-base text-[var(--fk-tx2)]">{text}</p>
      {children}
    </div>
  );
}

/** "Thanks, Asha" or "Thanks" without a name. */
export function thanksTitle(firstName?: string | null): string {
  return firstName ? `Thanks, ${firstName}` : "Thanks";
}
