/**
 * @talentgro/data-grid: the one table for every TalentGro product.
 *
 * Three layers, nothing forced:
 * - `DataGrid` (this entry): a ready grid that works with just `columns` + `rows`.
 * - `@talentgro/data-grid/parts`: the pieces, for a page that needs its own layout.
 * - `@talentgro/data-grid/headless`: `useDataGrid` and the TanStack table, for anything custom.
 *
 * Styles: load the `styles.css` export once (see README). Rules for every
 * table: README.md, "Rules for every table".
 *
 * @module @talentgro/data-grid
 */
export { DataGrid } from './data-grid.js';
export { AvatarName, Avatar, CheckboxCell, Dash, StatusBadge, TagsCell, type BadgeTone } from './cells.js';
export { ConfirmDialog } from './selection.js';
export { formatCount, formatRange, DEFAULT_LOCALE } from './format.js';
export { browserUrlAdapter, useUrlGridState, type UrlAdapter } from './use-url-grid-state.js';
export {
  DEFAULT_STATE,
  GRID_PAGE_SIZES,
  MAX_QUICK_FILTERS,
  makeState,
  type DateRangeValue,
  type FilterKind,
  type FilterOption,
  type FilterValue,
  type GridChange,
  type GridSort,
  type GridState,
  type SortDir,
} from './model.js';
export type {
  CellContext,
  ConfirmSpec,
  DataGridOptions,
  DataGridProps,
  GridBulkAction,
  GridColumn,
  GridErrorInfo,
  GridFilter,
  GridRowAction,
  GridSelection,
  KeysetPaging,
  SortChoice,
} from './types.js';
