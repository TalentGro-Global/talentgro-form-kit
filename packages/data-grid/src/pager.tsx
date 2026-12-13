'use client';
/**
 * Pages under the table. Laptop: "Showing 1–25 of 6,245", the page size menu
 * and page numbers with gaps ("1 2 … 250"). Phone: "1–25 of 6,245" and "Page 1
 * of 250" between two 44 px arrows. Keyset lists (no total): Previous,
 * "Page 3", Next.
 *
 * @module data-grid/pager
 */
import { Select } from '@base-ui/react/select';
import { ArrowDown01Icon, ArrowLeft01Icon, ArrowRight01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import type { RowData } from '@tanstack/react-table';
import { GridIcon, useGridPortal } from './cells.js';
import { formatCount } from './format.js';
import { pageItems } from './model.js';
import type { DataGridApi } from './use-data-grid.js';

/** The page size menu ("25 per page"), a Base UI select, never a native one. */
export function PageSize({
  value,
  sizes,
  onChange,
  locale,
}: {
  value: number;
  sizes: readonly number[];
  onChange: (size: number) => void;
  locale?: string;
}) {
  const container = useGridPortal();
  const items = sizes.map((n) => ({ value: n, label: `${formatCount(n, locale)} per page` }));
  return (
    <Select.Root value={value} onValueChange={(next) => next !== null && onChange(next)} items={items}>
      <Select.Trigger className="tgg-select" aria-label="Rows per page">
        <Select.Value />
        <Select.Icon>
          <GridIcon icon={ArrowDown01Icon} size={14} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={container}>
        <Select.Positioner className="tgg-positioner tg-grid-layer" sideOffset={6} alignItemWithTrigger={false} side="top">
          <Select.Popup className="tgg-popup tgg-popup-narrow">
            <Select.List>
              {items.map((item) => (
                <Select.Item key={item.value} value={item.value} className="tgg-select-item">
                  <Select.ItemText>{item.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <GridIcon icon={Tick02Icon} size={14} />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

function Step({ dir, disabled, onClick }: { dir: 'prev' | 'next'; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className="tgg-page"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous page' : 'Next page'}
    >
      <GridIcon icon={dir === 'prev' ? ArrowLeft01Icon : ArrowRight01Icon} />
    </button>
  );
}

export function GridPager<Row extends RowData>({ grid }: { grid: DataGridApi<Row> }) {
  const { state, total, paged, keyset, count, phone, locale } = grid;
  if (grid.status !== 'ready' || !grid.pagination) return null;
  if (keyset) {
    const from = (state.page - 1) * state.pageSize + 1;
    const to = from + grid.rows.length - 1;
    return (
      <nav className="tgg-pager" aria-label={`Pages of ${grid.noun}`}>
        <span className="tgg-showing">
          {phone ? null : 'Showing '}
          <b>
            {count(from)}–{count(to)}
          </b>
          {total !== null ? (
            <>
              {' '}
              of <b>{count(total)}</b>
            </>
          ) : null}
        </span>
        <div className="tgg-pages">
          <Step dir="prev" disabled={!keyset.hasPrev || grid.fetching} onClick={keyset.onPrev} />
          <span className="tgg-page-of">Page {count(state.page)}</span>
          <Step dir="next" disabled={!keyset.hasNext || grid.fetching} onClick={keyset.onNext} />
        </div>
      </nav>
    );
  }
  if (!paged || !total) return null;
  const go = (page: number) => grid.setPage(Math.min(paged.pageCount, Math.max(1, page)));
  return (
    <nav className="tgg-pager" aria-label={`Pages of ${grid.noun}`}>
      <span className="tgg-showing">
        {phone ? null : 'Showing '}
        <b>
          {count(paged.from)}–{count(paged.to)}
        </b>{' '}
        of {phone ? count(total) : <b>{count(total)}</b>}
      </span>
      {!phone && grid.pageSizes.length > 1 ? (
        <PageSize value={state.pageSize} sizes={grid.pageSizes} onChange={grid.setPageSize} locale={locale} />
      ) : null}
      <div className="tgg-pages">
        <Step dir="prev" disabled={paged.page <= 1} onClick={() => go(paged.page - 1)} />
        {phone ? (
          <span className="tgg-page-of">
            Page {count(paged.page)} of {count(paged.pageCount)}
          </span>
        ) : (
          pageItems(paged.page, paged.pageCount).map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${String(index)}`} className="tgg-page-gap" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                type="button"
                key={item}
                className="tgg-page"
                aria-current={item === paged.page ? 'page' : undefined}
                aria-label={`Page ${count(item)}`}
                onClick={() => go(item)}
              >
                {count(item)}
              </button>
            ),
          )
        )}
        <Step dir="next" disabled={paged.page >= paged.pageCount} onClick={() => go(paged.page + 1)} />
      </div>
    </nav>
  );
}
