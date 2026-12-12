"use client";

/**
 * Form Kit password box (round 18, for the portals): a show/hide button with
 * a correct name, a 4-step strength bar with plain words (new passwords
 * only), a Caps Lock warning, and `autocomplete` set right. The value is
 * never logged, stored or put in a draft.
 *
 * @module components/form-kit/kit-password
 */

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";
import { kitBox } from "./kit-field.js";
import { KIT_INPUT, KIT_NOTE } from "./kit-styles.js";

/* ─── Strength (pure, tested) ────────────────────────────────────────────── */

export type KitPasswordScore = 0 | 1 | 2 | 3 | 4;

export const KIT_PASSWORD_WORDS: Record<KitPasswordScore, string> = {
  0: "",
  1: "Too weak",
  2: "Weak",
  3: "Good",
  4: "Strong",
};

/** A few of the most common passwords; any of these is "Too weak". */
const COMMON = new Set(["password", "password1", "password123", "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop", "iloveyou", "11111111", "abc12345", "welcome1", "admin123", "india123", "talentgro"]);

/**
 * 0 (empty) to 4 (strong). Length counts most; mixing lower, upper, digits
 * and symbols adds; repeats, runs ("abcd", "1234") and common passwords
 * pull it down. Under 8 characters is never above "Too weak".
 */
export function scorePassword(pw: string): KitPasswordScore {
  if (!pw) return 0;
  if (pw.length < 8 || COMMON.has(pw.toLowerCase())) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  let points = 0;
  if (pw.length >= 8) points++;
  if (pw.length >= 12) points++;
  if (pw.length >= 16) points++;
  points += kinds - 1;
  if (/(.)\1\1/.test(pw)) points--; // aaa
  if (/(?:abc|bcd|cde|def|123|234|345|456|567|678|789|qwe|wer|asd)/i.test(pw)) points--;
  if (new Set(pw.toLowerCase()).size <= 3) points = 0;
  const score = points <= 1 ? 1 : points === 2 ? 2 : points <= 4 ? 3 : 4;
  return score as KitPasswordScore;
}

/* ─── Box ────────────────────────────────────────────────────────────────── */

export interface KitPasswordProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** "new" shows the strength bar and uses autocomplete="new-password"; "current" signs in. */
  mode: "new" | "current";
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function KitPassword({ id, value, onChange, mode, invalid, disabled, placeholder }: KitPasswordProps): React.JSX.Element {
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const score = mode === "new" ? scorePassword(value) : 0;
  const describedBy = cn(invalid && `${id}-error`, caps && `${id}-caps`, mode === "new" && `${id}-strength`) || undefined;
  const capsCheck = (e: React.KeyboardEvent<HTMLInputElement>): void => setCaps(e.getModifierState?.("CapsLock") ?? false);
  const barColor = score <= 1 ? "bg-[var(--fk-rd)]" : score === 2 ? "bg-[var(--fk-star-edge)]" : "bg-[var(--fk-gr)]";
  return (
    <>
      <div className={kitBox(invalid, cn("pr-1", disabled && "opacity-60"))}>
        <input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={capsCheck}
          onKeyUp={capsCheck}
          onBlur={() => setCaps(false)}
          autoComplete={mode === "new" ? "new-password" : "current-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder ?? (mode === "new" ? "Create a password" : "Enter your password")}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={KIT_INPUT}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          aria-controls={id}
          onClick={() => setShown((s) => !s)}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--fk-tx2)] transition-colors duration-150 hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--fk-or)]"
        >
          <HugeiconsIcon icon={shown ? ViewOffSlashIcon : ViewIcon} className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      {caps && (
        <p id={`${id}-caps`} className={cn(KIT_NOTE, "text-[var(--fk-am-ink)]")} role="status">
          Caps Lock is on.
        </p>
      )}
      {mode === "new" && (
        <div className="mt-2" id={`${id}-strength`}>
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={cn("h-1 rounded-full transition-colors duration-200", n <= score ? barColor : "bg-[var(--fk-rule)]")} />
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-[var(--fk-tx2)]" aria-live="polite">
            {score ? `${KIT_PASSWORD_WORDS[score]}. ` : ""}
            {score < 3 ? "Use 12 or more characters with a mix of letters, numbers and symbols." : ""}
          </p>
        </div>
      )}
    </>
  );
}
