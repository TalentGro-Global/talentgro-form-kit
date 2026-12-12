/**
 * Form Kit class names (owner-approved round 16, "Crisp White", 11 Dec 2026).
 * Colours are the `--fk-*` tokens in `src/app/form-kit.css`. One place, so
 * every form on talentg.io looks the same.
 *
 * Sizes from the kit: boxes and buttons 44 px, text in boxes 16 px (no phone
 * zoom), labels 14 px above the box, heading 20 px, weight never above 500,
 * space inside a form 32 px on a laptop and 20 px on a phone.
 *
 * @module components/form-kit/kit-styles
 */

/** The white card. Padding comes from `--fk-pad` (20 px phone, 32 px laptop). */
export const KIT_CARD =
  "relative w-full rounded-2xl bg-[var(--fk-panel)] font-body text-[var(--fk-tx)] shadow-[var(--fk-shadow-card)]";

export const KIT_PAD_X = "px-[var(--fk-pad)]";

/** 20 px heading, one line, weight 500. */
export const KIT_HEADING = "text-xl leading-[1.35] font-medium tracking-[-0.01em] text-[var(--fk-tx)] outline-none";

export const KIT_LABEL = "text-sm leading-[1.2] font-medium text-[var(--fk-lab)]";

/** A box's border and shadow; focus and error states below. */
export const KIT_BOX =
  "relative flex h-11 items-center rounded-[10px] border border-[var(--fk-line)] bg-[var(--fk-field)] shadow-[var(--fk-shadow-box)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--fk-tx3)]";

export const KIT_BOX_FOCUS =
  "focus-within:border-[var(--fk-or)] focus-within:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)] focus-within:hover:border-[var(--fk-or)]";

export const KIT_BOX_BAD =
  "border-[var(--fk-rd)] shadow-[0_0_0_4px_rgba(240,68,56,0.12)] hover:border-[var(--fk-rd)] focus-within:border-[var(--fk-rd)] focus-within:hover:border-[var(--fk-rd)] focus-within:shadow-[0_0_0_4px_rgba(240,68,56,0.12)]";

/** The input inside a box. */
export const KIT_INPUT = "fk-input h-full w-full min-w-0 rounded-[10px] bg-transparent px-3.5 text-base text-[var(--fk-tx)] outline-none";

/** Whole box classes for a native input or select used on its own. */
export const KIT_FIELD = `${KIT_BOX} ${KIT_BOX_FOCUS} fk-input w-full px-3.5 text-base text-[var(--fk-tx)] outline-none focus:border-[var(--fk-or)] focus:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_0_0_4px_rgba(239,72,7,0.14)]`;

export const KIT_MSG = "mt-1.5 flex items-start gap-1.5 text-sm text-[var(--fk-rd-ink)]";

/** Short grey note under a box (a blocked key). */
export const KIT_NOTE = "mt-1.5 text-sm text-[var(--fk-tx2)]";

/** Space between fields. */
export const KIT_FIELD_GAP = "mb-[18px] last:mb-0";

/** Full-bleed thin line across the card. */
export const KIT_RULE = "h-px border-0 bg-[var(--fk-rule)] mx-[calc(-1*var(--fk-pad))]";

/** The orange pill. `aria-disabled` makes it faded with no hover. */
export const KIT_BUTTON =
  "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--fk-or)] bg-[var(--fk-or)] px-6 text-base font-medium text-white transition-[background-color,border-color,transform] duration-150 hover:border-[var(--fk-or-hover)] hover:bg-[var(--fk-or-hover)] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--fk-or)] aria-disabled:border-[var(--fk-or-off)] aria-disabled:bg-[var(--fk-or-off)] aria-disabled:hover:border-[var(--fk-or-off)] aria-disabled:hover:bg-[var(--fk-or-off)] aria-disabled:active:translate-y-0 aria-busy:cursor-progress";

/** Quiet grey Back with an arrow. */
export const KIT_BACK =
  "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl pr-3.5 pl-2 text-base font-medium text-[var(--fk-tx2)] transition-colors duration-150 hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]";

/** "Chosen" across the kit: orange tint, never a dark fill. */
export const KIT_PICKED = "border-[var(--fk-or)] bg-[var(--fk-or-tint)]";

/** Menus and pop-ups (open above everything). */
export const KIT_MENU =
  "fk-menu z-[1000] rounded-xl border border-[var(--fk-rule)] bg-[var(--fk-panel)] font-body text-[var(--fk-tx)] shadow-[var(--fk-shadow-menu)] outline-none";

/** Consent line: small and grey. */
export const KIT_CONSENT = "text-center text-[13px] leading-normal text-[var(--fk-tx3)]";

/** Quiet outline pill (Download Again, Try again). */
export const KIT_SECONDARY_BUTTON =
  "mt-2 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--fk-line)] bg-[var(--fk-field)] px-5 text-base font-medium text-[var(--fk-tx)] transition-[background-color,border-color] duration-150 hover:border-[var(--fk-tx3)] hover:bg-[var(--fk-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fk-or)]";

/** Pop-up shell: the dialog is the card. A sheet from the bottom on phones, centred on laptops. */
export const KIT_DIALOG_CLASS =
  "max-h-[92dvh] gap-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-2xl bg-[var(--fk-panel)] p-0 text-base shadow-[var(--fk-shadow-card)] ring-0 sm:max-w-[448px] max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] max-sm:data-open:slide-in-from-bottom-10 max-sm:data-open:zoom-in-100";
