"use client";

/**
 * Form Kit step header for long forms: numbered steps (owner approved take A,
 * 11 Dec 2026). 28 px circles joined by a thin line; done = orange with a
 * white tick, current = orange ring with the number, next = grey ring. Step
 * names under the circles on a laptop; on a phone circles only, plus one line
 * above them "Step 2 of 4 · Education".
 *
 * `aria-current="step"` on the current step, a polite "Step 2 of 4,
 * Education" when it changes (never on first show), the same height on every
 * step (no jump). A long step name stops at two lines with "..." (owner,
 * 11 Dec 2026); the full name stays in the tooltip and for screen readers.
 *
 * @module components/form-kit/kit-steps
 */

import { useEffect, useRef, useState } from "react";
import { cn } from "./cn.js";

export interface KitStepHeaderProps {
  steps: readonly string[];
  /** 0-based. */
  current: number;
  className?: string;
}

/** "Step 2 of 4, Education": what screen readers hear when the step changes. */
export function stepAnnouncement(steps: readonly string[], current: number): string {
  return `Step ${current + 1} of ${steps.length}, ${steps[current] ?? ""}`;
}

/** A polite line that speaks only when the step changes, not on first show. */
function useStepAnnouncement(steps: readonly string[], current: number): string {
  const [said, setSaid] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaid(stepAnnouncement(steps, current));
    // Only on a step change.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on a step change
  }, [current]);
  return said;
}

const SMALL = "text-[13px] leading-[18px] text-[var(--fk-tx2)]";

/**
 * Text that changes per step, drawn in one grid cell with every step's text
 * stacked invisibly, so the line is as tall as the longest one: no jump
 * when the step changes, even with a long name that wraps at 375 px.
 */
function SteadyText({ texts, index, className }: { texts: readonly string[]; index: number; className?: string }): React.JSX.Element {
  return (
    <span className={cn("grid min-w-0", className)}>
      {texts.map((t, i) => (
        <span key={`${i}-${t}`} title={t} className={cn("line-clamp-2 [grid-area:1/1] [overflow-wrap:anywhere]", i !== index && "invisible")}>
          {t}
        </span>
      ))}
    </span>
  );
}

function TickMark(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="size-3.5" aria-hidden="true">
      <path d="M3.5 8.4l2.9 2.9L12.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Numbered circles joined by a line. */
function NumberedSteps({ steps, current }: { steps: readonly string[]; current: number }): React.JSX.Element {
  return (
    <>
      <p className={cn(SMALL, "mb-3 flex gap-1 sm:hidden")} aria-hidden="true">
        <span className="shrink-0">
          Step {current + 1} of {steps.length} ·
        </span>
        <SteadyText texts={steps} index={current} className="font-medium text-[var(--fk-tx)]" />
      </p>
      <ol className="flex items-start">
        {steps.map((s, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={`${i}-${s}`} aria-current={now ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center">
              {i > 0 && (
                // The line from the previous circle: orange once the previous step is done.
                <span aria-hidden="true" className="absolute top-[13px] right-[calc(50%+18px)] left-[calc(-50%+18px)] h-0.5 overflow-hidden rounded-full bg-[var(--fk-rule)]">
                  <span
                    className="block h-full origin-left bg-[var(--fk-or)] transition-transform duration-300 ease-[var(--fk-ease)] motion-reduce:transition-none"
                    style={{ transform: `scaleX(${i <= current ? 1 : 0})` }}
                  />
                </span>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative grid size-7 place-items-center rounded-full border-[1.5px] text-[13px] font-medium tabular-nums transition-[background-color,border-color,color] duration-200",
                  done && "border-[var(--fk-or)] bg-[var(--fk-or)] text-white",
                  now && "border-[var(--fk-or)] bg-[var(--fk-panel)] text-[var(--fk-or-ink)]",
                  !done && !now && "border-[var(--fk-line)] bg-[var(--fk-panel)] text-[var(--fk-tx3)]",
                )}
              >
                {done ? <TickMark /> : i + 1}
              </span>
              <span
                aria-hidden="true"
                title={s}
                className={cn(
                  "mt-2 hidden max-w-full px-1 text-center text-[13px] leading-[1.3] [overflow-wrap:anywhere] sm:line-clamp-2",
                  now ? "font-medium text-[var(--fk-tx)]" : done ? "text-[var(--fk-tx2)]" : "text-[var(--fk-tx3)]",
                )}
              >
                {s}
              </span>
              <span className="sr-only">{s}</span>
              {done && <span className="sr-only">, done</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The step header of a long form. */
export function KitStepHeader({ steps, current, className }: KitStepHeaderProps): React.JSX.Element {
  const said = useStepAnnouncement(steps, current);
  return (
    <nav aria-label="Form steps" className={cn("mb-6", className)}>
      <NumberedSteps steps={steps} current={current} />
      <p className="sr-only" aria-live="polite" data-step-said>
        {said}
      </p>
    </nav>
  );
}
