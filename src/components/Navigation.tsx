import React, { useState } from 'react';
import {
  ShoppingCart,
  Package,
  BarChart3,
  Bike,
  Flame,
  Building2,
  Shield,
  LayoutDashboard,
  Truck,
  Wallet,
  Users,
  LayoutGrid,
  X,
  Info,
} from 'lucide-react';
import {
  ActiveTab,
  UserRole,
  BusinessActivityMode,
  Dialect,
  KitchenWorkflowMode,
  AppPermissions,
  AppDedicatedMode,
} from '../types';
import { normalizeLang } from '../utils/i18n';
import { RealTableIcon } from './DiningTableGraphic';

interface NavigationProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  dialect?: Dialect;
  lowStockCount?: number;
  kdsCount?: number;
  userRole: UserRole;
  dedicatedMode?: AppDedicatedMode | null;
  occupiedTablesCount?: number;
  activeDeliveriesCount?: number;
  kitchenWorkflow?: KitchenWorkflowMode;
  businessType?: BusinessActivityMode;
  onOpenShiftClosing?: () => void;
  permissions?: AppPermissions;
  variant?: 'sidebar' | 'topbar';
}

interface NavTabItem {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  show: boolean;
  group?: 'overview' | 'operations' | 'finance' | 'system';
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  dialect,
  lowStockCount = 0,
  kdsCount = 0,
  userRole,
  dedicatedMode = null,
  occupiedTablesCount = 0,
  activeDeliveriesCount = 0,
  kitchenWorkflow = 'printer_plus_kds',
  businessType = 'restaurant_cafe',
  permissions,
  variant = 'topbar',
}) => {
  const [isServicesHubOpen, setIsServicesHubOpen] = useState(false);

  const isNonRestaurant =
    businessType === 'coffee_mill_only' ||
    businessType === 'supermarket' ||
    businessType === 'retail_fashion' ||
    businessType === 'gym_fitness' ||
    businessType === 'electrical_hardware' ||
    businessType === 'bookstore_stationary' ||
    businessType === 'perfumery' ||
    businessType === 'produce_market' ||
    businessType === 'beauty_salon' ||
    businessType === 'general_commercial';

  const showKds =
    !isNonRestaurant &&
    (kitchenWorkflow === 'printer_plus_kds' ||
      kitchenWorkflow === 'hybrid_printers_kds');

  const showTables = !isNonRestaurant && businessType !== 'patisserie_sweets';
  const isEn = normalizeLang(dialect) === 'en';

  const kdsLabel = isEn
    ? 'Kitchen (KDS)'
    : businessType === 'cafe_only'
    ? 'شاشة البار'
    : businessType === 'patisserie_sweets'
    ? 'شاشة المعمل والتورت (KDS)'
    : 'شاشة المطبخ (KDS)';

  const showDelivery =
    businessType !== 'gym_fitness' &&
    businessType !== 'beauty_salon' &&
    businessType !== 'general_commercial';

  const posLabel = isEn
    ? 'Point of Sale'
    : businessType === 'gym_fitness' || businessType === 'general_commercial'
    ? 'نقطة البيع والاشتراكات'
    : businessType === 'patisserie_sweets'
    ? 'كاشير الحلواني والتوزين'
    : businessType === 'perfumery'
    ? 'الكاشير ومعمل التركيب'
    : businessType === 'produce_market'
    ? 'كاشير الخضار والميزان'
    : businessType === 'beauty_salon'
    ? 'كاشير الكوافير والمواعيد'
    : 'نقطة البيع';

  const deliveryLabel = isEn
    ? 'Delivery Orders'
    : businessType === 'electrical_hardware' ||
      businessType === 'bookstore_stationary' ||
      businessType === 'perfumery' ||
      businessType === 'retail_fashion'
    ? 'الشحن والتوصيل'
    : businessType === 'patisserie_sweets'
    ? 'توصيل التورت والطلبات'
    : businessType === 'produce_market'
    ? 'توصيل الخضار للمنازل'
    : 'طلبات التوصيل';

  const inventoryLabel = isEn
    ? 'Inventory & Stock'
    : businessType === 'gym_fitness' || businessType === 'general_commercial'
    ? 'الباقات والمخزون'
    : businessType === 'patisserie_sweets'
    ? 'الأصناف والصواني والمخزون'
    : businessType === 'perfumery'
    ? 'الزيوت والزجاجات والمخزون'
    : businessType === 'produce_market'
    ? 'بورصة الخضار والأقفاص'
    : businessType === 'beauty_salon'
    ? 'الباقات ومنتجات العناية'
    : 'الأصناف والمخزون';

  const suppliersLabel = isEn ? 'Suppliers' : 'الموردين والمشتريات';
  const wholesaleLabel = isEn ? 'Wholesale & Credit' : 'العملاء والآجل';
  const staffLabel = isEn ? 'Staff & Payroll' : 'شؤون الموظفين';
  const tablesLabel = isEn ? 'Dining Tables' : 'الطاولات والصالة';
  const dashboardLabel = isEn ? 'Dashboard' : 'نظرة عامة';
  const expensesLabel = isEn ? 'Expenses & Treasury' : 'المصروفات والخزينة';
  const reportsLabel = isEn ? 'Financial Reports' : 'التقارير والضرائب';
  const settingsLabel = isEn ? 'Settings & RBAC' : 'الإعدادات والصلاحيات';
  const aboutLabel = isEn ? 'About System' : 'عن النظام';

  // Compute role-scoped tab list
  let roleTabs: NavTabItem[] = [];

  if (userRole === 'cashier') {
    roleTabs = [
      { id: 'pos', label: posLabel, icon: ShoppingCart, show: true, group: 'operations' },
      {
        id: 'tables',
        label: tablesLabel,
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: isEn ? `${inventoryLabel} (Menu)` : `${inventoryLabel} (تعديل المنيو)`,
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: Boolean(permissions?.cashier?.canEditPrices),
        group: 'finance',
      },
    ];
  } else if (userRole === 'manager') {
    roleTabs = [
      {
        id: 'dashboard',
        label: isEn ? 'Dashboard & Profits' : 'الرئيسية والأرباح',
        icon: LayoutDashboard,
        show: Boolean(permissions?.manager?.canViewNetProfits),
        group: 'overview',
      },
      {
        id: 'pos',
        label: posLabel,
        icon: ShoppingCart,
        show: true,
        group: 'operations',
      },
      {
        id: 'tables',
        label: tablesLabel,
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: inventoryLabel,
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: Boolean(permissions?.manager?.canEditMenu),
        group: 'finance',
      },
      {
        id: 'expenses',
        label: 'المصروفات والنثريات',
        icon: Wallet,
        show: permissions?.manager?.canApproveExpenses !== false,
        group: 'finance',
      },
      {
        id: 'staff',
        label: 'حضور الموظفين',
        icon: Users,
        show: true,
        group: 'system',
      },
      {
        id: 'reports',
        label: 'التقارير اليومية',
        icon: BarChart3,
        show: true,
        group: 'overview',
      },
    ];
  } else if (userRole === 'accountant') {
    roleTabs = [
      {
        id: 'reports',
        label: isEn ? 'Tax & Financial Audit' : 'التقارير والضرائب وجرد الورديات',
        icon: BarChart3,
        show: true,
        group: 'overview',
      },
      {
        id: 'dashboard',
        label: isEn ? 'Executive Audit Overview' : 'المستشار المالي والأرباح',
        icon: LayoutDashboard,
        show: true,
        group: 'overview',
      },
      {
        id: 'inventory',
        label: isEn ? 'Stock Valuations & COGS' : 'جرد المخزون وتكاليف المواد',
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: true,
        group: 'finance',
      },
      {
        id: 'suppliers',
        label: isEn ? 'Suppliers Payables' : 'حسابات الموردين والشيكات',
        icon: Truck,
        show: true,
        group: 'finance',
      },
      {
        id: 'wholesale',
        label: isEn ? 'Customer Receivables' : 'حسابات العملاء والآجل',
        icon: Building2,
        show: true,
        group: 'finance',
      },
      {
        id: 'expenses',
        label: isEn ? 'General Ledger & Expenses' : 'المصروفات وقيود الخزينة',
        icon: Wallet,
        show: true,
        group: 'finance',
      },
    ];
  } else {
    roleTabs = [
      { id: 'dashboard', label: dashboardLabel, icon: LayoutDashboard, show: true, group: 'overview' },
      { id: 'reports', label: reportsLabel, icon: BarChart3, show: true, group: 'overview' },
      { id: 'pos', label: posLabel, icon: ShoppingCart, show: true, group: 'operations' },
      {
        id: 'tables',
        label: tablesLabel,
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: inventoryLabel,
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: true,
        group: 'finance',
      },
      { id: 'suppliers', label: suppliersLabel, icon: Truck, show: true, group: 'finance' },
      { id: 'wholesale', label: wholesaleLabel, icon: Building2, show: true, group: 'finance' },
      { id: 'expenses', label: expensesLabel, icon: Wallet, show: true, group: 'finance' },
      { id: 'staff', label: staffLabel, icon: Users, show: true, group: 'system' },
      { id: 'permissions', label: settingsLabel, icon: Shield, show: true, group: 'system' },
      { id: 'about', label: aboutLabel, icon: Info, show: true, group: 'system' },
    ];
  }

  const visibleTabs = roleTabs.filter((tab) => {
    if (!tab.show) return false;
    if (dedicatedMode === 'kds') return tab.id === 'kds';
    if (dedicatedMode === 'pos') {
      return (
        tab.id === 'pos' ||
        tab.id === 'tables' ||
        tab.id === 'delivery' ||
        tab.id === 'kds' ||
        (tab.id === 'inventory' && Boolean(permissions?.cashier?.canEditPrices))
      );
    }
    return true;
  });

  const groupMeta: Array<{ key: NavTabItem['group']; label: string }> = [
    { key: 'overview', label: isEn ? 'Overview & Reports' : 'المتابعة والتقارير' },
    { key: 'operations', label: isEn ? 'Live Operations' : 'العمليات المباشرة' },
    { key: 'finance', label: isEn ? 'Stock & Treasury' : 'المخزون والحسابات' },
    { key: 'system', label: isEn ? 'Administration' : 'الإدارة والنظام' },
  ];

  // ============================================================================
  // ENTERPRISE RTL SIDEBAR MODE (For Back-Office Management Workspace on Desktop)
  // ============================================================================
  if (variant === 'sidebar') {
    return (
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-l border-slate-200 bg-white overflow-y-auto py-4 px-3 select-none">
        <div className="space-y-5 flex-1">
          {groupMeta.map((g) => {
            const items = visibleTabs.filter((t) => t.group === g.key);
            if (items.length === 0) return null;
            return (
              <div key={g.key} className="space-y-1">
                <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400">
                  {g.label}
                </div>
                {items.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white font-bold shadow-xs'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{tab.label}</span>
                      </span>
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Clean Sidebar Footer */}
        {userRole === 'admin' && dedicatedMode !== 'pos' && dedicatedMode !== 'kds' && (
          <div className="pt-4 mt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsServicesHubOpen(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span>{isEn ? 'All Modules Index' : 'فهرس جميع الشاشات'}</span>
            </button>
          </div>
        )}

        {/* Clean All-Modules Modal */}
        {isServicesHubOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
            onClick={() => setIsServicesHubOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="فهرس شاشات وإدارات منظومة حِسبة"
              className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 text-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <LayoutGrid className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    فهرس شاشات وإدارات منظومة حِسبة
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label={isEn ? 'Close modules index' : 'إغلاق فهرس الشاشات'}
                  onClick={() => setIsServicesHubOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {visibleTabs.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setIsServicesHubOpen(false);
                      }}
                      className={`flex items-center gap-2.5 p-3 rounded-lg border text-right transition-all cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 font-bold shadow-xs'
                          : 'bg-slate-50/70 hover:bg-white text-slate-800 border-slate-200 font-semibold'
                      }`}
                    >
                      <span
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-white/15 text-emerald-400'
                            : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                      </span>
                      <span className="text-xs truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </aside>
    );
  }

  // ============================================================================
  // UNIFIED TOP NAVIGATION RAIL (Cashier / POS Focused View / Mobile & Tablet)
  // ============================================================================
  return (
    <>
      <nav className="relative z-10 border-b border-slate-200 bg-slate-50/80">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-5">
          <div className="flex items-center justify-between gap-2 py-1.5">
            <div className="flex items-center gap-1 flex-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap py-0.5">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900 font-bold shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900 font-semibold'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums ${
                          isActive
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {userRole === 'admin' && dedicatedMode !== 'pos' && dedicatedMode !== 'kds' && (
                <button
                  type="button"
                  onClick={() => setIsServicesHubOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer mr-auto"
                  title={isEn ? 'All System Modules Index' : 'فهرس جميع شاشات النظام'}
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <span>{isEn ? 'All Modules' : 'كل الشاشات'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {isServicesHubOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setIsServicesHubOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="فهرس شاشات وإدارات منظومة حِسبة"
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <LayoutGrid className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  فهرس شاشات وإدارات منظومة حِسبة
                </h3>
              </div>
              <button
                type="button"
                aria-label={isEn ? 'Close modules index' : 'إغلاق فهرس الشاشات'}
                onClick={() => setIsServicesHubOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {visibleTabs.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setIsServicesHubOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-lg border text-right transition-all cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900 font-bold shadow-xs'
                        : 'bg-slate-50/70 hover:bg-white text-slate-800 border-slate-200 font-semibold'
                    }`}
                  >
                    <span
                      className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-white/15 text-emerald-400'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="text-xs truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
