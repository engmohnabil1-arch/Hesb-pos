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

  // Gym and Beauty Salon do NOT have delivery drivers or home delivery!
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
      <nav className="relative z-10 border-b border-slate-200 bg-slate-50/95">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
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
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white hover:border-[#0F4C5C]/40 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-white' : 'text-[#0F4C5C]'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums ${
                          isActive
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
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
  // 1.5 BRANCH / SHIFT MANAGER NAVIGATION BAR (Operational + Floor Management, No Owner Net Profits/Settings)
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
        show: permissions?.manager?.canReceiveSupplies !== false,
      },
      {
        id: 'suppliers',
        label: suppliersLabel,
        icon: Truck,
        show: permissions?.manager?.canReceiveSupplies !== false,
      },
      {
        id: 'wholesale',
        label: wholesaleLabel,
        icon: Building2,
        show: permissions?.manager?.canApproveExpenses !== false,
      },
      {
        id: 'reports',
        label: 'التقارير وسجل الرقابة',
        icon: BarChart3,
        show: permissions?.manager?.canCloseShiftZReport !== false,
      },
    ];

    return (
      <nav className="relative z-10 border-b border-slate-200 bg-teal-50/60">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="flex flex-wrap items-center gap-2">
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
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F4C5C]/40 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#0F4C5C]'
                        }`}
                      />
                      <span>{tab.label}</span>
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums ${
                            isActive
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-teal-100/80 border border-teal-300 px-3 py-1 text-[11px] font-black text-[#0F4C5C]">
              🛡️ وضع مدير الفرع المناوب (صلاحية التعديل والإلغاء بدون كشف أرباح المالك)
            </span>
          </div>
        </div>
      </nav>
    );
  }

  // ============================================================================
  // 1.8 ACCOUNTANT NAVIGATION BAR (Reports, Inventory, Suppliers, Taxes & Expenses - No POS Selling or Settings)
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
        label: reportsLabel,
        icon: BarChart3,
        show: true,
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
        id: 'expenses',
        label: expensesLabel,
        icon: Wallet,
        show: true,
      },
      {
        id: 'wholesale',
        label: wholesaleLabel,
        icon: Building2,
        show: true,
      },
      {
        id: 'dashboard',
        label: dashboardLabel,
        icon: LayoutDashboard,
        show: true,
      },
    ];

    return (
      <nav className="relative z-10 border-b border-slate-200 bg-sky-50/70">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="flex flex-wrap items-center gap-2">
              {accountantTabs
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
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F4C5C]/40 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#0F4C5C]'
                        }`}
                      />
                      <span>{tab.label}</span>
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums ${
                            isActive
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
            <span className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-sky-100/90 border border-sky-300 px-3 py-1 text-[11px] font-black text-sky-900">
              📊 وضع المحاسب المالي (التقارير، المخزون، الموردين والضرائب فقط بدون كاشير أو تعديل إعدادات)
            </span>
          </div>
        </div>
      </nav>
    );
  }

  // ============================================================================
  // 2. ADMIN / MANAGEMENT NAVIGATION BAR (Clean Single-Row Workspace Bar)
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
      <nav className="relative z-10 border-b border-slate-200 bg-slate-50/95">
        <div className="mx-auto max-w-[1600px] px-2 sm:px-5">
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            {/* Tactile Workspace Tabs (Single smooth horizontal scroll on mobile, wrap on desktop) */}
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
                      className={`group flex items-center gap-1 sm:gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                        isActive
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50/50 hover:border-[#0F4C5C]/40 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isActive ? 'text-white' : 'text-[#0F4C5C]'
                        }`}
                      />
                      <span>{tab.label}</span>
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono font-black tabular-nums ${
                            isActive
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-amber-100 text-amber-900 border border-amber-300'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

              {/* Compact All Modules Drawer Trigger Inline at the End */}
              <button
                type="button"
                onClick={() => setIsServicesHubOpen(true)}
                className="flex items-center gap-1.5 rounded-xl border border-amber-300 bg-gradient-to-l from-amber-50 to-white hover:from-amber-100 hover:to-amber-50 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-black text-slate-900 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer ml-auto rtl:ml-0 rtl:mr-auto"
                title={isEn ? "All System Modules Index" : "فهرس جميع شاشات النظام"}
              >
                <LayoutGrid className="h-3.5 w-3.5 text-[#0F4C5C]" />
                <span>{isEn ? 'All Modules' : 'كل الشاشات'}</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Clean All-Modules Modal */}
      {isServicesHubOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setIsServicesHubOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center">
                  <LayoutGrid className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-black text-slate-900">
                  فهرس شاشات وإدارات نظام حِسبة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsServicesHubOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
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
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-right transition-all ${
                      isActive
                        ? 'bg-gradient-to-l from-[#0F4C5C] to-[#159A9C] text-white border-[#0F4C5C] font-black shadow-md'
                        : 'bg-slate-50 hover:bg-white hover:border-[#0F4C5C]/40 text-slate-800 border-slate-200 font-bold'
                    }`}
                  >
                    <span
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-[#0F4C5C] border border-slate-200'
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
