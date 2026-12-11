// بيانات وهمية للتجربة فقط — ليست بيانات حقيقية
export interface DemoKpis { totalSales: number; ordersCount: number; averageTicket: number; refundsCount: number; }
export const DEMO_KPIS: DemoKpis = { totalSales: 18450.75, ordersCount: 132, averageTicket: 139.78, refundsCount: 3 };
export const DEMO_CHART_POINTS = [
  { label: 'السبت', value: 2450.5 }, { label: 'الأحد', value: 2680 }, { label: 'الإثنين', value: 2290.25 },
  { label: 'الثلاثاء', value: 3015 }, { label: 'الأربعاء', value: 2840.5 }, { label: 'الخميس', value: 3420 },
  { label: 'الجمعة', value: 2754.5 },
];
