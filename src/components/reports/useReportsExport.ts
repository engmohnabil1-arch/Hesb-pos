// Comprehensive CSV/Excel report export, extracted verbatim from
// ReportsView (Phase 7, step 51). The filtered orders are injected from
// the parent; the CSV helpers are imported directly.
import { downloadCsvFile } from '../../utils/csv';
import { getEffectiveOrderTax, getEffectiveOrderTotal } from '../../utils/accountingEngine';
import type { Order } from '../../types';

export interface UseReportsExportDeps {
  filteredOrders: Order[];
}

export function useReportsExport(deps: UseReportsExportDeps) {
  const { filteredOrders } = deps;

  // Export Comprehensive CSV / Excel (Enterprise Standard)
  const exportToExcel = () => {
    const headers = [
      'رقم البون',
      'نوع الطلب (القناة)',
      'الحالة',
      'الوقت والتاريخ',
      'الفرع',
      'الكاشير',
      'طريقة الدفع',
      'المجموع قبل الضريبة',
      'ضريبة القيمة المضافة 14%',
      'رسوم التوصيل',
      'الخصم',
      'الإجمالي الصافي بالجنيه',
    ];

    const rows = filteredOrders.map((o) => {
      const channelName =
        o.orderType === 'dine_in'
          ? 'صالة (Dine-In)'
          : o.orderType === 'delivery'
          ? 'دليفري (Delivery)'
          : 'تيك أواي (Takeaway)';
      const effectiveTotal =
        o.status === 'refunded' ? o.total : getEffectiveOrderTotal(o);
      return [
        o.orderNumber,
        channelName,
        o.status === 'refunded' ? 'ملغي/مسترجع' : 'مكتمل',
        o.timestamp,
        o.branch,
        o.cashierName,
        o.paymentMethod,
        o.subtotal.toFixed(2),
        getEffectiveOrderTax(o).toFixed(2),
        (o.deliveryDetails?.deliveryFee || 0).toFixed(2),
        o.discountAmount.toFixed(2),
        effectiveTotal.toFixed(2),
      ];
    });

    downloadCsvFile(
      `royal_pos_report_${new Date().toISOString().split('T')[0]}.csv`,
      headers,
      rows
    );
  };
  return { exportToExcel };
}
