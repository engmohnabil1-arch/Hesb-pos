// بيانات وهمية للتجربة فقط — ليست بيانات حقيقية
import type { KdsTicket } from '../../../types';

export const DEMO_KDS_TICKETS: KdsTicket[] = [
  { id: 'demo-kds-1', orderNumber: 'D-1001', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 1', timestamp: '2026-12-11T10:11:00', elapsedMinutes: 2, status: 'new', items: [{ name: 'لاتيه كراميل', quantity: 2 }] },
  { id: 'demo-kds-2', orderNumber: 'D-1002', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 2', timestamp: '2026-12-11T10:12:00', elapsedMinutes: 5, status: 'new', items: [{ name: 'برجر أنجوس كلاسيك', quantity: 1 }] },
  { id: 'demo-kds-3', orderNumber: 'D-1003', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 3', timestamp: '2026-12-11T10:13:00', elapsedMinutes: 9, status: 'new', items: [{ name: 'بيتزا مارغريتا', quantity: 1 }] },
  { id: 'demo-kds-4', orderNumber: 'D-1004', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 4', timestamp: '2026-12-11T10:14:00', elapsedMinutes: 18, status: 'new', items: [{ name: 'كابتشينو كلاسيك', quantity: 2 }] },
  { id: 'demo-kds-5', orderNumber: 'D-1005', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 5', timestamp: '2026-12-11T10:15:00', elapsedMinutes: 4, status: 'preparing', items: [{ name: 'سلطة سيزر دجاج', quantity: 1 }] },
  { id: 'demo-kds-6', orderNumber: 'D-1006', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 6', timestamp: '2026-12-11T10:16:00', elapsedMinutes: 11, status: 'preparing', items: [{ name: 'بطاطس مقلية حارة', quantity: 2 }] },
  { id: 'demo-kds-7', orderNumber: 'D-1007', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 7', timestamp: '2026-12-11T10:17:00', elapsedMinutes: 16, status: 'preparing', items: [{ name: 'تشيز كيك توت', quantity: 1 }] },
  { id: 'demo-kds-8', orderNumber: 'D-1008', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 8', timestamp: '2026-12-11T10:18:00', elapsedMinutes: 7, status: 'preparing', items: [{ name: 'موكا بلجيكي', quantity: 1 }] },
  { id: 'demo-kds-9', orderNumber: 'D-1009', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 9', timestamp: '2026-12-11T10:19:00', elapsedMinutes: 3, status: 'ready', items: [{ name: 'دبل برجر شيدر', quantity: 1 }] },
  { id: 'demo-kds-10', orderNumber: 'D-1010', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 10', timestamp: '2026-12-11T10:20:00', elapsedMinutes: 6, status: 'ready', items: [{ name: 'عصير برتقال طازج', quantity: 3 }] },
  { id: 'demo-kds-11', orderNumber: 'D-1011', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 11', timestamp: '2026-12-11T10:21:00', elapsedMinutes: 12, status: 'ready', items: [{ name: 'باستا ألفريدو', quantity: 1 }] },
  { id: 'demo-kds-12', orderNumber: 'D-1012', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 12', timestamp: '2026-12-11T10:22:00', elapsedMinutes: 20, status: 'ready', items: [{ name: 'كرواسون زبدة', quantity: 2 }] },
  { id: 'demo-kds-13', orderNumber: 'D-1013', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 13', timestamp: '2026-12-11T10:23:00', elapsedMinutes: 25, status: 'delivered', items: [{ name: 'براونيز شوكولاتة', quantity: 2 }] },
  { id: 'demo-kds-14', orderNumber: 'D-1014', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 14', timestamp: '2026-12-11T10:24:00', elapsedMinutes: 30, status: 'delivered', items: [{ name: 'آيس لاتيه', quantity: 1 }] },
  { id: 'demo-kds-15', orderNumber: 'D-1015', branch: 'الفرع الرئيسي', customerName: 'عميل تجريبي 15', timestamp: '2026-12-11T10:25:00', elapsedMinutes: 45, status: 'delivered', items: [{ name: 'مشروم سوتيه', quantity: 1 }] },
];
