/**
 * Layer (b): the grid's parts, for a page that needs its own layout. Make the
 * grid with `useDataGrid(options)` and pass it to each part:
 *
 *   const grid = useDataGrid({ title, columns, rows, rowKey });
 *   <GridTable grid={grid} /> <GridPager grid={grid} />
 *
 * @module @talentgro/data-grid/parts
 */
export { useDataGrid, useIsPhone, type DataGridApi } from './use-data-grid.js';
export { GridTable, GridMessage } from './table.js';
export { GridPager, PageSize } from './pager.js';
export { SelectionBar, ConfirmDialog } from './selection.js';
export { SearchBox, QuickFilter, FilterButton, FilterChips, FilterSheet, rangeLabel } from './filters.js';
export { AvatarName, Avatar, CheckboxCell, Dash, GridIcon, StatusBadge, TagsCell, cn } from './cells.js';
