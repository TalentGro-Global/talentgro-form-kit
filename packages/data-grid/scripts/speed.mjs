// Speed check: 1,00,000 made-up rows in memory, one long list (virtual rows),
// in a real Chromium. Measures the first paint of rows, a sort click, a search,
// and the frame times while scrolling from top to bottom.
//
//   pnpm demo:build && pnpm speed
//
// Numbers depend on the machine: the README says which machine gave them.
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROWS = Number(process.env.ROWS ?? 100000);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'demo', 'dist');
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Build the demo first: pnpm demo:build');
  process.exit(1);
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const file = path.join(dist, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(dist) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(60000);
const ms = (n) => `${n.toFixed(0)} ms`;
const firstName = () => page.locator('tbody tr:not(.tgg-spacer)').first().locator('td').nth(1).innerText();

const started = Date.now();
await page.goto(`${base}?rows=${ROWS}&pages=0`);
await page.locator('tbody tr:not(.tgg-spacer)').first().waitFor();
const loadMs = Date.now() - started;
const domRows = await page.locator('tbody tr:not(.tgg-spacer)').count();

/** Clicks, then waits until the first row's name changes; returns the time in the page. */
async function timeUntilChange(action) {
  const before = await firstName();
  const t0 = await page.evaluate(() => performance.now());
  await action();
  await page.waitForFunction(
    (old) => document.querySelector('tbody tr:not(.tgg-spacer) td:nth-child(2)')?.textContent !== old,
    before,
    { polling: 'raf' },
  );
  return (await page.evaluate(() => performance.now())) - t0;
}

const sortButton = page.getByRole('columnheader', { name: /^Name/ }).locator('.tgg-th-sort');
const sortAsc = await timeUntilChange(() => sortButton.click());
const firstAfterSort = await firstName();
const sortDesc = await timeUntilChange(() => sortButton.click());

// Scroll from top to bottom in 40 steps, one per frame, and record every frame time.
const scroll = await page.evaluate(async () => {
  const box = document.querySelector('.tgg-scroll');
  box.scrollTop = 0;
  const frames = [];
  let last = performance.now();
  const steps = 40;
  for (let i = 1; i <= steps; i += 1) {
    box.scrollTop = (box.scrollHeight * i) / steps;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.sort((a, b) => a - b);
  return {
    median: frames[Math.floor(frames.length / 2)],
    p95: frames[Math.floor(frames.length * 0.95)],
    worst: frames[frames.length - 1],
    rowsInDom: document.querySelectorAll('tbody tr:not(.tgg-spacer)').length,
  };
});

const search = page.getByRole('searchbox');
// Search all 1,00,000 rows for a word that matches none; done when "No matches" shows.
const s0 = await page.evaluate(() => performance.now());
await search.fill('zz-no-such-name');
await page.locator('.tgg-msg').waitFor();
const searchMs = (await page.evaluate(() => performance.now())) - s0;

console.log(`Rows in memory: ${ROWS.toLocaleString('en-IN')}`);
console.log(`Open the page to first rows: ${ms(loadMs)} (includes making the made-up rows)`);
console.log(`Rows in the page at once: ${domRows} (after scrolling: ${scroll.rowsInDom})`);
console.log(`Sort Name A to Z: ${ms(sortAsc)} (first row after: ${firstAfterSort.trim().split(/\s*\n\s*/).pop()}); Z to A: ${ms(sortDesc)}`);
console.log(`Scroll top to bottom, 2 frames a step: median ${ms(scroll.median)}, 95th ${ms(scroll.p95)}, worst ${ms(scroll.worst)}`);
console.log(`Search with no match, to "No matches" on screen (includes the 120 ms typing wait): ${ms(searchMs)}`);

await browser.close();
server.close();
