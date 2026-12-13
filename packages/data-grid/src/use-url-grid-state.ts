'use client';
/**
 * Keeps a grid's state in the page's URL through any router. The grid never
 * imports a router: the app hands over a small adapter (read, write,
 * subscribe). `browserUrlAdapter()` is the ready one for sites without a
 * router (`history.pushState`). A TanStack Router or Next.js app writes its own
 * three-line adapter (README, "State in the URL").
 *
 * @module data-grid/use-url-grid-state
 */
import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { GridChange, GridState } from './model.js';
import { isNewHistoryEntry, readGridState, writeGridState, type GridUrlOptions } from './url.js';

/** How the hook reads and writes the URL's search part. */
export interface UrlAdapter {
  /** The current search params ("?page=2&q=priya" or "page=2&q=priya"). */
  read: () => string;
  /** Writes new params. `replace` true: no new history entry (typing in search). */
  write: (params: URLSearchParams, options: { replace: boolean }) => void;
  /** Calls back when the URL changes (Back, Forward, a link). Returns the unsubscribe. */
  subscribe: (onChange: () => void) => () => void;
}

const URL_EVENT = 'tg-grid-url-change';

/** The adapter for a page without a router: `history.pushState` / `replaceState` and `popstate`. */
export function browserUrlAdapter(): UrlAdapter {
  return {
    read: () => (typeof window === 'undefined' ? '' : window.location.search),
    write: (params, { replace }) => {
      const query = params.toString();
      const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
      if (replace) window.history.replaceState(window.history.state, '', url);
      else window.history.pushState(window.history.state, '', url);
      window.dispatchEvent(new Event(URL_EVENT));
    },
    subscribe: (onChange) => {
      window.addEventListener('popstate', onChange);
      window.addEventListener(URL_EVENT, onChange);
      return () => {
        window.removeEventListener('popstate', onChange);
        window.removeEventListener(URL_EVENT, onChange);
      };
    },
  };
}

/**
 * The grid state of the URL, and the setter to pass to `<DataGrid state onStateChange>`.
 * Page, sort, filter and size changes add a history entry; typing in search replaces it.
 */
export function useUrlGridState(
  adapter: UrlAdapter,
  options: GridUrlOptions = {},
): { state: GridState; onStateChange: (next: GridState, change: GridChange) => void } {
  const adapterRef = useRef(adapter);
  adapterRef.current = adapter;
  const subscribe = useCallback((onChange: () => void) => adapterRef.current.subscribe(onChange), []);
  const search = useSyncExternalStore(
    subscribe,
    () => adapterRef.current.read(),
    () => '',
  );
  // The options are constants of the page: compared by content, not identity.
  const optionsKey = JSON.stringify(options);
  const opts = useMemo(() => JSON.parse(optionsKey) as GridUrlOptions, [optionsKey]);
  const state = useMemo(() => readGridState(search, opts), [search, opts]);
  const onStateChange = useCallback(
    (next: GridState, change: GridChange) => {
      const current = readGridState(adapterRef.current.read(), opts);
      const params = writeGridState(adapterRef.current.read(), next, opts);
      adapterRef.current.write(params, { replace: !isNewHistoryEntry(current, next, change) });
    },
    [opts],
  );
  return { state, onStateChange };
}
