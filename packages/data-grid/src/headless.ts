/**
 * Layer (c): the headless grid. `useDataGrid` returns the state, the actions
 * (sort, filters, pages, picking) and the raw TanStack Table v9 instance
 * (`grid.table`), for a board, cards only or any view of the same rows.
 *
 * @module @talentgro/data-grid/headless
 */
export {
  useDataGrid,
  useIsPhone,
  rowHeightOf,
  PHONE_QUERY,
  VIRTUAL_FROM,
  type DataGridApi,
  type GridFeatures,
} from './use-data-grid.js';
export { browserUrlAdapter, useUrlGridState, type UrlAdapter } from './use-url-grid-state.js';
export * from './model.js';
