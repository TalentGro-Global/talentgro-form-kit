'use client';
/**
 * The table itself: sticky header, the 3-step sort button with its up/down
 * icon and `aria-sort`, the column header menu (Sort A to Z, Sort Z to A, Pin
 * to Left / Unpin), pinned left columns and the pinned Actions column with a
 * soft shadow while more columns hide behind them, thin soft borders on every
 * cell, virtual rows for long lists, skeleton rows while loading, and the
 * empty, no results and error messages.
 *
 * ARIA: the WAI-ARIA APG "table" pattern on a real <table>. Tab reaches the
 * controls; the arrow keys also move between them (up and down the same
 * column, left and right along the row).
 *
 * @module data-grid/table
 */
import { Menu } from '@base-ui/react/menu';
import {
  Alert02Icon,
  ArrowDown02Icon,
  ArrowUp02Icon,
  ArrowUpDownIcon,
  InboxIcon,
  MoreHorizontalIcon,
  MoreVerticalIcon,
  PinIcon,
  PinOffIcon,
  Tick02Icon,
  UserSearch01Icon,
} from '@hugeicons/core-free-icons';
import type { RowData } from '@tanstack/react-table';
import {
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { CheckboxCell, Dash, GridIcon, cn, useGridPortal } from './cells.js';
import { ariaSortOf, scrollEdges, type CellValue } from './model.js';
import type { GridColumn, GridRowAction } from './types.js';
import { ACTIONS_COLUMN, SELECT_COLUMN, type DataGridApi } from './use-data-grid.js';

// ------------------------------------------------------------------ messages

/** The message inside the table for empty, no results and error. */
export function GridMessage({
  kind,
  noun,
  title,
  search,
  error,
  onRetry,
  onClear,
  children,
}: {
  kind: 'empty' | 'no-results' | 'error';
  noun: string;
  title: string;
  search?: string;
  error?: string;
  onRetry?: () => void;
  onClear?: () => void;
  /** Empty: the app's own words and buttons instead of the default. */
  children?: ReactNode;
}) {
  if (kind === 'error') {
    return (
      <div className="tgg-msg" data-kind="error" role="alert">
        <span className="tgg-msg-icon">
          <GridIcon icon={Alert02Icon} size={22} />
        </span>
        <p className="tgg-msg-title">{title} did not load</p>
        <p>{error ?? 'Something went wrong.'} Your data is safe.</p>
        {onRetry ? (
          <button type="button" className="tgg-btn tgg-btn-primary" onClick={onRetry}>
            Try Again
          </button>
        ) : null}
      </div>
    );
  }
  if (kind === 'no-results') {
    return (
      <div className="tgg-msg" role="status">
        <span className="tgg-msg-icon">
          <GridIcon icon={UserSearch01Icon} size={22} />
        </span>
        <p className="tgg-msg-title">No matches{search ? ` for “${search}”` : ''}</p>
        <p>Check the spelling, or remove a filter.</p>
        {onClear ? (
          <button type="button" className="tgg-btn" onClick={onClear}>
            Clear Search and Filters
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="tgg-msg" role="status">
      {children ?? (
        <>
          <span className="tgg-msg-icon">
            <GridIcon icon={InboxIcon} size={22} />
          </span>
          <p className="tgg-msg-title">No {noun} yet</p>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ header parts

function SortButton({
  header,
  dir,
  onClick,
}: {
  header: string;
  dir: 'ascending' | 'descending' | 'none';
  onClick: () => void;
}) {
  return (
    <button type="button" className="tgg-th-sort" data-sorted={dir === 'none' ? undefined : dir} onClick={onClick}>
      <span className="tgg-th-label">{header}</span>
      <GridIcon
        className="tgg-sort-icon"
        size={14}
        icon={dir === 'ascending' ? ArrowUp02Icon : dir === 'descending' ? ArrowDown02Icon : ArrowUpDownIcon}
      />
    </button>
  );
}

function HeaderMenu<Row extends RowData>({ grid, column }: { grid: DataGridApi<Row>; column: GridColumn<Row> }) {
  const container = useGridPortal();
  const sortable = grid.canSort(column);
  const pinned = grid.pinnedKeys.includes(column.key);
  const sortTo = (dir: 'asc' | 'desc') => {
    const current = grid.state.sort;
    // Picking the sort that is on turns it off, so no Clear Sort row is needed.
    if (current?.key === column.key && current.dir === dir && !grid.sortRequired) grid.setSort(null);
    else grid.setSort({ key: column.key, dir });
  };
  const on = (dir: 'asc' | 'desc') => grid.state.sort?.key === column.key && grid.state.sort.dir === dir;
  return (
    <Menu.Root>
      <Menu.Trigger className="tgg-th-menu" aria-label={`${column.header} column options`}>
        <GridIcon icon={MoreVerticalIcon} size={14} />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner className="tgg-positioner tg-grid-layer" sideOffset={4} align="start">
          <Menu.Popup className="tgg-popup">
            {sortable ? (
              <>
                <Menu.Item className="tgg-menu-item" onClick={() => sortTo('asc')}>
                  <GridIcon icon={ArrowUp02Icon} />
                  Sort A to Z
                  {on('asc') ? <GridIcon className="tgg-menu-tick" icon={Tick02Icon} size={14} /> : null}
                </Menu.Item>
                <Menu.Item className="tgg-menu-item" onClick={() => sortTo('desc')}>
                  <GridIcon icon={ArrowDown02Icon} />
                  Sort Z to A
                  {on('desc') ? <GridIcon className="tgg-menu-tick" icon={Tick02Icon} size={14} /> : null}
                </Menu.Item>
                <div className="tgg-menu-sep" />
              </>
            ) : null}
            <Menu.Item className="tgg-menu-item" onClick={() => grid.pinColumn(column.key, !pinned)}>
              <GridIcon icon={pinned ? PinOffIcon : PinIcon} />
              {pinned ? 'Unpin' : 'Pin to Left'}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function RowMenu<Row>({
  row,
  label,
  actions,
  onAction,
}: {
  row: Row;
  label: string;
  actions: readonly GridRowAction<Row>[];
  onAction: (action: GridRowAction<Row>, row: Row) => void;
}) {
  const container = useGridPortal();
  const shown = actions.filter((action) => !action.hidden?.(row));
  if (shown.length === 0) return null;
  return (
    <Menu.Root>
      <Menu.Trigger className="tgg-row-menu" aria-label={`Actions for ${label}`}>
        <GridIcon icon={MoreHorizontalIcon} size={18} />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner className="tgg-positioner tg-grid-layer" sideOffset={4} align="end">
          <Menu.Popup className="tgg-popup">
            {shown.map((action, index) => (
              <div key={action.key}>
                {action.tone === 'danger' && index > 0 ? <div className="tgg-menu-sep" /> : null}
                <Menu.Item
                  className="tgg-menu-item"
                  data-tone={action.tone === 'danger' ? 'danger' : undefined}
                  onClick={() => onAction(action, row)}
                >
                  {action.icon}
                  {action.label}
                </Menu.Item>
              </div>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

// ------------------------------------------------------------------ keyboard

const FOCUSABLE = 'input, button, a[href], [tabindex]:not([tabindex="-1"])';

/** Arrow keys between the controls of the table body (APG table pattern, extended). */
function moveFocus(event: KeyboardEvent<HTMLTableSectionElement>) {
  const { key } = event;
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) return;
  const target = event.target as HTMLElement;
  if (target.closest('[role="menu"]')) return;
  const cell = target.closest('td');
  const row = cell?.parentElement as HTMLTableRowElement | null | undefined;
  if (!cell || !row) return;
  const focusIn = (td: Element | null | undefined) => {
    const el = td?.querySelector<HTMLElement>(FOCUSABLE);
    if (el) {
      event.preventDefault();
      el.focus();
      return true;
    }
    return false;
  };
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    let next = (key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling) as HTMLTableRowElement | null;
    while (next) {
      if (focusIn(next.cells[cell.cellIndex])) return;
      next = (key === 'ArrowUp' ? next.previousElementSibling : next.nextElementSibling) as HTMLTableRowElement | null;
    }
    return;
  }
  let index = cell.cellIndex + (key === 'ArrowLeft' ? -1 : 1);
  while (index >= 0 && index < row.cells.length) {
    if (focusIn(row.cells[index])) return;
    index += key === 'ArrowLeft' ? -1 : 1;
  }
}

// ------------------------------------------------------------------ skeleton

const BONES = ['72%', '54%', '86%', '63%', '47%', '78%'];

// ------------------------------------------------------------------ the table

function defaultCell<Row>(column: GridColumn<Row>, row: Row): ReactNode {
  const value = column.value?.(row);
  if (Array.isArray(value)) return value.length ? value.join(', ') : <Dash />;
  const v = value as CellValue;
  if (v === null || v === undefined || v === '') return <Dash />;
  if (v instanceof Date) return v.toLocaleDateString('en-IN');
  return String(v);
}

export function GridTable<Row extends RowData>({
  grid,
  onRowAction,
  skeletonRows = 12,
}: {
  grid: DataGridApi<Row>;
  /** Runs a row action (the grid asks first when it has `confirm`). */
  onRowAction?: (action: GridRowAction<Row>, row: Row) => void;
  skeletonRows?: number;
}) {
  const { columns, offsets, lastPinnedKey, rows, status } = grid;
  const [edges, setEdges] = useState({ left: false, right: false });
  const scroller = grid.scrollRef;

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => {
      const next = scrollEdges(element.scrollLeft, element.scrollWidth, element.clientWidth);
      setEdges((current) => (current.left === next.left && current.right === next.right ? current : next));
    };
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      element.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [scroller, grid.tableWidth]);

  const hasActions = grid.rowActions.length > 0;
  const cellProps = (key: string, extra?: string) => {
    const offset = offsets[key];
    return {
      className: cn(
        extra,
        offset && 'tgg-pin',
        key === lastPinnedKey && 'tgg-pin-start',
        key === ACTIONS_COLUMN && 'tgg-pin-end',
      ),
      style: offset as CSSProperties | undefined,
    };
  };
  const rowName = (row: Row, index: number) => grid.rowLabel?.(row) ?? `row ${String(index + 1)}`;

  const items = grid.virtualOn ? grid.virtualizer.getVirtualItems() : null;
  const padTop = items?.[0]?.start ?? 0;
  const padBottom = items ? grid.virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0) : 0;
  const colCount = columns.length + (grid.selectable ? 1 : 0) + (hasActions ? 1 : 0);

  const renderRow = (index: number) => {
    const tanRow = rows[index];
    if (!tanRow) return null;
    const row = tanRow.original;
    const key = tanRow.id;
    const selected = grid.isSelected(key);
    return (
      <tr
        key={key}
        data-selected={selected || undefined}
        aria-selected={grid.selectable ? selected : undefined}
        onClick={
          grid.onRowOpen
            ? (event: MouseEvent<HTMLTableRowElement>) => {
                if ((event.target as HTMLElement).closest('a, button, input, label, [role="menuitem"]')) return;
                grid.onRowOpen?.(row);
              }
            : undefined
        }
        data-clickable={grid.onRowOpen ? '' : undefined}
      >
        {grid.selectable ? (
          <td {...cellProps(SELECT_COLUMN, 'tgg-col-select')}>
            <CheckboxCell
              checked={selected}
              onToggle={(shift) => grid.toggleRow(key, shift)}
              label={`Select ${rowName(row, index)}`}
            />
          </td>
        ) : null}
        {columns.map((column) => (
          <td key={column.key} {...cellProps(column.key)} data-numeric={column.numeric || undefined}>
            {column.cell ? column.cell(row, { rowIndex: index, selected, phone: grid.phone }) : defaultCell(column, row)}
          </td>
        ))}
        {hasActions ? (
          <td {...cellProps(ACTIONS_COLUMN, 'tgg-col-actions')}>
            <RowMenu
              row={row}
              label={rowName(row, index)}
              actions={grid.rowActions}
              onAction={(action, r) => (onRowAction ? onRowAction(action, r) : action.onRun(r))}
            />
          </td>
        ) : null}
      </tr>
    );
  };

  let body: ReactNode = null;
  if (status === 'loading') {
    body = Array.from({ length: skeletonRows }, (_, index) => (
      <tr key={`skeleton-${String(index)}`} aria-hidden="true" className="tgg-skeleton-row">
        {grid.selectable ? (
          <td {...cellProps(SELECT_COLUMN, 'tgg-col-select')}>
            <span className="tgg-cb-cell">
              <span className="tgg-bone tgg-bone-box" />
            </span>
          </td>
        ) : null}
        {columns.map((column, columnIndex) => (
          <td key={column.key} {...cellProps(column.key)}>
            <span className="tgg-bone" style={{ width: BONES[(index + columnIndex) % BONES.length] }} />
          </td>
        ))}
        {hasActions ? (
          <td {...cellProps(ACTIONS_COLUMN, 'tgg-col-actions')}>
            <span className="tgg-bone tgg-bone-dot" />
          </td>
        ) : null}
      </tr>
    ));
  } else if (status === 'ready') {
    body = items ? (
      <>
        {padTop > 0 ? (
          <tr className="tgg-spacer" aria-hidden="true">
            <td colSpan={colCount} style={{ height: padTop }} />
          </tr>
        ) : null}
        {items.map((item) => renderRow(item.index))}
        {padBottom > 0 ? (
          <tr className="tgg-spacer" aria-hidden="true">
            <td colSpan={colCount} style={{ height: padBottom }} />
          </tr>
        ) : null}
      </>
    ) : (
      rows.map((_, index) => renderRow(index))
    );
  }

  const message =
    status === 'error' || status === 'empty' || status === 'no-results' ? (
      <GridMessage
        kind={status}
        noun={grid.noun}
        title={grid.title}
        search={grid.state.search}
        error={grid.error?.message}
        onRetry={grid.error?.onRetry}
        onClear={grid.clearSearchAndFilters}
      >
        {status === 'empty' ? grid.empty : undefined}
      </GridMessage>
    ) : null;

  return (
    <div className="tgg-table-card">
      {grid.fetching && status === 'ready' ? <div className="tgg-progress" aria-hidden="true" /> : null}
      <div
        ref={scroller}
        className="tgg-scroll"
        data-scrolled={edges.left || undefined}
        data-more={edges.right || undefined}
        // While columns hide off screen, the keyboard must reach and scroll them (WCAG 2.1.1).
        tabIndex={edges.left || edges.right ? 0 : undefined}
        role={edges.left || edges.right ? 'region' : undefined}
        aria-label={edges.left || edges.right ? `${grid.title}, scrolls sideways` : undefined}
      >
        <table
          className="tgg-table"
          data-fetching={grid.fetching || undefined}
          style={{ width: `max(100%, ${String(grid.tableWidth)}px)` }}
          aria-label={grid.title}
          aria-busy={status === 'loading' || grid.fetching || undefined}
          aria-rowcount={grid.virtualOn && grid.total !== null ? grid.total + 1 : undefined}
        >
          <colgroup>
            {grid.selectable ? <col style={{ width: grid.selectWidth }} /> : null}
            {columns.map((column) => (
              <col key={column.key} style={{ width: grid.widthOf(column) }} />
            ))}
            {hasActions ? <col style={{ width: grid.actionsWidth }} /> : null}
          </colgroup>
          <thead>
            <tr>
              {grid.selectable ? (
                <th scope="col" {...cellProps(SELECT_COLUMN, 'tgg-col-select')}>
                  {status === 'ready' ? (
                    <CheckboxCell
                      checked={grid.pageState === 'all'}
                      indeterminate={grid.pageState === 'some'}
                      onToggle={() => grid.togglePage()}
                      label={`Select all ${grid.noun} on this page`}
                    />
                  ) : (
                    <span className="tgg-sr">Select</span>
                  )}
                </th>
              ) : null}
              {columns.map((column) => {
                const sortable = grid.canSort(column);
                const dir = ariaSortOf(grid.state.sort, column.key);
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={sortable ? dir : undefined}
                    data-numeric={column.numeric || undefined}
                    {...cellProps(column.key)}
                  >
                    <div className="tgg-th">
                      {sortable ? (
                        <SortButton header={column.header} dir={dir} onClick={() => grid.toggleSort(column)} />
                      ) : column.header ? (
                        <span className="tgg-th-label">{column.header}</span>
                      ) : (
                        <span className="tgg-sr">{column.key}</span>
                      )}
                      {grid.headerMenu && column.header ? <HeaderMenu grid={grid} column={column} /> : null}
                    </div>
                  </th>
                );
              })}
              {hasActions ? (
                <th scope="col" {...cellProps(ACTIONS_COLUMN, 'tgg-col-actions')}>
                  <span className="tgg-sr">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody onKeyDown={moveFocus}>{body}</tbody>
        </table>
        {message}
      </div>
    </div>
  );
}
