const CATEGORIES = ['specialty_beans', 'espresso_drinks', 'cold_signature', 'pastries', 'gear'];

export function makeProducts(n = 10000) {
  const arr = new Array(n);
  for (let i = 0; i < n; i++) {
    arr[i] = {
      id: `p${i}`,
      sku: `SKU-${100000 + i}`,
      barcode: `622${String(100000000 + i)}`,
      nameAr: `منتج عربي رقم ${i} - وصف مختصر للمنتج`,
      nameEg: `Product EG ${i}`,
      nameEn: `Product ${i}`,
      category: CATEGORIES[i % CATEGORIES.length],
      price: 25 + (i % 200),
      cost: 10 + (i % 90),
      stock: i % 50,
      unit: 'piece',
      imageUrl: 'https://img.example.com/p.jpg',
      lowStockThreshold: 5,
    };
  }
  return arr;
}

export function makeOrders(n = 1000, products) {
  const arr = new Array(n);
  for (let i = 0; i < n; i++) {
    const items = [];
    const itemCount = 3 + (i % 3);
    let sub = 0;
    for (let j = 0; j < itemCount; j++) {
      const p = products[(i * 7 + j * 13) % products.length];
      const quantity = 1 + (j % 2);
      items.push({ product: p, quantity });
      sub += p.price * quantity;
    }
    arr[i] = {
      id: `o${i}`,
      orderNumber: `HSB-${10000 + i}`,
      timestamp: new Date(1730000000000 + i * 60000).toISOString(),
      branch: 'b1',
      cashierName: 'كاشير',
      orderType: 'dine_in',
      items,
      subtotal: sub,
      taxAmount: sub * 0.14,
      discountAmount: 0,
      total: sub * 1.14,
      paidAmount: sub * 1.14,
      changeAmount: 0,
      paymentMethod: 'cash',
      status: 'completed',
    };
  }
  return arr;
}

export function makeMisc() {
  const kds = [];
  for (let i = 0; i < 500; i++) {
    kds.push({
      id: `kds-${i}`,
      orderNumber: `HSB-${10000 + i}`,
      branch: 'b1',
      customerName: `عميل ${i}`,
      timestamp: 'الآن',
      elapsedMinutes: i % 30,
      status: i % 4 === 0 ? 'delivered' : 'new',
      items: [{ name: `Item ${i}`, quantity: 1 }],
    });
  }
  const audit = [];
  for (let i = 0; i < 1000; i++) {
    audit.push({
      id: `log-${i}`,
      actionType: 'create_order',
      title: `سجل رقم ${i}`,
      description: 'إدخال تلقائي أثناء التشغيل',
      cashierName: 'كاشير',
      timestamp: new Date(1730000000000 + i * 60000).toISOString(),
      amountImpact: 100 + (i % 500),
    });
  }
  const expenses = [];
  for (let i = 0; i < 300; i++) {
    expenses.push({ id: `exp-${i}`, title: `مصروف ${i}`, amount: 50 + (i % 400), date: '2026-10-01' });
  }
  const tables = [];
  for (let i = 0; i < 60; i++) {
    tables.push({ id: `t${i}`, tableNumber: String(i + 1), status: i % 3 === 0 ? 'occupied' : 'available', capacity: 4 });
  }
  return {
    batches: Array.from({ length: 200 }, (_, i) => ({ id: `b${i}`, greenWeight: 10 + i, roastedWeight: 8 + i })),
    suppliers: Array.from({ length: 40 }, (_, i) => ({ id: `sup${i}`, name: `مورد ${i}`, phone: '01000000000' })),
    expenses,
    employees: Array.from({ length: 20 }, (_, i) => ({ id: `emp${i}`, name: `موظف ${i}`, role: 'cashier' })),
    recipes: Array.from({ length: 60 }, (_, i) => ({ id: `rec${i}`, name: `وصفة ${i}` })),
    wholesaleCustomers: Array.from({ length: 50 }, (_, i) => ({ id: `wc${i}`, name: `جملة ${i}` })),
    kdsTickets: kds,
    zReports: Array.from({ length: 100 }, (_, i) => ({ id: `z${i}`, shiftNumber: `Z-${i}`, ordersCount: 40 })),
    tables,
    drivers: Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, name: `دليفري ${i}` })),
    deliveryCustomers: Array.from({ length: 200 }, (_, i) => ({ id: `dc${i}`, name: `عميل دليفري ${i}`, phone: '01111111111' })),
    auditLogs: audit,
  };
}

export function makeDataset() {
  const products = makeProducts(10000);
  const orders = makeOrders(1000, products);
  return { products, orders, ...makeMisc() };
}
