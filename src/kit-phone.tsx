"use client";

/**
 * Form Kit phone box. Shows "+91" with no flag. Forms that take other
 * countries pass `countries`: then "+91" becomes a button that opens the
 * country list (flags only there), searchable by country or code, and
 * pasting "+971..." picks the country.
 *
 * @module components/form-kit/kit-phone
 */

import { useMemo } from "react";
import { cn } from "./cn.js";
import { KitTextInput } from "./kit-field.js";
import { KitSelect } from "./kit-select.js";

export interface KitCountry {
  /** Dial code with "+", e.g. "+91". "+" alone means "other". */
  code: string;
  name: string;
  /** Emoji flag, shown only in the list. */
  flag?: string;
}

export interface KitPhoneProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  /** Cleans and formats what is typed (digits only, length limit). */
  format?: (raw: string) => string;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  /** Spoken label: "Mobile number, 10 digits, India". */
  ariaLabel?: string;
  /** Country picker; without it the box is India only. */
  countries?: readonly KitCountry[];
  country?: string;
  onCountryChange?: (code: string) => void;
}

const DIGITS = (raw: string): string => raw.replace(/\D/g, "");

export function KitPhone({
  id,
  value,
  onChange,
  onBlur,
  invalid,
  format = DIGITS,
  placeholder = "Mobile number",
  autoComplete = "tel-national",
  disabled,
  ariaLabel,
  countries,
  country = "+91",
  onCountryChange,
}: KitPhoneProps): React.JSX.Element {
  const options = useMemo(
    () =>
      (countries ?? []).map((c) => ({
        id: c.code,
        label: `${c.flag ? `${c.flag}  ` : ""}${c.name}`,
        end: c.code === "+" ? "" : c.code,
        keywords: `${c.code} ${c.code.slice(1)}`,
      })),
    [countries],
  );

  const prefix = countries ? (
    <div className="flex h-full shrink-0 items-center border-r border-[var(--fk-rule)]">
      <KitSelect
        id={`${id}-country`}
        options={options}
        value={country}
        onChange={(c) => onCountryChange?.(c)}
        search
        disabled={disabled}
        ariaLabel={`Country code, now ${country === "+" ? "other" : country}`}
        triggerContent={<span className="text-base text-[var(--fk-tx)] tabular-nums">{country}</span>}
        className="h-full w-auto gap-1 rounded-l-[10px] rounded-r-none border-0 pr-2 pl-3.5 shadow-none hover:bg-[var(--fk-hover)] focus-visible:shadow-none"
      />
    </div>
  ) : (
    <span className="flex h-full shrink-0 items-center border-r border-[var(--fk-rule)] pr-3 pl-3.5 text-base text-[var(--fk-tx)] select-none" aria-hidden="true">
      +91
    </span>
  );

  return (
    <KitTextInput
      id={id}
      type="tel"
      inputMode="numeric"
      autoComplete={autoComplete}
      value={value}
      clean={format}
      blockedNote="Numbers only."
      isBlocked={(raw) => /[^\d\s+()-]/.test(raw)}
      onChange={onChange}
      onBlur={onBlur}
      onPaste={(e) => {
        if (!countries || !onCountryChange) return;
        const text = e.clipboardData.getData("text").trim();
        if (!text.startsWith("+")) return;
        const digits = DIGITS(text);
        // Longest dial code that matches the start of the pasted number.
        const match = [...countries]
          .filter((c) => c.code.length > 1 && digits.startsWith(c.code.slice(1)))
          .sort((a, b) => b.code.length - a.code.length)[0];
        if (!match) return;
        e.preventDefault();
        onCountryChange(match.code);
        onChange(format(digits.slice(match.code.length - 1)));
      }}
      placeholder={placeholder}
      invalid={invalid}
      disabled={disabled}
      aria-label={ariaLabel}
      prefix={prefix}
      className={cn("tracking-[0.01em] tabular-nums", countries && "pl-3")}
    />
  );
}
