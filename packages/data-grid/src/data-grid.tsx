'use client';
/**
 * The ready grid, layer (a): `useDataGrid` + the parts in the house layout of
 * design F (owner pick, 13 Dec 2026).
 *
 * Laptop top bar: title + count, Search, at most 2 quick filters, Filter (with
 * its count), then the app's buttons on the right. Under it, only while sheet
 * filters are on, one slim line of chips with Clear All. Phone: line 1 is the
 * title + count + the app's buttons, line 2 is Search and Filter; no quick
 * filter and no chips line, and "Sort By" is the first section of the sheet.
 *
 * Owner rules kept here: no Columns button, no row-height switch, no column
 * show/hide on screen (code options only); compact rows; the whole checkbox
 * cell ticks the row; the selection bar floats at the bottom.
 *
 * @module data-grid/data-grid
 */
import type { RowData } from '@tanstack/react-table';
import { useState } from 'react';
import { cn, GridPortalContext } from './cells.js';
import { FilterButton, FilterChips, FilterSheet, QuickFilter, SearchBox } from './filters.js';
import { GridPager } from './pager.js';
import { ConfirmDialog, SelectionBar } from './selection.js';
import { GridTable } from './table.js';
import type { ConfirmSpec, DataGridProps, GridBulkAction, GridRowAction } from './types.js';
import { useDataGrid } from './use-data-grid.js';

interface PendingConfirm {
  spec: ConfirmSpec;
  run: () => void;
}

export function DataGrid<Row extends RowData>(props: DataGridProps<Row>) {
  const { actions, titleHidden = false, titleAs: Title = 'h2', height = 'fill', className, bulkActions = [] } = props;
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const grid = useDataGrid(props);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const runBulk = (action: GridBulkAction) => {
    const run = () => action.onRun(grid.selection, grid.state);
    const spec = typeof action.confirm === 'function' ? action.confirm(grid.selectedCount) : action.confirm;
    if (spec) setPending({ spec, run });
    else run();
  };
  const runRow = (action: GridRowAction<Row>, row: Row) => {
    const run = () => action.onRun(row);
    const spec = typeof action.confirm === 'function' ? action.confirm(row) : action.confirm;
    if (spec) setPending({ spec, run });
    else run();
  };

  const searchSettings = grid.searchSettings;
  const searchBox = grid.search ? (
    <SearchBox
      value={grid.searchInput}
      onChange={grid.setSearchInput}
      placeholder={searchSettings.placeholder ?? `Search ${grid.noun}`}
      label={searchSettings.label}
    />
  ) : null;
  const hasFilterButton = grid.sheetFilters.length > 0 || (grid.phone && grid.sortChoices.length > 0);
  const filterButton = hasFilterButton ? (
    <FilterButton count={grid.phone ? grid.activeFilterCount : grid.sheetCount} onClick={() => setSheetOpen(true)} />
  ) : null;
  const appActions = typeof actions === 'function' ? actions({ phone: grid.phone }) : actions;
  const showCount = grid.total !== null && (grid.status === 'ready' || grid.status === 'no-results');
  const selecting = grid.selectable && grid.selectedCount > 0;

  return (
    <GridPortalContext.Provider value={root}>
    <section
      ref={setRoot}
      className={cn('tg-grid', className)}
      data-density={grid.density}
      data-phone={grid.phone || undefined}
      data-selecting={selecting || undefined}
      style={typeof height === 'number' ? { height } : undefined}
      aria-label={grid.title}
    >
      <header className="tgg-topbar">
        <Title className={titleHidden ? 'tgg-sr' : 'tgg-title'}>
          {grid.title}
          {showCount && !titleHidden ? <span className="tgg-title-count">{grid.count(grid.total ?? 0)}</span> : null}
        </Title>
        {!grid.phone ? (
          <>
            {searchBox}
            {grid.quickFilters.map((filter) => (
              <QuickFilter
                key={filter.key}
                filter={filter}
                value={grid.state.filters[filter.key]}
                onChange={(value) => grid.setFilter(filter.key, value)}
              />
            ))}
            {filterButton}
          </>
        ) : null}
        <span className="tgg-spacer-flex" />
        {appActions ? <div className="tgg-actions">{appActions}</div> : null}
      </header>
      {grid.phone && (searchBox || filterButton) ? (
        <div className="tgg-phone-tools">
          {searchBox}
          {filterButton}
        </div>
      ) : null}
      {!grid.phone && grid.sheetCount > 0 ? <FilterChips grid={grid} /> : null}

      <div className="tgg-frame">
        <GridTable grid={grid} onRowAction={runRow} skeletonRows={grid.phone ? 13 : 14} />
        <GridPager grid={grid} />
        <SelectionBar grid={grid} actions={bulkActions} onAction={runBulk} />
      </div>

      {hasFilterButton ? <FilterSheet grid={grid} open={sheetOpen} onOpenChange={setSheetOpen} /> : null}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending?.spec.title ?? ''}
        body={pending?.spec.body}
        confirmLabel={pending?.spec.confirmLabel ?? 'Confirm'}
        onConfirm={() => pending?.run()}
      />
      <div className="tgg-sr" aria-live="polite" aria-atomic="true">
        {grid.announcement}
      </div>
    </section>
    </GridPortalContext.Provider>
  );
}
