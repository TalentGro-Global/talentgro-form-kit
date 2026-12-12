"use client";

/**
 * Form Kit OTP: 6 boxes (44 px), numbers only. Typing moves to the next box,
 * Backspace on an empty box goes back, pasting (or the phone's code autofill)
 * fills every box at once. `inputMode="numeric"` opens the number keypad and
 * `autoComplete="one-time-code"` lets the phone offer the code from the SMS.
 *
 * @module components/form-kit/kit-otp
 */

import { useEffect, useRef, useState } from "react";
import { cn } from "./cn.js";
import { KIT_BOX_BAD, KIT_NOTE } from "./kit-styles.js";

export interface KitOtpProps {
  /** Id of the first box (the label points at it); the others get `-2` ... `-6`. */
  id: string;
  /** Digits typed so far, in order ("1234"). */
  value: string;
  onChange: (value: string) => void;
  /** Called once all boxes are filled. */
  onComplete?: (code: string) => void;
  length?: number;
  invalid?: boolean;
  autoFocus?: boolean;
}

export function KitOtp({ id, value, onChange, onComplete, length = 6, invalid, autoFocus }: KitOtpProps): React.JSX.Element {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const [blocked, setBlocked] = useState(false);
  const digits = value.replace(/\D/g, "").slice(0, length);
  // The newest digits, before React re-renders (focus moves in the same tick).
  const latest = useRef(digits);
  useEffect(() => {
    latest.current = digits;
  }, [digits]);

  function focusBox(i: number): void {
    const el = boxes.current[Math.max(0, Math.min(i, length - 1))];
    el?.focus();
    el?.select();
  }

  function commit(next: string, focusAt: number): void {
    const clean = next.replace(/\D/g, "").slice(0, length);
    latest.current = clean;
    onChange(clean);
    focusBox(focusAt);
    if (clean.length === length && clean !== digits) onComplete?.(clean);
  }

  /** Puts several digits in, from box `at` (from the first box when it is a whole code). */
  function fill(raw: string, at: number): void {
    const got = raw.replace(/\D/g, "");
    if (!got) return;
    const start = got.length >= length ? 0 : Math.min(at, digits.length);
    const next = (digits.slice(0, start) + got).slice(0, length);
    commit(next, next.length);
  }

  return (
    <>
      <div className="flex gap-2" role="group" aria-label="One-time code">
        {Array.from({ length }, (_, i) => {
          const ch = digits[i] ?? "";
          return (
            <input
              key={i}
              ref={(el) => {
                boxes.current[i] = el;
              }}
              id={i === 0 ? id : `${id}-${i + 1}`}
              value={ch}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              pattern="[0-9]*"
              maxLength={i === 0 ? length : 1}
              autoFocus={autoFocus && i === 0}
              aria-label={`Digit ${i + 1} of ${length}`}
              aria-invalid={invalid || undefined}
              aria-describedby={cn(invalid && `${id}-error`, blocked && `${id}-note`) || undefined}
              onFocus={(e) => {
                // Never leave a gap: a tap past the typed digits lands on the next empty box.
                if (i > latest.current.length) focusBox(latest.current.length);
                else e.currentTarget.select();
              }}
              onPaste={(e) => {
                e.preventDefault();
                const text = e.clipboardData.getData("text");
                setBlocked(!/\d/.test(text));
                fill(text, i);
              }}
              onChange={(e) => {
                const raw = e.target.value;
                const only = raw.replace(/\D/g, "");
                if (raw && !only) {
                  setBlocked(true);
                  return;
                }
                setBlocked(false);
                if (!only) {
                  // The digit in this box was deleted.
                  commit(digits.slice(0, i) + digits.slice(i + 1), i);
                  return;
                }
                if (only.length > 1) {
                  // Autofill or a fast typist: several digits at once.
                  const fresh = only.length > length ? only : only.replace(ch, "") || only;
                  fill(only.length >= length ? only : fresh, i);
                  return;
                }
                const next = digits.slice(0, i) + only + digits.slice(i + 1);
                commit(next, i + 1);
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !ch && i > 0) {
                  e.preventDefault();
                  commit(digits.slice(0, i - 1) + digits.slice(i), i - 1);
                } else if (e.key === "ArrowLeft" && i > 0) {
                  e.preventDefault();
                  focusBox(i - 1);
                } else if (e.key === "ArrowRight" && i < digits.length) {
                  e.preventDefault();
                  focusBox(i + 1);
                }
              }}
              className={cn(
                "fk-input h-11 w-full max-w-12 min-w-0 flex-1 rounded-[10px] border border-[var(--fk-line)] bg-[var(--fk-field)] text-center text-lg font-medium text-[var(--fk-tx)] tabular-nums shadow-[var(--fk-shadow-box)] outline-none transition-[border-color,box-shadow] duration-150 hover:border-[var(--fk-tx3)] focus:border-[var(--fk-or)] focus:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)]",
                ch && "border-[var(--fk-tx3)]",
                invalid && KIT_BOX_BAD,
              )}
            />
          );
        })}
      </div>
      {blocked && !invalid && (
        <p id={`${id}-note`} className={KIT_NOTE} aria-live="polite">
          Numbers only.
        </p>
      )}
    </>
  );
}
