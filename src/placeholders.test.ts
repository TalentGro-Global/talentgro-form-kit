/**
 * Owner rule (Form Kit, 11 Dec 2026): a hint inside a box says what to type,
 * never a sample value people might copy. This test reads the kit's
 * source and fails when a placeholder holds 4 or more digits, an "@" or "e.g.".
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** The package folder (this file is in src/). */
const ROOT = join(__dirname, "..");

/**
 * The kit's own source. The talentg.io copy of this test also read the site's
 * forms (REPORT.md, section 1); those stay in that repo and keep their test there.
 */
const FORM_SOURCES = ["src"];

function files(path: string): string[] {
  const abs = join(ROOT, path);
  if (statSync(abs).isFile()) return [abs];
  return readdirSync(abs).flatMap((f) => (/\.test\./.test(f) ? [] : files(join(path, f)))).filter((f) => /\.(tsx?|ts)$/.test(f));
}

/** Pulls every literal placeholder text out of a source file. */
export function placeholdersIn(source: string): string[] {
  const found: string[] = [];
  const patterns = [
    /placeholder=["']([^"']*)["']/g,
    /placeholder=\{\s*["'`]([^"'`]*)["'`]\s*\}/g,
    /placeholder\s*[:?]\s*["'`]([^"'`]*)["'`]/g,
    /placeholder=\{[^}]*\?\s*["'`]([^"'`]*)["'`]\s*:\s*["'`]([^"'`]*)["'`]\s*\}/g,
  ];
  for (const re of patterns) for (const m of source.matchAll(re)) for (const g of m.slice(1)) if (g !== undefined) found.push(g);
  return found;
}

/** True when a hint looks like a sample value (owner rule). */
export function isSampleValue(text: string): boolean {
  return (text.match(/\d/g)?.length ?? 0) >= 4 || text.includes("@") || /e\.g\./i.test(text);
}

describe("form placeholders", () => {
  it("the check catches sample values", () => {
    expect(isSampleValue("98765 43210")).toBe(true);
    expect(isSampleValue("name@example.com")).toBe(true);
    expect(isSampleValue("e.g. Delhi")).toBe(true);
    expect(isSampleValue("6-digit PIN code")).toBe(false);
    expect(placeholdersIn(`<input placeholder="98765 43210" />`)).toEqual(["98765 43210"]);
    expect(placeholdersIn(`<X placeholder={a ? "Mobile number" : "27AAPFU0939F1ZV"} />`)).toContain("27AAPFU0939F1ZV");
  });

  it("no site form shows a sample value as a hint", () => {
    const bad: string[] = [];
    for (const f of FORM_SOURCES.flatMap(files)) {
      for (const p of placeholdersIn(readFileSync(f, "utf8"))) if (isSampleValue(p)) bad.push(`${f.slice(ROOT.length + 1)}: "${p}"`);
    }
    expect(bad).toEqual([]);
  });
});
