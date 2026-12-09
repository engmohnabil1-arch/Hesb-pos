// Sector special-hub panel + beauty-salon stylist strip.
// Extracted verbatim from PosView.tsx (Phase 7, step 37): both blocks moved
// unchanged (conditional/IIFE wrapper lines dropped); PosView still owns the
// hub open flag, cart/discount setters, salon gender/chairs/appointments state
// and the quick-item cart logic, all injected under original names.
// Loaded on demand (React.lazy) from PosView so the POS main chunk stays lean.
import React from 'react';
import { Calendar, Coins, Scissors, SlidersHorizontal, X } from 'lucide-react';
import type { Branch, BusinessActivityMode, Currency, Dialect, Product, UserRole } from '../../types';
import { shortId, codeId } from '../../utils/generateId';
import { PatisserieStudioHub } from '../PatisserieStudioHub';
import { GeneralCommercialHub } from '../GeneralCommercialHub';
import type { SalonAppointmentRecord } from './SalonBookingsModal';
import type { SalonChairInfo } from './SalonCommissionModal';

export interface SectorHubPanelProps {
  isOpen: boolean;
  hasSpecialSectorHub: boolean;
  onClose: () => void;
  businessType?: BusinessActivityMode;
  currentBranch: Branch;
  products: Product[];
  salonGenderMode: 'men_barber' | 'women_salon';
  userRole: UserRole;
  canViewProfits: boolean;
  canViewCustomerDatabase: boolean;
  onAddQuickItemToCart: (params: { nameAr: string; price: number; unit?: string; notes?: string; customerName?: string; customerPhone?: string }) => void;
  onApplyBakeryHappyHourDiscount: (discPct: number) => void;
}

export interface SalonStylistStripProps {
  isVisible: boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  womenStylistChairs: SalonChairInfo[];
  menBarberChairs: SalonChairInfo[];
  activeSalonStylist: string;
  onSelectStylist: (chairId: string) => void;
  salonAppointments: SalonAppointmentRecord[];
  userRole: UserRole;
  onOpenBookings: () => void;
  onOpenCommission: () => void;
}

export function SectorHubPanel(props: SectorHubPanelProps) {
  const { isOpen: isSpecialHubOpen, hasSpecialSectorHub, onClose, businessType, currentBranch, products, salonGenderMode, userRole } = props;
  const setIsSpecialHubOpen = (open: boolean) => { if (!open) onClose(); };
  const canViewProfits = props.canViewProfits;
  const permissions = { cashier: { canViewProfits: props.canViewProfits } };
  const canCashierViewCustomerDb = props.canViewCustomerDatabase;
  const onAddQuickItemToCart = props.onAddQuickItemToCart;
  const onApplyBakeryHappyHourDiscount = props.onApplyBakeryHappyHourDiscount;

  if (!isSpecialHubOpen || !hasSpecialSectorHub) return null;

  return (
          <div className="shrink-0 max-h-[45%] overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] text-xs font-bold border border-[var(--md-sys-color-outline-variant)] mb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <span>لوحة خدمات وأدوات النشاط التخصصي</span>
              </div>
              <button
                type="button"
                onClick={() => setIsSpecialHubOpen(false)}
                className="text-xs font-bold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] hover:opacity-90 px-3 py-1.5 rounded-full hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error-container)]/40 cursor-pointer flex items-center gap-1 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>إغلاق اللوحة</span>
              </button>
            </div>

            <div className="mt-2 space-y-3">
              {businessType === 'patisserie_sweets' && (
                <PatisserieStudioHub
                  storeName={currentBranch.name}
                  products={products}
                  businessType={businessType}
                  salonGenderMode={salonGenderMode}
                  canViewProfits={
                    userRole !== 'cashier' || Boolean(permissions?.cashier?.canViewProfits)
                  }
                  onAddQuickItemToCart={onAddQuickItemToCart}
                  onApplyBakeryHappyHourDiscount={onApplyBakeryHappyHourDiscount}
                />
              )}

              {(businessType === 'gym_fitness' ||
                businessType === 'electrical_hardware' ||
                businessType === 'bookstore_stationary' ||
                businessType === 'perfumery' ||
                businessType === 'general_commercial') && (
                <GeneralCommercialHub
                  storeName={currentBranch.name}
                  products={products}
                  businessType={businessType}
                  salonGenderMode={salonGenderMode}
                  userRole={userRole}
                  canViewCustomerDatabase={canCashierViewCustomerDb}
                  onAddQuickItemToCart={onAddQuickItemToCart}
                />
              )}
            </div>
          </div>
  );
}

export function SalonStylistStrip(props: SalonStylistStripProps) {
  const { isVisible, salonGenderMode, salonAppointments, userRole } = props;
  const womenStylistChairs = props.womenStylistChairs;
  const menBarberChairs = props.menBarberChairs;
  const activeSalonStylist = props.activeSalonStylist;
  const setActiveSalonStylist = props.onSelectStylist;
  const setIsSalonBookingsModalOpen = (open: boolean) => { if (open) props.onOpenBookings(); };
  const setIsSalonCommissionModalOpen = (open: boolean) => { if (open) props.onOpenCommission(); };

  if (!isVisible) return null;

          const isEffectiveWomen = salonGenderMode === 'women_salon';
          const chairsList = isEffectiveWomen ? womenStylistChairs : menBarberChairs;
          const pendingBookingsCount = salonAppointments.filter((b) => {
            if (b.status === 'completed') return false;
            return b.genderSection === salonGenderMode;
          }).length;

  return (
            <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0 ml-1 flex items-center gap-1.5">
                    <Scissors className={`h-4 w-4 ${isEffectiveWomen ? 'text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]' : 'text-[var(--md-sys-color-primary)]'}`} />
                    <span>{isEffectiveWomen ? 'المختصة:' : 'الكرسي:'}</span>
                  </span>
                  {chairsList.map((chair) => {
                    const isSelected = activeSalonStylist === chair.id;
                    return (
                      <button
                        key={chair.id}
                        type="button"
                        onClick={() => setActiveSalonStylist(chair.id)}
                        className={`h-9 px-3.5 rounded-full text-xs font-bold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
                          isSelected
                            ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]/40'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        <span>{chair.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsSalonBookingsModalOpen(true)}
                    className="h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-95"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>
                      {salonGenderMode === 'men_barber'
                        ? 'حجوزات العرسان والعربون'
                        : 'حجوزات العرايس والعربون'}
                    </span>
                    {pendingBookingsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-mono tabular-nums font-bold">
                        {pendingBookingsCount}
                      </span>
                    )}
                  </button>

                  {userRole === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setIsSalonCommissionModalOpen(true)}
                      className="h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] whitespace-nowrap"
                    >
                      <Coins className="h-4 w-4 text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)]" />
                      <span>عمولات الكراسي</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
  );
}
