/**
 * Number and name helpers the grid uses for every count it shows. No React,
 * so they also work in server code (`@talentgro/data-grid/format`).
 *
 * The product's number format is a `locale` option on the grid (default
 * `en-IN`: 6,245 and 1,00,000).
 *
 * @module data-grid/format
 */

/** The grid's default locale: Indian grouping (1,00,000). */
export const DEFAULT_LOCALE = 'en-IN';

const formatters = new Map<string, Intl.NumberFormat>();

/** A whole number in the product's format: `formatCount(100000)` gives "1,00,000". */
export function formatCount(n: number, locale: string = DEFAULT_LOCALE): string {
  let formatter = formatters.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    formatters.set(locale, formatter);
  }
  return formatter.format(n);
}

/** "1–25" in the product's format (an en dash between the two numbers). */
export function formatRange(from: number, to: number, locale: string = DEFAULT_LOCALE): string {
  return `${formatCount(from, locale)}–${formatCount(to, locale)}`;
}

/** Up to two capital letters from a name: "Aadhya Agarwal" gives "AA". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/** One of five soft avatar colours, the same for a name every time. */
export function avatarHue(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % 5;
}

/** "contact" from "contacts" (simple English plural only; pass your own words when it differs). */
export function singular(noun: string): string {
  return noun.endsWith('s') ? noun.slice(0, -1) : noun;
}
