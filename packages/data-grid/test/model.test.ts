import { formatCount, formatRange, initials } from '../src/format.js';
import { defaultFilterMatch, nextSort, pageItems, pageOf, countActiveFilters, csvCell } from '../src/model.js';

describe('sort cycle (3 states)', () => {
  it('goes A to Z, Z to A, then off', () => {
    const first = nextSort(null, 'name');
    expect(first).toEqual({ key: 'name', dir: 'asc' });
    const second = nextSort(first, 'name');
    expect(second).toEqual({ key: 'name', dir: 'desc' });
    expect(nextSort(second, 'name')).toBeNull();
  });
  it('starts newest first for a "desc" column and restarts on another column', () => {
    expect(nextSort(null, 'lastActivity', 'desc')).toEqual({ key: 'lastActivity', dir: 'desc' });
    expect(nextSort({ key: 'name', dir: 'desc' }, 'city')).toEqual({ key: 'city', dir: 'asc' });
  });
  it('never turns off when the list must stay sorted', () => {
    expect(nextSort({ key: 'name', dir: 'desc' }, 'name', 'asc', true)).toEqual({ key: 'name', dir: 'asc' });
  });
});

describe('number format', () => {
  it('uses Indian grouping by default', () => {
    expect(formatCount(6245)).toBe('6,245');
    expect(formatCount(100000)).toBe('1,00,000');
    expect(formatRange(1, 25)).toBe('1–25');
  });
  it('follows the locale option', () => {
    expect(formatCount(100000, 'en-US')).toBe('100,000');
  });
  it('makes initials', () => {
    expect(initials('Aadhya  Agarwal')).toBe('AA');
  });
});

describe('pages', () => {
  it('keeps the page inside the range and counts from-to', () => {
    expect(pageOf(6245, 1, 25)).toEqual({ page: 1, pageCount: 250, from: 1, to: 25 });
    expect(pageOf(60, 9, 25)).toEqual({ page: 3, pageCount: 3, from: 51, to: 60 });
    expect(pageOf(0, 1, 25)).toEqual({ page: 1, pageCount: 1, from: 0, to: 0 });
  });
  it('shows first, last and neighbours with gaps', () => {
    expect(pageItems(1, 250)).toEqual([1, 2, 'gap', 250]);
    expect(pageItems(5, 250)).toEqual([1, 'gap', 4, 5, 6, 'gap', 250]);
    expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('filters', () => {
  it('matches lists, single values and date ranges', () => {
    expect(defaultFilterMatch('Lead', ['Lead', 'Customer'])).toBe(true);
    expect(defaultFilterMatch('Qualified', ['Lead'])).toBe(false);
    expect(defaultFilterMatch(['Alumni', 'MBA'], ['MBA'])).toBe(true);
    expect(defaultFilterMatch('Pune', 'Pune')).toBe(true);
    const day = Date.UTC(2026, 11, 10);
    expect(defaultFilterMatch(day, { from: '2026-12-01', to: '2026-12-10' })).toBe(true);
    expect(defaultFilterMatch(day, { from: '2026-12-11' })).toBe(false);
  });
  it('counts only filters that are on', () => {
    expect(countActiveFilters({ a: [], b: ['x'], c: '', d: { preset: '30d' } })).toBe(2);
  });
  it('makes formulas inert in CSV', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('a,b')).toBe('"a,b"');
  });
});
