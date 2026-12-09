// Salon bookings drawer (appointments, bridal/groom packages & deposits).
// Extracted verbatim from PosView.tsx (Phase 7, step 31): the modal JSX and its
// six new-booking form fields moved together; PosView still owns the open flag,
// the appointments list and its persistence, and the cart/customer setters
// (reached here through onBookingToCart).
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React, { useState } from 'react';
import { Banknote, Calendar, Plus, X } from 'lucide-react';
import type { CartItem, Product } from '../../types';
import { formatWhatsappPhoneIntl } from '../../utils/formatters';

export interface SalonAppointmentRecord {
  id: string;
  clientName: string;
  phone: string;
  serviceTitle: string;
  stylist: string;
  appointmentDate: string;
  totalPrice: number;
  depositPaid: number;
  genderSection: 'men_barber' | 'women_salon';
  status: 'deposit_paid' | 'completed';
}

export interface SalonBookingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  salonAppointments: SalonAppointmentRecord[];
  onSaveAppointments: (next: SalonAppointmentRecord[]) => void;
  salonGenderMode: 'men_barber' | 'women_salon';
  activeSalonStylist: string;
  onBookingToCart: (
    buildItem: (prev: CartItem[]) => CartItem[],
    clientName: string,
    phone: string,
  ) => void;
}

export function SalonBookingsModal(props: SalonBookingsModalProps) {
  const {
    isOpen: isSalonBookingsModalOpen,
    salonAppointments,
    onSaveAppointments,
    salonGenderMode,
    activeSalonStylist,
    onBookingToCart,
  } = props;
  const onClose = props.onClose;

const [newBookingClient, setNewBookingClient] = useState('');
const [newBookingPhone, setNewBookingPhone] = useState('');
const [newBookingService, setNewBookingService] = useState('');
const [newBookingDate, setNewBookingDate] = useState('اليوم 09:00 م');
const [newBookingTotal, setNewBookingTotal] = useState('1200');
const [newBookingDeposit, setNewBookingDeposit] = useState('300');

  if (!isSalonBookingsModalOpen) return null;

  return (
  <div
    className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    onClick={() => onClose()}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="دفتر حجوزات الصالون والعربون"
      className="bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] rounded-3xl border border-[var(--md-sys-color-outline-variant)] shadow-2xl w-full max-w-4xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            salonGenderMode === 'women_salon'
              ? 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/50 text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
              : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
          }`}>
            <Calendar className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
              {salonGenderMode === 'men_barber'
                ? 'دفتر حجوزات العرسان VIP واستلام العربون'
                : salonGenderMode === 'women_salon'
                ? 'دفتر حجوزات العرايس وجلسات البروتين والصبغة (العربون والمتبقي)'
                : 'دفتر حجوزات الصالون والبيوتي سنتر (العربون وتحصيل المتبقي)'}
            </h3>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
              استلم العربون في الكاشير، أو حصّل باقي الحساب يوم المناسبة، أو أرسل تأكيد واتساب
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={() => onClose()}
          className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
        {/* Quick Add Booking Form */}
        <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-3">
          <h4 className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
            <span>تسجيل حجز جديد (عريس / عروسة / بروتين / مناسبة)</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <input
              type="text"
              aria-label="اسم العميل أو العروسة"
              value={newBookingClient}
              onChange={(e) => setNewBookingClient(e.target.value)}
              placeholder="اسم العميل / العروسة..."
              className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <input
              type="tel"
              aria-label="رقم الواتساب"
              value={newBookingPhone}
              onChange={(e) => setNewBookingPhone(e.target.value)}
              placeholder="رقم الواتساب (010...)"
              className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <input
              type="text"
              aria-label="الخدمة أو الباكدج"
              value={newBookingService}
              onChange={(e) => setNewBookingService(e.target.value)}
              placeholder={
                salonGenderMode === 'men_barber'
                  ? 'الباكدج (مثال: باكدج عريس VIP)'
                  : 'الخدمة (مثال: باكج عروسة / بروتين برازيلي)'
              }
              className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <input
              type="text"
              aria-label="الموعد"
              value={newBookingDate}
              onChange={(e) => setNewBookingDate(e.target.value)}
              placeholder="الموعد (مثال: الخميس 7 م)"
              className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <input
              type="number"
              aria-label="إجمالي الباكدج"
              value={newBookingTotal}
              onChange={(e) => setNewBookingTotal(e.target.value)}
              placeholder="إجمالي الباكدج (ج.م)"
              className="px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                aria-label="العربون المدفوع"
                value={newBookingDeposit}
                onChange={(e) => setNewBookingDeposit(e.target.value)}
                placeholder="العربون المدفوع"
                className="w-full px-3 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newBookingClient.trim()) return;
                  const totalNum = Math.max(100, Number(newBookingTotal) || 1000);
                  const depNum = Math.max(0, Number(newBookingDeposit) || 300);
                  const newEntry = {
                    id: `sal-bk-${Date.now()}`,
                    clientName: newBookingClient.trim(),
                    phone: newBookingPhone.trim() || '01000000000',
                    serviceTitle:
                      newBookingService.trim() ||
                      (salonGenderMode === 'men_barber'
                        ? 'باكدج عريس ملكي VIP'
                        : 'باكدج عروسة / بروتين'),
                    stylist: activeSalonStylist,
                    appointmentDate: newBookingDate.trim() || 'غداً 6:00 مساءً',
                    totalPrice: totalNum,
                    depositPaid: depNum,
                    genderSection:
                      salonGenderMode === 'women_salon'
                        ? ('women_salon' as const)
                        : ('men_barber' as const),
                    status: 'deposit_paid' as const,
                  };
                  onSaveAppointments([newEntry, ...salonAppointments]);
                  setNewBookingClient('');
                  setNewBookingPhone('');
                  setNewBookingService('');
                  setNewBookingDate('');
                }}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                حفظ
              </button>
            </div>
          </div>
        </div>

        {/* Appointments List (Strictly Filtered by Active Gender Specialization) */}
        <div className="space-y-2.5">
          {salonAppointments
            .filter((bk) => bk.genderSection === salonGenderMode)
            .map((bk) => {
              const remainingAmount = Math.max(0, bk.totalPrice - bk.depositPaid);
              return (
                <div
                  key={bk.id}
                  className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                    bk.status === 'completed'
                      ? 'bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary-container)]/30 border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]/60'
                      : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                        {bk.clientName}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        · {bk.appointmentDate} · {bk.stylist}
                      </span>
                      {bk.status === 'completed' ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] text-[10px] font-bold whitespace-nowrap shrink-0">
                          مكتمل وخالص الحساب
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error-container)]/50 border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] text-[10px] font-bold font-mono tabular-nums whitespace-nowrap shrink-0">
                          متبقي عند الحضور: {remainingAmount} ج.م
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                      {bk.serviceTitle} — الإجمالي:{' '}
                      <strong className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">{bk.totalPrice} ج.م</strong> · العربون المدفوع:{' '}
                      <strong className="text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] font-mono tabular-nums">{bk.depositPaid} ج.م</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto justify-end">
                    {/* Button 1: Add Deposit to Cart */}
                    {bk.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => {
                          const depProd: Product = {
                            id: `sal-dep-${bk.id}`,
                            sku: 'SAL-DEP',
                            barcode: `SALDEP${bk.id}`,
                            nameAr: `عربون حجز: ${bk.serviceTitle} (${bk.clientName})`,
                            nameEg: `عربون حجز: ${bk.serviceTitle} (${bk.clientName})`,
                            nameEn: `Booking Deposit - ${bk.clientName}`,
                            category: 'specialty_beans',
                            price: bk.depositPaid,
                            cost: 0,
                            stock: 99,
                            unit: 'عربون',
                            imageUrl: '',
                            lowStockThreshold: 1,
                          };
                          onBookingToCart((prev) => [
                            ...prev,
                            {
                              product: depProd,
                              quantity: 1,
                              notes: `${bk.stylist} | الموعد: ${bk.appointmentDate} | متبقي: ${remainingAmount} ج`,
                            },
                          ], bk.clientName, bk.phone);
                          
                          
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold cursor-pointer flex items-center gap-1"
                      >
                        <Banknote className="h-3.5 w-3.5 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]" />
                        <span>تسجيل العربون ({bk.depositPaid} ج)</span>
                      </button>
                    )}

                    {/* Button 2: Settle Remaining Balance in POS Cart */}
                    {bk.status !== 'completed' && remainingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const remProd: Product = {
                            id: `sal-rem-${bk.id}`,
                            sku: 'SAL-REM',
                            barcode: `SALREM${bk.id}`,
                            nameAr: `تصفية باقي حجز: ${bk.serviceTitle} (${bk.clientName})`,
                            nameEg: `تصفية باقي حجز: ${bk.serviceTitle} (${bk.clientName})`,
                            nameEn: `Booking Balance - ${bk.clientName}`,
                            category: 'pastries',
                            price: remainingAmount,
                            cost: Math.round(remainingAmount * 0.35),
                            stock: 99,
                            unit: 'تصفية حجز',
                            imageUrl: '',
                            lowStockThreshold: 1,
                          };
                          onBookingToCart((prev) => [
                            ...prev,
                            {
                              product: remProd,
                              quantity: 1,
                              notes: `${bk.stylist} | تم خصم العربون المسبق (${bk.depositPaid} ج)`,
                            },
                          ], bk.clientName, bk.phone);
                          
                          
                          onSaveAppointments(
                            salonAppointments.map((item) =>
                              item.id === bk.id ? { ...item, status: 'completed' } : item
                            )
                          );
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-[11px] font-bold cursor-pointer"
                      >
                        تحصيل المتبقي ({remainingAmount} ج)
                      </button>
                    )}

                    {/* Button 3: Direct WhatsApp Reminder */}
                    <a
                      href={`https://wa.me/${formatWhatsappPhoneIntl(bk.phone)}?text=${encodeURIComponent(
                        `أهلاً بك ${bk.clientName}\nتأكيد حجز (${bk.serviceTitle}) مع (${bk.stylist})\nالموعد: ${bk.appointmentDate}\nالإجمالي: ${bk.totalPrice} ج.م | العربون المدفوع: ${bk.depositPaid} ج.م | المتبقي: ${remainingAmount} ج.م\nفي انتظار تشريفكم!`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-bold flex items-center gap-1"
                    >
                      <span>واتساب</span>
                    </a>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  </div>
  );
}
