"use client";

/**
 * Form Kit form-level states (round 18, "uncertain events, error handling"):
 *
 * - `createSendGuard`: one request at a time. A double tap gets the same
 *   promise (never a second request); when offline it waits for the
 *   `online` event and sends once.
 * - `useKitSend`: the states around a send: offline ("Your answers are
 *   safe"), "Still sending..." after 8 s, a clear failure after 30 s, server
 *   errors and 429 with plain words. The answers always stay; Try again works.
 * - `KitErrorSummary`: on submit, a box at the top listing each problem as a
 *   link that moves focus to its box; focus moves to the box first.
 * - Drafts: answers kept in `localStorage` per form (never passwords, OTPs or
 *   files), cleared after a good send and after 7 days; "Continue where you
 *   left off?" on return.
 *
 * No network here: the form passes its own `send`.
 *
 * @module components/form-kit/kit-send
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormKit } from "./kit-provider.js";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, WifiDisconnected02Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { KIT_SECONDARY_BUTTON } from "./kit-styles.js";

/* ─── Send guard (pure, tested) ──────────────────────────────────────────── */

export interface KitNetwork {
  isOnline: () => boolean;
  /** Calls back once the browser is online again; returns an unsubscribe. */
  onOnline: (cb: () => void) => () => void;
}

export const browserNetwork: KitNetwork = {
  isOnline: () => typeof navigator === "undefined" || navigator.onLine !== false,
  onOnline: (cb) => {
    window.addEventListener("online", cb);
    return () => window.removeEventListener("online", cb);
  },
};

export interface KitSendGuard<P, R> {
  /** Sends, or returns the request already on its way (a double tap). */
  submit: (payload: P, signal?: AbortSignal) => Promise<R>;
  busy: () => boolean;
}

function waitForOnline(net: KitNetwork, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (net.isOnline()) return resolve();
    const off = net.onOnline(() => {
      off();
      signal?.removeEventListener("abort", onAbort);
      resolve();
    });
    function onAbort(): void {
      off();
      reject(new DOMException("Aborted", "AbortError"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function createSendGuard<P, R>(send: (payload: P, signal?: AbortSignal) => Promise<R>, net: KitNetwork = browserNetwork): KitSendGuard<P, R> {
  let current: Promise<R> | null = null;
  return {
    submit(payload, signal) {
      if (current) return current;
      current = (async () => {
        await waitForOnline(net, signal);
        return send(payload, signal);
      })().finally(() => {
        current = null;
      });
      return current;
    },
    busy: () => current !== null,
  };
}

/* ─── Messages ───────────────────────────────────────────────────────────── */

export type KitSendProblem = "offline" | "timeout" | "rate-limited" | "server" | "rejected" | "network";

export const KIT_SEND_MESSAGES: Record<KitSendProblem, string> = {
  offline: "You're offline. Your answers are safe. We'll send when you're back.",
  timeout: "This is taking too long. Your answers are safe. Try again.",
  "rate-limited": "Too many tries in a short time. Wait a minute, then try again.",
  server: "Something went wrong on our side. Your answers are safe. Try again.",
  rejected: "We could not accept this. Check your answers, then try again.",
  network: "We could not reach our server. Check your internet, then try again.",
};

/** An HTTP answer that was not OK. */
export class KitSendError extends Error {
  constructor(
    public readonly status: number,
    message = `Send failed with ${status}`,
  ) {
    super(message);
    this.name = "KitSendError";
  }
}

/** Which problem an error is. */
export function classifySendError(err: unknown, timedOut = false): KitSendProblem {
  if (timedOut) return "timeout";
  if (err instanceof KitSendError) {
    if (err.status === 429) return "rate-limited";
    if (err.status >= 500) return "server";
    return "rejected";
  }
  return "network";
}

/* ─── useKitSend ─────────────────────────────────────────────────────────── */

export type KitSendPhase = "idle" | "sending" | "slow" | "offline" | "failed" | "sent";

export interface KitSendOptions {
  /** "Still sending..." after this (default 8 s). */
  slowAfterMs?: number;
  /** Give up after this (default 30 s). */
  failAfterMs?: number;
  network?: KitNetwork;
}

export interface KitSendState<P, R> {
  phase: KitSendPhase;
  /** The message to show (offline, failure); null otherwise. */
  message: string | null;
  problem: KitSendProblem | null;
  /** Sends once; a second tap while sending does nothing new. Resolves with the result, or null on failure. */
  submit: (payload: P) => Promise<R | null>;
  /** Sends the last payload again (Try again). */
  retry: () => Promise<R | null>;
  /** True while a request is on its way or waiting for the network. */
  busy: boolean;
}

/**
 * The states around one send. `send` gets an AbortSignal and should throw
 * `KitSendError(status)` for a non-OK answer.
 */
export function useKitSend<P, R>(send: (payload: P, signal: AbortSignal) => Promise<R>, { slowAfterMs = 8000, failAfterMs = 30000, network = browserNetwork }: KitSendOptions = {}): KitSendState<P, R> {
  const { reportError } = useFormKit();
  const [phase, setPhase] = useState<KitSendPhase>("idle");
  const [problem, setProblem] = useState<KitSendProblem | null>(null);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);
  const [guard] = useState(() => createSendGuard<P, R>((p, signal) => sendRef.current(p, signal as AbortSignal), network));
  const last = useRef<P | null>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = (): void => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  // Offline -> back online: the guard sends by itself; show "Sending".
  useEffect(() => {
    if (phase !== "offline") return;
    return network.onOnline(() => setPhase("sending"));
  }, [phase, network]);

  const submit = useCallback(
    async (payload: P): Promise<R | null> => {
      if (guard.busy()) return null;
      last.current = payload;
      setProblem(null);
      const controller = new AbortController();
      let timedOut = false;
      const offline = !network.isOnline();
      setPhase(offline ? "offline" : "sending");
      if (offline) setProblem("offline");
      const startTimers = (): void => {
        clearTimers();
        timers.current.push(window.setTimeout(() => setPhase((p) => (p === "sending" ? "slow" : p)), slowAfterMs));
        timers.current.push(
          window.setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, failAfterMs),
        );
      };
      // The clock starts when the request really goes out.
      let unsub: (() => void) | null = null;
      if (offline) {
        unsub = network.onOnline(() => {
          unsub?.();
          setProblem(null);
          startTimers();
        });
      } else {
        startTimers();
      }
      try {
        const r = await guard.submit(payload, controller.signal);
        clearTimers();
        setPhase("sent");
        return r;
      } catch (err) {
        clearTimers();
        unsub?.();
        const kind = classifySendError(err, timedOut);
        if (kind === "server" || kind === "network") reportError(err, { tags: { component: "kit-send" } });
        setProblem(kind);
        setPhase("failed");
        return null;
      }
    },
    [guard, network, slowAfterMs, failAfterMs, reportError],
  );

  const retry = useCallback(() => (last.current === null ? Promise.resolve(null) : submit(last.current)), [submit]);

  return {
    phase,
    problem,
    message: problem ? KIT_SEND_MESSAGES[problem] : null,
    submit,
    retry,
    busy: phase === "sending" || phase === "slow" || phase === "offline",
  };
}

/** The button words while busy. */
export function kitSendingLabel(phase: KitSendPhase): string {
  return phase === "offline" ? "Waiting for internet" : "Sending";
}

/** The line under the button while sending: "Still sending..." when slow. */
export function kitSendStatus(phase: KitSendPhase): string | null {
  return phase === "slow" ? "Still sending..." : null;
}

/* ─── Notices ────────────────────────────────────────────────────────────── */

/** Offline or failed: a soft box with the message and, on failure, Try again. */
export function KitSendNotice({ phase, message, onRetry, className }: { phase: KitSendPhase; message: string | null; onRetry?: () => void; className?: string }): React.JSX.Element | null {
  if (!message || (phase !== "offline" && phase !== "failed")) return null;
  const offline = phase === "offline";
  return (
    <div
      role={offline ? "status" : "alert"}
      className={cn(
        "mb-4 rounded-xl px-3.5 py-3 text-[15px] leading-snug",
        offline ? "bg-[var(--fk-bg)] text-[var(--fk-tx)]" : "fk-shake bg-[var(--fk-rd-tint)] text-[var(--fk-rd-ink)]",
        className,
      )}
    >
      <p className="flex items-start gap-2">
        <HugeiconsIcon icon={offline ? WifiDisconnected02Icon : AlertCircleIcon} className="mt-0.5 size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>{message}</span>
      </p>
      {!offline && onRetry && (
        <button type="button" onClick={onRetry} className={cn(KIT_SECONDARY_BUTTON, "mt-3")}>
          Try again
        </button>
      )}
    </div>
  );
}

/* ─── Error summary ──────────────────────────────────────────────────────── */

export interface KitProblem {
  /** Id of the box to focus. */
  id: string;
  message: string;
}

/**
 * Shown on submit when boxes are wrong: a box at the top listing each problem
 * as a link to its box. Focus moves to the box when it appears or the list
 * changes (`attempt` counts submits).
 */
export function KitErrorSummary({ problems, attempt, title = "Please fix these to send:" }: { problems: readonly KitProblem[]; attempt: number; title?: string }): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (problems.length && attempt > 0) {
      ref.current?.focus({ preventScroll: true });
      ref.current?.scrollIntoView?.({ block: "nearest" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per submit
  }, [attempt]);
  if (!problems.length || attempt === 0) return null;
  return (
    <div ref={ref} tabIndex={-1} role="alert" aria-labelledby="fk-summary-title" className="mb-6 rounded-xl border border-[var(--fk-rd)] bg-[var(--fk-rd-tint)] px-4 py-3.5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-rd)]">
      <p id="fk-summary-title" className="flex items-center gap-2 text-[15px] font-medium text-[var(--fk-rd-ink)]">
        <HugeiconsIcon icon={AlertCircleIcon} className="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
        {title}
      </p>
      <ul className="mt-1.5 space-y-0.5 pl-[26px]">
        {problems.map((p) => (
          <li key={p.id}>
            <a
              href={`#${p.id}`}
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById(p.id);
                el?.focus();
                el?.scrollIntoView?.({ block: "center" });
              }}
              className="inline-flex min-h-8 items-center text-[15px] text-[var(--fk-rd-ink)] underline underline-offset-2"
            >
              {p.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─── Drafts (pure parts tested) ─────────────────────────────────────────── */

export const KIT_DRAFT_DAYS = 7;
const DAY_MS = 86_400_000;
/** Keys that are never saved, whatever the form says. */
const NEVER_SAVE = /pass(word)?|otp|pin_?code_?otp|code_?sent|cvv|card|file|resume|upload|token|secret/i;

export interface KitStorage {
  getItem: (k: string) => string | null;
  setItem: (k: string, v: string) => void;
  removeItem: (k: string) => void;
}

const draftKey = (formId: string): string => `fk-draft:${formId}`;

/** Only plain values that are safe to keep (no passwords, OTPs, files). */
export function draftSafeValues(values: Record<string, unknown>, exclude: readonly string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(values)) {
    if (exclude.includes(k) || NEVER_SAVE.test(k)) continue;
    if (typeof File !== "undefined" && (v instanceof File || v instanceof Blob)) continue;
    if (v === null || ["string", "number", "boolean"].includes(typeof v) || (Array.isArray(v) && v.every((x) => ["string", "number", "boolean"].includes(typeof x)))) out[k] = v;
  }
  return out;
}

const hasAnswer = (values: Record<string, unknown>): boolean =>
  Object.values(values).some((v) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : typeof v === "boolean" ? v : v !== null && v !== undefined));

export function saveKitDraft(storage: KitStorage, formId: string, values: Record<string, unknown>, exclude: readonly string[] = [], now = Date.now()): void {
  try {
    const safe = draftSafeValues(values, exclude);
    if (!hasAnswer(safe)) {
      storage.removeItem(draftKey(formId));
      return;
    }
    storage.setItem(draftKey(formId), JSON.stringify({ v: 1, savedAt: now, values: safe }));
  } catch {
    // Storage full or blocked (private mode): the form still works, only without a draft.
  }
}

/** The saved answers, or null when none, broken or older than 7 days (then it is removed). */
export function loadKitDraft(storage: KitStorage, formId: string, now = Date.now()): Record<string, unknown> | null {
  try {
    const raw = storage.getItem(draftKey(formId));
    if (!raw) return null;
    const d = JSON.parse(raw) as { v?: number; savedAt?: number; values?: Record<string, unknown> };
    if (d.v !== 1 || typeof d.savedAt !== "number" || !d.values || now - d.savedAt > KIT_DRAFT_DAYS * DAY_MS || d.savedAt > now + DAY_MS) {
      storage.removeItem(draftKey(formId));
      return null;
    }
    return hasAnswer(d.values) ? d.values : null;
  } catch {
    try {
      storage.removeItem(draftKey(formId));
    } catch {
      /* blocked storage */
    }
    return null;
  }
}

export function clearKitDraft(storage: KitStorage, formId: string): void {
  try {
    storage.removeItem(draftKey(formId));
  } catch {
    /* blocked storage */
  }
}

function browserStorage(): KitStorage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Keeps a form's answers as a draft. On mount, a saved draft becomes `offer`
 * (show `KitDraftPrompt`); while it is offered nothing is overwritten. Call
 * `clear()` after a good send.
 */
export function useKitDraft<V extends Record<string, unknown>>(
  formId: string,
  values: V,
  { exclude = [], enabled = true }: { exclude?: readonly string[]; enabled?: boolean } = {},
): { offer: Partial<V> | null; accept: () => Partial<V> | null; discard: () => void; clear: () => void } {
  const [offer, setOffer] = useState<Partial<V> | null>(null);
  const [checked, setChecked] = useState(false);
  const excludeKey = exclude.join("|");

  useEffect(() => {
    const s = browserStorage();
    if (enabled && s) setOffer(loadKitDraft(s, formId) as Partial<V> | null);
    setChecked(true);
  }, [formId, enabled]);

  useEffect(() => {
    const s = browserStorage();
    if (!enabled || !checked || offer || !s) return;
    const t = window.setTimeout(() => saveKitDraft(s, formId, values, excludeKey ? excludeKey.split("|") : []), 400);
    return () => window.clearTimeout(t);
  }, [values, formId, enabled, checked, offer, excludeKey]);

  return {
    offer,
    accept: () => {
      const o = offer;
      setOffer(null);
      return o;
    },
    discard: () => {
      const s = browserStorage();
      if (s) clearKitDraft(s, formId);
      setOffer(null);
    },
    clear: () => {
      const s = browserStorage();
      if (s) clearKitDraft(s, formId);
    },
  };
}

/** "Continue where you left off?" with Continue and Start again. */
export function KitDraftPrompt({ onContinue, onRestart }: { onContinue: () => void; onRestart: () => void }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={ref} tabIndex={-1} role="region" aria-labelledby="fk-draft-title" className="mb-6 rounded-xl border border-[var(--fk-or-tint2)] bg-[var(--fk-or-tint)] px-4 py-3.5 outline-none">
      <p id="fk-draft-title" className="text-[15px] font-medium text-[var(--fk-tx)]">
        Continue where you left off?
      </p>
      <p className="mt-0.5 text-sm text-[var(--fk-tx2)]">We kept your answers on this device.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex h-11 cursor-pointer items-center rounded-full bg-[var(--fk-or)] px-5 text-base font-medium text-white transition-colors duration-150 hover:bg-[var(--fk-or-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)]"
        >
          Continue
        </button>
        <button type="button" onClick={onRestart} className={cn(KIT_SECONDARY_BUTTON, "mt-0")}>
          Start again
        </button>
      </div>
    </div>
  );
}
