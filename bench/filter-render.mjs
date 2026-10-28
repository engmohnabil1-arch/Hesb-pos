// Measures the inventory/POS product-list hot path at 10k products:
//   BEFORE: filter runs on EVERY render (search keystroke = 1 render each) and
//           all matching rows are rendered (up to 10k rows).
//   AFTER:  filter is memoized (once per search/category change) and only
//           100 rows are rendered ("عرض المزيد (+200)" window).
//
// The filter predicate is copied VERBATIM from InventoryView.tsx.
// Row rendering uses react-dom/server renderToString as a DOM-cost proxy
// (real DOM + layout + hydration in the browser costs noticeably more).
//
// Run: tsx bench/filter-render.mjs

import { performance } from 'node:perf_hooks';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { makeProducts } from './data.mjs';

const products = makeProducts(10000);
const categoryFilter = 'all';

// ---- Verbatim from InventoryView.tsx filteredProducts ----
function filterProducts(products, searchQuery, categoryFilter) {
  return products.filter((p) => {
    const matchesSearch =
      p.nameEg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.nameAr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.barcode.includes(searchQuery);

    if (categoryFilter === 'all') return matchesSearch;
    if (categoryFilter === 'drinks') {
      return matchesSearch && (p.category === 'espresso_drinks' || p.category === 'cold_signature');
    }
    return matchesSearch && p.category === categoryFilter;
  });
}

// ---- Row markup approximating the inventory table cells ----
const row = (p) =>
  h('tr', { key: p.id },
    h('td', null, p.nameEg),
    h('td', null, p.sku),
    h('td', null, p.category),
    h('td', null, String(p.stock)),
    h('td', null, String(p.price)));
const tbody = (rows) => h('table', null, h('tbody', null, rows.map(row)));

const time = (fn) => { const t0 = performance.now(); const r = fn(); return [performance.now() - t0, r]; };

// Realistic search session: typing the query prefix by prefix.
// Early keystrokes ('منتج', 'منتج ع'...) match THOUSANDS of the 10k products.
const FULL_QUERY = 'منتج عربي رقم 1234';
const prefixes = [];
for (let i = 1; i <= 60; i++) prefixes.push(FULL_QUERY.slice(0, Math.min(i, FULL_QUERY.length)));

// ---- BEFORE: filter + full render per keystroke ----
let beforeMs = 0;
let matched = [];
for (const q of prefixes) {
  const [fMs, res] = time(() => filterProducts(products, q, categoryFilter));
  const [rMs] = time(() => renderToString(tbody(res)));
  beforeMs += fMs + rMs;
  matched = res;
}

// AFTER: memoized filter (once) + 100-row window per keystroke
const [memoFilterMs] = time(() => filterProducts(products, FULL_QUERY, categoryFilter));
const window100 = filterProducts(products, FULL_QUERY, categoryFilter).slice(0, 100);
const [row100Ms] = time(() => renderToString(tbody(window100)));
const afterMs = memoFilterMs + row100Ms * prefixes.length;

// Full-mount cost: the inventory page rendered EVERY product once before the fix.
const [mountFullMs] = time(() => renderToString(tbody(products)));
const [mountWindowMs] = time(() => renderToString(tbody(products.slice(0, 100))));

// How many rows a mid-session keystroke had to reconcile before the fix:
const midRows = filterProducts(products, 'منتج', categoryFilter).length;

const out = {
  dataset: { products: products.length, finalMatched: matched.length, midSessionMatched: midRows },
  filterOneShotMs: +memoFilterMs.toFixed(2),
  searchSession: {
    keystrokes: prefixes.length,
    beforeMs: +beforeMs.toFixed(1),
    afterMs: +afterMs.toFixed(1),
    savedMs: +(beforeMs - afterMs).toFixed(1),
    savedPercent: +(((beforeMs - afterMs) / beforeMs) * 100).toFixed(1),
  },
  inventoryMountProxy: {
    fullMountMs: +mountFullMs.toFixed(1),
    window100MountMs: +mountWindowMs.toFixed(1),
    speedup: +(mountFullMs / mountWindowMs).toFixed(1) + 'x',
    note: 'renderToString proxy; real browser DOM/layout/commit is additional',
  },
};
console.log(JSON.stringify(out, null, 2));
