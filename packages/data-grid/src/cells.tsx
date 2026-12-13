'use client';
/**
 * Small parts used inside cells: the whole-cell checkbox, the tags cell (one
 * chip + "+N"), the status badge, the avatar + name, the empty dash, and the
 * icon wrapper. Every part works alone, inside `<DataGrid>` or in an app's own
 * cells.
 *
 * @module data-grid/cells
 */
import { Tooltip } from '@base-ui/react/tooltip';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { clsx, type ClassValue } from 'clsx';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';
import { avatarHue, initials } from './format.js';

/**
 * Where the grid's menus, tooltips and sheets render: inside the grid's own
 * <section> (so they sit in its landmark and inherit its tokens), or at the
 * end of <body> when a part is used outside `<DataGrid>`.
 */
export const GridPortalContext = createContext<HTMLElement | null>(null);

/** The element popups render into (undefined: Base UI's default, the end of <body>). */
export function useGridPortal(): HTMLElement | undefined {
  return useContext(GridPortalContext) ?? undefined;
}

/** Joins class names; a later Tailwind class wins over an earlier one. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** A Hugeicons icon at the grid's stroke width, hidden from screen readers. */
export function GridIcon({ icon, size = 16, className }: { icon: IconSvgElement; size?: number; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.8} className={className} aria-hidden="true" />;
}

/**
 * The row checkbox. The `<label>` fills the whole cell, so a click anywhere in
 * the cell ticks the row. Shift-click picks a range (the handler gets `shift`),
 * Space on the focused box ticks it, and a mouse click leaves no focus ring
 * (the ring is for the keyboard only).
 */
export function CheckboxCell({
  checked,
  indeterminate = false,
  onToggle,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onToggle: (shift: boolean) => void;
  /** Screen-reader words ("Select Aadhya Agarwal"). */
  label: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label
      className="tgg-cb-cell"
      onClick={(event) => {
        // Clicks on the input bubble here too: every click is handled once, here.
        event.preventDefault();
        event.stopPropagation();
        // A mouse or touch click (detail > 0) marks the box, so the ring shows only for the keyboard.
        if (event.detail > 0) ref.current?.setAttribute('data-pointer-focus', '');
        ref.current?.focus({ preventScroll: true });
        onToggle(event.shiftKey);
      }}
      onMouseDown={(event) => {
        // Shift-click must not select the text between the two rows.
        if (event.shiftKey) event.preventDefault();
      }}
    >
      <input
        ref={ref}
        type="checkbox"
        className="tgg-cb"
        checked={checked}
        aria-label={label}
        onChange={() => undefined}
        onBlur={(event) => event.currentTarget.removeAttribute('data-pointer-focus')}
        onKeyDown={(event) => {
          event.currentTarget.removeAttribute('data-pointer-focus');
          if (event.key === ' ') {
            event.preventDefault();
            onToggle(event.shiftKey);
          }
        }}
      />
    </label>
  );
}

/** "–" for an empty cell (house rule), read as "Empty". */
export function Dash() {
  return (
    <span className="tgg-dash" aria-label="Empty">
      –
    </span>
  );
}

/**
 * Tags: one chip, then "+N" for the rest, so a chip is never cut in half. The
 * "+N" chip is a button: hover, focus or a tap shows every tag, and screen
 * readers hear "2 more tags: Alumni, Parent".
 */
export function TagsCell({ tags, noun = 'tag' }: { tags: readonly string[]; noun?: string }) {
  const container = useGridPortal();
  if (tags.length === 0) return <Dash />;
  const [first, ...rest] = tags;
  return (
    <span className="tgg-tags">
      <span className="tgg-tag">{first}</span>
      {rest.length > 0 ? (
        <Tooltip.Root>
          <Tooltip.Trigger
            className="tgg-tag tgg-tag-more"
            delay={200}
            aria-label={`${String(rest.length)} more ${rest.length === 1 ? noun : `${noun}s`}: ${rest.join(', ')}`}
          >
            +{rest.length}
          </Tooltip.Trigger>
          <Tooltip.Portal container={container}>
            <Tooltip.Positioner className="tgg-positioner tg-grid-layer" sideOffset={6}>
              <Tooltip.Popup className="tgg-tip">{tags.join(', ')}</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      ) : null}
    </span>
  );
}

export type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'accent';

/** A status in words with a soft colour and a dot (never colour alone). */
export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  return (
    <span className="tgg-badge" data-tone={tone}>
      {label}
    </span>
  );
}

/** Initials in one of five soft colours (never a stranger's photo). */
export function Avatar({ name }: { name: string }) {
  return (
    <span className="tgg-avatar" data-hue={avatarHue(name)} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/**
 * Avatar + name. With `onOpen` the name is a button that opens the row
 * (underlined on hover); `href` makes it a link instead.
 */
export function AvatarName({
  name,
  onOpen,
  href,
  sub,
}: {
  name: string;
  onOpen?: () => void;
  href?: string;
  /** A second, smaller line (an email, a role). */
  sub?: ReactNode;
}) {
  const label = href ? (
    <a className="tgg-name-link" href={href}>
      {name}
    </a>
  ) : onOpen ? (
    <button type="button" className="tgg-name-link" onClick={onOpen}>
      {name}
    </button>
  ) : (
    <span className="tgg-name">{name}</span>
  );
  return (
    <span className="tgg-name-cell">
      <Avatar name={name} />
      {sub ? (
        <span className="tgg-name-lines">
          {label}
          <span className="tgg-name-sub">{sub}</span>
        </span>
      ) : (
        label
      )}
    </span>
  );
}
