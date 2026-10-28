// Browser shims + per-script store code. MUST be imported before any repo module.
// Each test process gets its own isolated Firestore doc via STORE_CODE
// (defaults to 'benchstore01'; override with the STORE_CODE env var).
const STORE_CODE = process.env.STORE_CODE || 'benchstore01';

const mem = new Map();
const ls = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
  clear: () => mem.clear(),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
try { Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true }); } catch { globalThis.localStorage = ls; }
try { Object.defineProperty(globalThis, 'sessionStorage', { value: ls, configurable: true }); } catch { globalThis.sessionStorage = ls; }
if (typeof globalThis.window === 'undefined') {
  try { Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true }); } catch { globalThis.window = globalThis; }
}
try {
  Object.defineProperty(globalThis.window, 'location', {
    value: { origin: 'http://localhost', href: 'http://localhost/', search: '', protocol: 'http:', host: 'localhost' },
    configurable: true, writable: true,
  });
} catch { globalThis.window.location = { origin: 'http://localhost', search: '' }; }
try { Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true }); } catch { /* best effort */ }

globalThis.localStorage.setItem('hisba_store_cloud_code_v1', STORE_CODE);

export const STORE = STORE_CODE;
export const EMU = { host: '127.0.0.1', port: 8080 };
export const fakeUser = (uid) => ({ uid, email: `${uid}@bench.test`, emailVerified: true, isAnonymous: false, providerData: [], displayName: null, photoURL: null, phoneNumber: null });

export function makeProducts(n, prefix) {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-${i}`,
    sku: `SKU-${prefix}-${i}`,
    barcode: `622000000${i}`,
    nameAr: `منتج ${i}`,
    nameEg: `Product ${i}`,
    nameEn: `Product ${i}`,
    category: 'specialty_beans',
    price: 100 + i,
    cost: 50,
    stock: 5,
    unit: 'piece',
    imageUrl: 'https://img.example.com/p.jpg',
    lowStockThreshold: 2,
  }));
}

export function makeOrders(n, prefix) {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-o${i}`,
    orderNumber: `HSB-${90000 + i}`,
    timestamp: new Date().toISOString(),
    branch: 'b1',
    cashierName: 'كاشير',
    orderType: 'dine_in',
    items: [],
    subtotal: 100,
    taxAmount: 14,
    discountAmount: 0,
    total: 114,
    paymentMethod: 'cash',
    status: 'completed',
  }));
}

export function pushParams(uid, branchId, role, products, orders) {
  return {
    user: fakeUser(uid),
    brandName: 'Bench Brand',
    branchId,
    orders,
    kdsTickets: [],
    tables: [],
    products,
    expenses: [],
    zReports: [],
    syncSourceRole: role,
  };
}
