'use client';
/**
 * The floating selection bar at the bottom of the table (never a strip at the
 * top): "3 selected · Add Tag · Export · Delete · Clear", with "Select All
 * 6,245" once the whole page is picked. On a phone the words are short ("Tag")
 * and everything, the close button included, fits at 390 px. Also the confirm
 * dialog every Delete goes through.
 *
 * @module data-grid/selection
 */
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import type { RowData } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import { GridIcon, useGridPortal } from './cells.js';
import type { GridBulkAction } from './types.js';
import type { DataGridApi } from './use-data-grid.js';

export function SelectionBar<Row extends RowData>({
  grid,
  actions,
  onAction,
}: {
  grid: DataGridApi<Row>;
  actions: readonly GridBulkAction[];
  /** Runs an action (the grid asks first when the action has `confirm`). */
  onAction: (action: GridBulkAction) => void;
}) {
  const n = grid.selectedCount;
  if (!grid.selectable || n === 0) return null;
  return (
    <div className="tgg-selbar tg-grid-layer-inline" role="toolbar" aria-label="Actions for the picked rows">
      <span className="tgg-sel-count">
        <span className="tgg-count">{grid.count(n)}</span>
        selected
      </span>
      {grid.canSelectAllMatching && !grid.phone ? (
        <button type="button" className="tgg-link" onClick={grid.selectAllMatching}>
          Select All {grid.count(grid.total ?? 0)}
        </button>
      ) : null}
      {actions.length ? <span className="tgg-sel-sep" aria-hidden="true" /> : null}
      {actions.map((action) => (
        <button
          type="button"
          key={action.key}
          className="tgg-btn tgg-btn-ghost"
          data-tone={action.tone === 'danger' ? 'danger' : undefined}
          aria-label={action.label}
          onClick={() => onAction(action)}
        >
          {action.icon && !grid.phone ? (
            <span className="tgg-sel-icon" aria-hidden="true">
              {action.icon}
            </span>
          ) : null}
          <span className="tgg-sel-word">{grid.phone ? (action.shortLabel ?? action.label) : action.label}</span>
        </button>
      ))}
      <span className="tgg-sel-sep" aria-hidden="true" />
      <button
        type="button"
        className="tgg-btn tgg-btn-ghost tgg-sel-clear"
        onClick={grid.clearSelection}
        aria-label="Clear selection"
      >
        {grid.phone ? <GridIcon icon={Cancel01Icon} /> : 'Clear'}
      </button>
    </div>
  );
}

/** "Are you sure?" before a Delete. Red confirm button, Cancel takes the focus first. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  onConfirm,
  tone = 'danger',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  tone?: 'danger' | 'default';
}) {
  const container = useGridPortal();
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Backdrop className="tgg-backdrop tgg-backdrop-over tg-grid-layer" />
        <AlertDialog.Popup className="tgg-dialog tg-grid-layer">
          <AlertDialog.Title className="tgg-dialog-title">{title}</AlertDialog.Title>
          {body ? <AlertDialog.Description className="tgg-dialog-body">{body}</AlertDialog.Description> : null}
          <div className="tgg-dialog-row">
            <AlertDialog.Close className="tgg-btn">Cancel</AlertDialog.Close>
            <button
              type="button"
              className={tone === 'danger' ? 'tgg-btn tgg-btn-danger' : 'tgg-btn tgg-btn-primary'}
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
