import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Calendar, Scissors } from 'lucide-react';
import type { Currency, Dialect, Product, QuickItemInput } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { multiplyMoney } from '../../utils/money';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';
import {
  SalonPanel,
  type SalonAppointmentRow,
  type SalonCommissionInput,
} from '../../components/SalonPanel';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../../services/resetService';
import {
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../../utils/sectorHubSync';

const SALON_HUB_APPOINTMENTS_KEY = 'hisba_salon_appointments_hub_v1';

export interface SalonPosWorkspaceProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product, customQty?: number) => void;
  isOutOfStock: (product: Product) => boolean;
  salonGenderMode: 'men_barber' | 'women_salon';
  onAddQuickItemToCart: (params: QuickItemInput) => void;
}

type SalonTab = 'services_catalog' | 'appointments_commissions' | 'quick_qty';

function loadInitialSalonAppointments(
  salonGenderMode: 'men_barber' | 'women_salon'
): SalonAppointmentRow[] {
  const saved = readSectorScopedHubState<SalonAppointmentRow[] | null>(
    SALON_HUB_APPOINTMENTS_KEY,
    'beauty_salon',
    null,
    salonGenderMode
  );
  if (Array.isArray(saved)) return saved;
  if (isDemoTransactionsClearedFor('beauty_salon', salonGenderMode)) return [];
  if (salonGenderMode === 'women_salon') {
    return [
      {
        id: 'apt-w-1',
        customerName: 'مدام ياسمين عبد الرحمن',
        customerPhone: '01123456789',
        serviceName: 'فرد شعر بروتين برازيلي معالج (شعر متوسط)',
        stylistName: 'مدام سارة (صبغة وبروتين وعرائس)',
        timeSlot: '07:30 م',
        totalPrice: 1800,
        depositPaid: 400,
        status: 'waiting',
      },
      {
        id: 'apt-w-2',
        customerName: 'عروسة: آنسة مريم خالد',
        customerPhone: '01234567890',
        serviceName: 'باقة عروسة ملكية كاملة (ميك آب سينمائي + لفة طرحة + باديكير)',
        stylistName: 'مدام سارة (صبغة وبروتين وعرائس)',
        timeSlot: '08:30 م',
        totalPrice: 3500,
        depositPaid: 1000,
        status: 'waiting',
      },
    ];
  }
  return [
    {
      id: 'apt-m-1',
      customerName: 'عريس: أ. مهند طارق الشاذلي',
      customerPhone: '01012345678',
      serviceName: 'باقة عريس ملكي شاملة (قص + تنظيف بشرة + ماسك + حمام مغربي)',
      stylistName: 'كابتن إسلام (حلاقة وتدريج VIP)',
      timeSlot: '06:00 م',
      totalPrice: 1200,
      depositPaid: 500,
      status: 'in_chair',
    },
  ];
}

export const SalonPosWorkspace: React.FC<SalonPosWorkspaceProps> = ({
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency,
  dialect,
  selectedCategoryId,
  onSelectCategory,
  onActivateProduct,
  isOutOfStock,
  salonGenderMode,
  onAddQuickItemToCart,
}) => {
  const isWomenSalon = salonGenderMode === 'women_salon';
  const [activeTab, setActiveTab] = useState<SalonTab>('services_catalog');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(() => products[0]?.id || '');
  const [serviceQtyInput, setServiceQtyInput] = useState<string>('1');

  const selectedService = useMemo(
    () => products.find((p) => p.id === selectedServiceId) || products[0] || null,
    [products, selectedServiceId]
  );
  const serviceQtyNum = Math.max(1, Math.floor(Number.parseFloat(serviceQtyInput) || 0));

  const [salonAppointments, setSalonAppointments] = useState<SalonAppointmentRow[]>(() =>
    loadInitialSalonAppointments(salonGenderMode)
  );
  const [newAptCustomer, setNewAptCustomer] = useState('');
  const [newAptPhone, setNewAptPhone] = useState('');
  const [newAptService, setNewAptService] = useState(() =>
    isWomenSalon ? 'باقة عروسة وميك آب كامل' : 'باقة عريس ملكية شاملة'
  );
  const [newAptTime, setNewAptTime] = useState('07:00 م');
  const [newAptTotal, setNewAptTotal] = useState(() => (isWomenSalon ? '2500' : '1200'));
  const [newAptDeposit, setNewAptDeposit] = useState(() => (isWomenSalon ? '500' : '300'));

  useEffect(() => {
    setSalonAppointments(loadInitialSalonAppointments(salonGenderMode));
  }, [salonGenderMode]);

  useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      SALON_HUB_APPOINTMENTS_KEY,
      'beauty_salon',
      salonAppointments,
      salonGenderMode
    );
  }, [salonAppointments, salonGenderMode]);

  const recordSalonServiceCommission = (params: SalonCommissionInput) => {
    if (isResetInProgress()) return;
    const amount = Math.max(0, Math.round(Number(params.commissionAmount) || 0));
    if (amount <= 0) return;
    const now = new Date();
    const minuteKey = now.toISOString().slice(0, 16);
    const seed = [
      params.stylistName,
      params.chair,
      params.serviceName,
      String(params.servicePrice),
      minuteKey,
    ].join('|');
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    const rowId = 'com-salon-' + hash.toString(36);
    const existing = readSectorScopedHubState<Array<{ id: string }>>(
      'hisba_service_commissions_v1',
      'beauty_salon',
      [],
      salonGenderMode
    );
    const rows = Array.isArray(existing) ? existing : [];
    if (rows.some((r) => r.id === rowId)) return;
    writeSectorScopedHubState(
      'hisba_service_commissions_v1',
      'beauty_salon',
      [
        {
          id: rowId,
          reference: 'COM-' + params.stylistName + '-' + hash.toString(36).toUpperCase(),
          description:
            'عمولة مختص ' +
            params.stylistName +
            ' (' +
            params.chair +
            ') — ' +
            params.serviceName +
            ' (' +
            params.commissionPct +
            '% من ' +
            params.servicePrice +
            ' ج.م)' +
            (params.customerName ? ' — عميل: ' + params.customerName : ''),
          amount,
          date: now.toISOString().split('T')[0],
        },
        ...rows,
      ],
      salonGenderMode
    );
  };

  const tabBtnClass = (tab: SalonTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('services_catalog')}
            className={tabBtnClass('services_catalog')}
          >
            <Scissors className="h-4 w-4 shrink-0" />
            <span>
              {isWomenSalon ? 'خدمات الكوافير ومنتجات العناية' : 'خدمات الحلاقة والعناية'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appointments_commissions')}
            className={tabBtnClass('appointments_commissions')}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            <span>الكراسي والمواعيد والعمولات ({salonAppointments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quick_qty')}
            className={tabBtnClass('quick_qty')}
          >
            <Calculator className="h-4 w-4 shrink-0" />
            <span>حاسبة عدد الجلسات والمنتجات</span>
          </button>
        </div>
      </div>

      {activeTab === 'services_catalog' && (
        <ProductTileGrid
          showSearch={false}
          favorites={favorites}
          onToggleFavorite={onToggleFavorite}
          bestSellerIds={bestSellerIds}
          products={products}
          categories={categories}
          currency={currency}
          dialect={dialect}
          selectedCategoryId={selectedCategoryId}
          onSelectCategory={onSelectCategory}
          onActivateProduct={onActivateProduct}
          isOutOfStock={isOutOfStock}
        />
      )}

      {activeTab === 'appointments_commissions' && (
        <div className="flex-1 min-h-0 overflow-y-auto pe-1">
          <SalonPanel
            isWomenSalon={isWomenSalon}
            onAddQuickItemToCart={onAddQuickItemToCart}
            recordSalonServiceCommission={recordSalonServiceCommission}
            salonAppointments={salonAppointments}
            setSalonAppointments={setSalonAppointments}
            newAptCustomer={newAptCustomer}
            setNewAptCustomer={setNewAptCustomer}
            newAptPhone={newAptPhone}
            setNewAptPhone={setNewAptPhone}
            newAptService={newAptService}
            setNewAptService={setNewAptService}
            newAptStylist={isWomenSalon ? 'مدام سارة' : 'كابتن إسلام'}
            newAptTime={newAptTime}
            setNewAptTime={setNewAptTime}
            newAptTotal={newAptTotal}
            setNewAptTotal={setNewAptTotal}
            newAptDeposit={newAptDeposit}
            setNewAptDeposit={setNewAptDeposit}
          />
        </div>
      )}

      {activeTab === 'quick_qty' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 space-y-2.5">
              <h3 className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الخدمة أو منتج العناية:
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {products.map((prod) => {
                  const selected = selectedService?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedServiceId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 font-mono tabular-nums text-[11px] font-bold opacity-85">
                        {formatCurrency(prod.price, currency, dialect)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. عدد الجلسات / العبوات"
                unitLabel="جلسة / عبوة"
                allowDecimal={false}
                value={serviceQtyInput}
                onChange={setServiceQtyInput}
                presets={[
                  { label: '1', value: '1' },
                  { label: '2', value: '2' },
                  { label: '4 (باقة شهرية)', value: '4' },
                  { label: '6', value: '6' },
                  { label: '12', value: '12' },
                ]}
                onConfirm={() => {
                  if (!selectedService || serviceQtyNum <= 0 || isOutOfStock(selectedService)) return;
                  onActivateProduct(selectedService, serviceQtyNum);
                }}
                confirmLabel={
                  selectedService
                    ? `إضافة ×${serviceQtyNum} (${formatCurrency(
                        multiplyMoney(selectedService.price, serviceQtyNum),
                        currency,
                        dialect
                      )})`
                    : 'إضافة للفاتورة'
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
