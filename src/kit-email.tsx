"use client";

/**
 * Email help under an email box (owner, 11 Dec 2026, round 17 B):
 * - a quiet line "Did you mean riya@gmail.com?" where the fixed address is a
 *   button; one tap puts it in the box (never changed silently);
 * - the server's spam rules (disposable domains, spam endings) said at once,
 *   with the same short message `/api/leads` would give.
 *
 * Rules live in `src/lib/email-validation.ts` (`suggestEmail`,
 * `emailSpamMessage`), the one shared place the server uses too.
 *
 * @module components/form-kit/kit-email
 */

import { emailSpamMessage, suggestEmail } from "./email-validation.js";
import { KitError } from "./kit-field.js";

/** An address that looks complete enough to judge ("a@b.co"). */
function looksComplete(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value.trim());
}

export interface KitEmailHintProps {
  /** Id of the email input. */
  id: string;
  value: string;
  /** Puts the suggested address in the box. */
  onPick: (email: string) => void;
  /** An error already shown for the box (then the spam line is not repeated). */
  error?: string | null;
}

/** The typo suggestion and the instant spam message for an email box. */
export function KitEmailHint({ id, value, onPick, error }: KitEmailHintProps): React.JSX.Element | null {
  if (!looksComplete(value)) return null;
  const spam = error ? null : emailSpamMessage(value);
  if (spam) return <KitError id={`${id}-spam`} message={spam} />;
  const fix = suggestEmail(value);
  if (!fix) return null;
  return (
    <p className="mt-1.5 text-sm text-[var(--fk-tx2)]" aria-live="polite">
      Did you mean{" "}
      <button
        type="button"
        onClick={() => onPick(fix)}
        className="cursor-pointer rounded-sm font-medium text-[var(--fk-tx)] underline underline-offset-2 transition-colors duration-150 hover:text-[var(--fk-or-ink)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
      >
        {fix}
      </button>
      ?
    </p>
  );
}
