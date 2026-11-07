import React, { useState } from 'react';
import {
  ShoppingCart,
  Package,
  BarChart3,
  Utensils,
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
  Smartphone,
  Info,
} from 'lucide-react';
import {
  ActiveTab,
  UserRole,
  BusinessActivityMode,
  Dialect,
  KitchenWorkflowMode,
  AppPermissions,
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
  occupiedTablesCount?: number;
  activeDeliveriesCount?: number;
  kitchenWorkflow?: KitchenWorkflowMode;
  businessType?: BusinessActivityMode;
  onOpenShiftClosing?: () => void;
  permissions?: AppPermissions;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  dialect,
  lowStockCount = 0,
  kdsCount = 0,
  userRole,
  occupiedTablesCount = 0,
  activeDeliveriesCount = 0,
  kitchenWorkflow = 'printer_plus_kds',
  businessType = 'restaurant_cafe',
  permissions,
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
  const dashboardLabel = isEn ? 'Dashboard' : 'الرئيسية';
  const expensesLabel = isEn ? 'Expenses & Treasury' : 'المصروفات والخزينة';
  const reportsLabel = isEn ? 'Financial Reports' : 'التقارير المالية والضرائب';
  const settingsLabel = isEn ? 'Settings & RBAC' : 'الإعدادات والصلاحيات';
  const aboutLabel = isEn ? 'About System' : 'عن النظام';

  // ============================================================================
  // 1. CASHIER OPERATIONAL NAVIGATION BAR
  // ============================================================================
  if (userRole === 'cashier') {
    const cashierTabs: {
      id: ActiveTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      show: boolean;
    }[] = [
      {
        id: 'pos',
        label: posLabel,
        icon: ShoppingCart,
        show: true,
      },
      {
        id: 'tables',
        label: tablesLabel,
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
      },
      {
        id: 'kds',
        label: kdsLabel,
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
      },
      {
        id: 'inventory',
        label: isEn ? `${inventoryLabel} (Edit Menu)` : `${inventoryLabel} (تعديل المنيو)`,
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: Boolean(permissions?.cashier?.canEditPrices),
      },
    ];

    return (
      <nav className="relative z-10 border-b border-white/10 bg-[#0B101E]">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 py-2">
            {cashierTabs
              .filter((t) => t.show)
              .map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400/40 shadow-lg shadow-emerald-950/40'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-emerald-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="rounded-lg bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums shadow-xs">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      </nav>
    );
  }

  // ============================================================================
  // 1.5 BRANCH / SHIFT MANAGER NAVIGATION BAR
  // ============================================================================
  if (userRole === 'manager') {
    const managerTabs: {
      id: ActiveTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      show: boolean;
    }[] = [
      {
        id: 'dashboard',
        label: isEn ? 'Dashboard & Profits' : 'الرئيسية والأرباح',
        icon: LayoutDashboard,
        show: Boolean(permissions?.manager?.canViewNetProfits),
      },
      {
        id: 'pos',
        label: isEn ? `${posLabel} (Manager)` : `${posLabel} (صلاحية مدير)`,
        icon: ShoppingCart,
        show: true,
      },
      {
        id: 'tables',
        label: tablesLabel,
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
      },
      {
        id: 'kds',
        label: kdsLabel,
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
      },
      {
        id: 'inventory',
        label: inventoryLabel,
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: Boolean(permissions?.manager?.canEditMenu),
      },
      {
        id: 'expenses',
        label: 'المصروفات والنثريات',
        icon: Wallet,
        show: permissions?.manager?.canApproveExpenses !== false,
      },
      {
        id: 'staff',
        label: 'حضور الموظفين',
        icon: Users,
        show: true,
      },
      {
        id: 'reports',
        label: 'التقارير اليومية',
        icon: BarChart3,
        show: true,
      },
    ];

    return (
      <nav className="relative z-10 border-b border-white/10 bg-[#0B101E]">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 py-2">
            {managerTabs
              .filter((t) => t.show)
              .map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white border-cyan-400/40 shadow-lg'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-cyan-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="rounded-lg bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      </nav>
    );
  }

  // ============================================================================
  // 1.8 ACCOUNTANT ROLE NAVIGATION BAR
  // ============================================================================
  if (userRole === 'accountant') {
    const accountantTabs: {
      id: ActiveTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      show: boolean;
    }[] = [
      {
        id: 'reports',
        label: isEn ? 'Tax & Financial Audit' : 'التقارير والضرائب وجرد الورديات',
        icon: BarChart3,
        show: true,
      },
      {
        id: 'inventory',
        label: isEn ? 'Stock Valuations & COGS' : 'جرد المخزون وتكاليف المواد',
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: true,
      },
      {
        id: 'suppliers',
        label: isEn ? 'Suppliers Payables' : 'حسابات الموردين والشيكات',
        icon: Truck,
        show: true,
      },
      {
        id: 'wholesale',
        label: isEn ? 'Customer Receivables' : 'حسابات العملاء والآجل',
        icon: Building2,
        show: true,
      },
      {
        id: 'expenses',
        label: isEn ? 'General Ledger & Expenses' : 'المصروفات وقيود الخزينة',
        icon: Wallet,
        show: true,
      },
      {
        id: 'dashboard',
        label: isEn ? 'Executive Audit Overview' : 'المستشار المالي والأرباح',
        icon: LayoutDashboard,
        show: true,
      },
    ];

    return (
      <nav className="relative z-10 border-b border-white/10 bg-[#0B101E]">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="flex flex-wrap items-center gap-2">
              {accountantTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`group flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black whitespace-nowrap transition-all cursor-pointer border ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-sky-600 text-white border-indigo-400/40 shadow-lg'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-sky-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="rounded-lg bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-sky-500/15 border border-sky-500/30 px-3 py-1 text-[11px] font-black text-sky-300">
              <BarChart3 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>وضع المحاسب المالي (التقارير، المخزون، الموردين والضرائب)</span>
            </span>
          </div>
        </div>
      </nav>
    );
  }

  // ============================================================================
  // 2. ADMIN / MANAGEMENT NAVIGATION BAR
  // ============================================================================
  const adminTabs: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    show: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: dashboardLabel,
      icon: LayoutDashboard,
      show: true,
    },
    {
      id: 'pos',
      label: posLabel,
      icon: ShoppingCart,
      show: true,
    },
    {
      id: 'tables',
      label: tablesLabel,
      icon: RealTableIcon,
      badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
      show: showTables,
    },
    {
      id: 'delivery',
      label: deliveryLabel,
      icon: Bike,
      badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
      show: showDelivery,
    },
    {
      id: 'kds',
      label: kdsLabel,
      icon: Flame,
      badge: kdsCount > 0 ? kdsCount : undefined,
      show: showKds,
    },
    {
      id: 'inventory',
      label: inventoryLabel,
      icon: Package,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      show: true,
    },
    {
      id: 'suppliers',
      label: suppliersLabel,
      icon: Truck,
      show: true,
    },
    {
      id: 'wholesale',
      label: wholesaleLabel,
      icon: Building2,
      show: true,
    },
    {
      id: 'expenses',
      label: expensesLabel,
      icon: Wallet,
      show: true,
    },
    {
      id: 'staff',
      label: staffLabel,
      icon: Users,
      show: true,
    },
    {
      id: 'reports',
      label: reportsLabel,
      icon: BarChart3,
      show: true,
    },
    {
      id: 'permissions',
      label: settingsLabel,
      icon: Shield,
      show: true,
    },
    {
      id: 'about',
      label: aboutLabel,
      icon: Info,
      show: true,
    },
  ];

  const allModulesModalList = [...adminTabs.filter((t) => t.show)];

  return (
    <>
      <nav className="relative z-10 border-b border-white/10 bg-[#0B101E]">
        <div className="mx-auto max-w-[1680px] px-2 sm:px-6">
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            {/* Tactile Workspace Tabs */}
            <div className="flex items-center gap-1 sm:gap-1.5 flex-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap py-0.5">
              {adminTabs
                .filter((t) => t.show)
                .map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      className={`group flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                        isActive
                          ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white border-amber-400/40 shadow-lg'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-white' : 'text-amber-400'
                        }`}
                      />
                      <span>{tab.label}</span>
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span className="rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums bg-amber-400 text-slate-950">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

              {/* Compact All Modules Drawer Trigger */}
              <button
                type="button"
                onClick={() => setIsServicesHubOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black text-amber-300 whitespace-nowrap shrink-0 cursor-pointer ml-auto rtl:ml-0 rtl:mr-auto"
                title={isEn ? 'All System Modules Index' : 'فهرس جميع شاشات النظام'}
              >
                <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
                <span>{isEn ? 'All Modules' : 'كل الشاشات'}</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Luxury All-Modules Modal */}
      {isServicesHubOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4"
          onClick={() => setIsServicesHubOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#0F172A] p-5 shadow-2xl space-y-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-300 flex items-center justify-center">
                  <LayoutGrid className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-black text-white">
                  فهرس شاشات وإدارات منظومة حِسبة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsServicesHubOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {allModulesModalList.map((item) => {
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
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-600 to-amber-700 text-white border-amber-400/40 font-black shadow-md'
                        : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10 font-bold'
                    }`}
                  >
                    <span
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white/10 text-amber-300 border border-white/10'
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
