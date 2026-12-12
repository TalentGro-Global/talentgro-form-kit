/**
 * Kit confetti: the one confetti on TalentGro sites. Owner pick, 11 Dec 2026:
 * the canvas-confetti "Realistic" burst (after comparing it with two other
 * well-known libraries on the thanks card), in six clear colours led by our orange.
 *
 * One burst made of five layers with different spreads and speeds, so the
 * pieces open like a real party popper. It flies over the whole screen from
 * the spot it is given (the thanks tick), then falls and fades. The library
 * loads only when the confetti fires, and does nothing with reduced motion.
 *
 * @module components/form-kit/kit-confetti
 */

import type { Options } from "canvas-confetti";

/** Owner pick (11 Dec 2026, "Brand + 4"): orange leads, plus amber, blue, pink, purple and green. */
export const KIT_CONFETTI_COLOURS: readonly string[] = ["#EF4807", "#FDB022", "#2E6BE6", "#F25C8A", "#8B5CF6", "#22A06B"];

/** Pieces in one celebration. */
export const KIT_CONFETTI_COUNT = 160;

/** Stays above pop-ups and sticky bars. */
const KIT_CONFETTI_Z = 1000;

/** The five layers of the "Realistic" burst: share of the pieces and their settings. */
export const KIT_CONFETTI_LAYERS: ReadonlyArray<{ share: number; options: Options }> = [
  { share: 0.25, options: { spread: 26, startVelocity: 55 } },
  { share: 0.2, options: { spread: 60 } },
  { share: 0.35, options: { spread: 100, decay: 0.91, scalar: 0.8 } },
  { share: 0.1, options: { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 } },
  { share: 0.1, options: { spread: 120, startVelocity: 45 } },
];

/** Where the burst starts, as 0 to 1 of the screen width and height. */
export interface KitConfettiOrigin {
  x: number;
  y: number;
}

/** The settings for each layer of one burst. */
export function kitConfettiBursts(origin: KitConfettiOrigin, count: number = KIT_CONFETTI_COUNT): Options[] {
  return KIT_CONFETTI_LAYERS.map(({ share, options }) => ({
    ...options,
    origin,
    particleCount: Math.floor(count * share),
    colors: [...KIT_CONFETTI_COLOURS],
    disableForReducedMotion: true,
    zIndex: KIT_CONFETTI_Z,
  }));
}

/** The middle of an element as a screen origin, kept on the screen. */
export function originFromElement(el: Element | null): KitConfettiOrigin {
  if (!el || typeof window === "undefined" || !window.innerWidth || !window.innerHeight) return { x: 0.5, y: 0.6 };
  const r = el.getBoundingClientRect();
  const clamp = (v: number): number => Math.min(0.95, Math.max(0.05, v));
  return { x: clamp((r.left + r.width / 2) / window.innerWidth), y: clamp((r.top + r.height / 2) / window.innerHeight) };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Fires one celebration. Loads the library on first use. Resolves when the
 * pieces are gone. Does nothing with reduced motion.
 */
export async function fireKitConfetti({ origin = { x: 0.5, y: 0.6 }, count }: { origin?: KitConfettiOrigin; count?: number } = {}): Promise<void> {
  if (prefersReducedMotion()) return;
  const { default: confetti } = await import("canvas-confetti");
  await Promise.all(kitConfettiBursts(origin, count).map((o) => confetti(o)));
}
