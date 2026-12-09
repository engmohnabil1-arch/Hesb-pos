import React, { useState, useEffect } from 'react';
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
  Info,
  PanelRightClose,
  PanelRightOpen,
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
import { getVisibleTabsForRole } from '../utils/tabVisibility';
import { RealTableIcon } from './DiningTableGraphic';
import { ModalShell } from './ui/SaasPrimitives';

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
  shortLabel: string;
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
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hesba_sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('hesba_sidebar_collapsed_v1', isSidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [isSidebarCollapsed]);

  const hasKitchenKds =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'patisserie_sweets' ||
    businessType === 'coffee_mill_only' ||
    businessType === 'both';

  const showKds =
    hasKitchenKds &&
    (kitchenWorkflow === 'printer_plus_kds' ||
      kitchenWorkflow === 'hybrid_printers_kds');

  const showTables =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'both';
  const isEn = normalizeLang(dialect) === 'en';

  const kdsLabel = isEn
    ? 'Kitchen Screen'
    : businessType === 'cafe_only'
    ? 'شاشة البار'
    : businessType === 'patisserie_sweets'
    ? 'شاشة المعمل والتورت'
    : businessType === 'coffee_mill_only'
    ? 'شاشة الفرن والبيكري'
    : 'شاشة المطبخ';

  const showDelivery =
    businessType !== 'gym_fitness' &&
    businessType !== 'beauty_salon';

  const posLabel = isEn
    ? 'Point of Sale'
    : businessType === 'gym_fitness'
    ? 'نقطة البيع والاشتراكات'
    : businessType === 'general_commercial'
    ? 'كاشير التجزئة العامة'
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
    : businessType === 'gym_fitness'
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

  let roleTabs: NavTabItem[] = [];

  if (userRole === 'cashier') {
    roleTabs = [
      { id: 'pos', label: posLabel, shortLabel: isEn ? 'POS' : 'الكاشير', icon: ShoppingCart, show: true, group: 'operations' },
      {
        id: 'tables',
        label: tablesLabel,
        shortLabel: isEn ? 'Tables' : 'الطاولات',
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        shortLabel: isEn ? 'Delivery' : 'التوصيل',
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        shortLabel: isEn ? 'KDS' : 'المطبخ',
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: isEn ? `${inventoryLabel} (Menu)` : `${inventoryLabel} (تعديل المنيو)`,
        shortLabel: isEn ? 'Menu' : 'الأصناف',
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
        shortLabel: isEn ? 'Home' : 'الرئيسية',
        icon: LayoutDashboard,
        show: Boolean(permissions?.manager?.canViewNetProfits),
        group: 'overview',
      },
      {
        id: 'pos',
        label: posLabel,
        shortLabel: isEn ? 'POS' : 'الكاشير',
        icon: ShoppingCart,
        show: true,
        group: 'operations',
      },
      {
        id: 'tables',
        label: tablesLabel,
        shortLabel: isEn ? 'Tables' : 'الطاولات',
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        shortLabel: isEn ? 'Delivery' : 'التوصيل',
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        shortLabel: isEn ? 'KDS' : 'المطبخ',
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: inventoryLabel,
        shortLabel: isEn ? 'Stock' : 'المخزون',
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: Boolean(permissions?.manager?.canEditMenu),
        group: 'finance',
      },
      {
        id: 'expenses',
        label: 'المصروفات والنثريات',
        shortLabel: isEn ? 'Expenses' : 'المصروفات',
        icon: Wallet,
        show: permissions?.manager?.canApproveExpenses !== false,
        group: 'finance',
      },
      {
        id: 'staff',
        label: 'حضور الموظفين',
        shortLabel: isEn ? 'Staff' : 'الموظفين',
        icon: Users,
        show: Boolean(permissions?.manager?.canViewNetProfits),
        group: 'system',
      },
      {
        id: 'reports',
        label: 'التقارير اليومية',
        shortLabel: isEn ? 'Reports' : 'التقارير',
        icon: BarChart3,
        show: Boolean(permissions?.manager?.canViewNetProfits),
        group: 'overview',
      },
    ];
  } else if (userRole === 'accountant') {
    roleTabs = [
      {
        id: 'reports',
        label: isEn ? 'Tax & Financial Audit' : 'التقارير والضرائب وجرد الورديات',
        shortLabel: isEn ? 'Reports' : 'التقارير',
        icon: BarChart3,
        show: true,
        group: 'overview',
      },
      {
        id: 'dashboard',
        label: isEn ? 'Executive Audit Overview' : 'المستشار المالي والأرباح',
        shortLabel: isEn ? 'Overview' : 'نظرة عامة',
        icon: LayoutDashboard,
        show: true,
        group: 'overview',
      },
      {
        id: 'inventory',
        label: isEn ? 'Stock Valuations & COGS' : 'جرد المخزون وتكاليف المواد',
        shortLabel: isEn ? 'Stock' : 'المخزون',
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: true,
        group: 'finance',
      },
      {
        id: 'suppliers',
        label: isEn ? 'Suppliers Payables' : 'حسابات الموردين والشيكات',
        shortLabel: isEn ? 'Suppliers' : 'الموردين',
        icon: Truck,
        show: true,
        group: 'finance',
      },
      {
        id: 'wholesale',
        label: isEn ? 'Customer Receivables' : 'حسابات العملاء والآجل',
        shortLabel: isEn ? 'Receivables' : 'الآجل',
        icon: Building2,
        show: true,
        group: 'finance',
      },
      {
        id: 'expenses',
        label: isEn ? 'General Ledger & Expenses' : 'المصروفات وقيود الخزينة',
        shortLabel: isEn ? 'Ledger' : 'الخزينة',
        icon: Wallet,
        show: true,
        group: 'finance',
      },
    ];
  } else {
    roleTabs = [
      { id: 'dashboard', label: dashboardLabel, shortLabel: isEn ? 'Home' : 'الرئيسية', icon: LayoutDashboard, show: true, group: 'overview' },
      { id: 'reports', label: reportsLabel, shortLabel: isEn ? 'Reports' : 'التقارير', icon: BarChart3, show: true, group: 'overview' },
      { id: 'pos', label: posLabel, shortLabel: isEn ? 'POS' : 'الكاشير', icon: ShoppingCart, show: true, group: 'operations' },
      {
        id: 'tables',
        label: tablesLabel,
        shortLabel: isEn ? 'Tables' : 'الطاولات',
        icon: RealTableIcon,
        badge: occupiedTablesCount > 0 ? occupiedTablesCount : undefined,
        show: showTables,
        group: 'operations',
      },
      {
        id: 'delivery',
        label: deliveryLabel,
        shortLabel: isEn ? 'Delivery' : 'التوصيل',
        icon: Bike,
        badge: activeDeliveriesCount > 0 ? activeDeliveriesCount : undefined,
        show: showDelivery,
        group: 'operations',
      },
      {
        id: 'kds',
        label: kdsLabel,
        shortLabel: isEn ? 'KDS' : 'المطبخ',
        icon: Flame,
        badge: kdsCount > 0 ? kdsCount : undefined,
        show: showKds,
        group: 'operations',
      },
      {
        id: 'inventory',
        label: inventoryLabel,
        shortLabel: isEn ? 'Stock' : 'المخزون',
        icon: Package,
        badge: lowStockCount > 0 ? lowStockCount : undefined,
        show: true,
        group: 'finance',
      },
      { id: 'suppliers', label: suppliersLabel, shortLabel: isEn ? 'Suppliers' : 'الموردين', icon: Truck, show: true, group: 'finance' },
      { id: 'wholesale', label: wholesaleLabel, shortLabel: isEn ? 'Clients' : 'العملاء', icon: Building2, show: true, group: 'finance' },
      { id: 'expenses', label: expensesLabel, shortLabel: isEn ? 'Treasury' : 'الخزينة', icon: Wallet, show: true, group: 'finance' },
      { id: 'staff', label: staffLabel, shortLabel: isEn ? 'Staff' : 'الموظفين', icon: Users, show: true, group: 'system' },
      { id: 'permissions', label: settingsLabel, shortLabel: isEn ? 'Settings' : 'الإعدادات', icon: Shield, show: true, group: 'system' },
      { id: 'about', label: aboutLabel, shortLabel: isEn ? 'About' : 'عن النظام', icon: Info, show: true, group: 'system' },
    ];
  }

  const allowedTabs = getVisibleTabsForRole(userRole, {
    showTables,
    showDelivery,
    showKds,
    cashierCanEditPrices: Boolean(permissions?.cashier?.canEditPrices),
    managerCanApproveExpenses: permissions?.manager?.canApproveExpenses !== false,
    managerCanViewNetProfits: Boolean(permissions?.manager?.canViewNetProfits),
    managerCanEditMenu: Boolean(permissions?.manager?.canEditMenu),
  });

  const visibleTabs = roleTabs.filter((tab) => {
    if (!tab.show) return false;
    if (!allowedTabs.includes(tab.id)) return false;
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

  const renderModulesModal = () => (
    <ModalShell
      isOpen={isServicesHubOpen}
      onClose={() => setIsServicesHubOpen(false)}
      title={isEn ? 'All System Modules Index' : 'فهرس شاشات وإدارات منظومة حِسبة'}
      subtitle={isEn ? 'Quick navigation across authorized workspaces' : 'انتقال سريع ومباشر بين جميع وحدات النظام المتاحة لصلاحيتك'}
      icon={<LayoutGrid className="h-4 w-4" />}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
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
              className={`flex items-center justify-between gap-2.5 p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)] font-bold'
                  : 'bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] font-semibold'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                </span>
                <span className="text-xs leading-snug truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </ModalShell>
  );

  // ============================================================================
  // MATERIAL DESIGN 3 NAVIGATION DRAWER / COLLAPSIBLE RAIL (lg+ Back-Office)
  // ============================================================================
  if (variant === 'sidebar') {
    return (
      <aside
        className={`hidden lg:flex shrink-0 flex-col border-l border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] overflow-y-auto py-4 select-none transition-[width] duration-150 ${
          isSidebarCollapsed ? 'w-[76px] px-2.5' : 'w-64 px-3.5'
        }`}
      >
        <div
          className={`pb-3.5 mb-3.5 border-b border-[var(--md-sys-color-outline-variant)] flex items-center gap-2 ${
            isSidebarCollapsed ? 'justify-center px-1' : 'justify-between px-2'
          }`}
        >
          {!isSidebarCollapsed && (
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                {isEn ? 'Management Workspace' : 'مساحة العمل الإدارية'}
              </div>
              <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] truncate mt-0.5">
                {userRole === 'accountant'
                  ? isEn
                    ? 'Financial Ledger'
                    : 'المراجعة والقيود المالية'
                  : userRole === 'manager'
                  ? isEn
                    ? 'Branch Operations'
                    : 'إدارة عمليات الفرع'
                  : isEn
                  ? 'Executive Management'
                  : 'الإدارة التنفيذية للمنشأة'}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed((prev) => !prev)}
            aria-label={isSidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
            title={isSidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
            className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isSidebarCollapsed ? (
              <PanelRightOpen className="h-4 w-4" />
            ) : (
              <PanelRightClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="space-y-4 flex-1">
          {groupMeta.map((g) => {
            const items = visibleTabs.filter((t) => t.group === g.key);
            if (items.length === 0) return null;
            return (
              <div key={g.key} className="space-y-1">
                {!isSidebarCollapsed && (
                  <div className="px-3 pb-1 text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                    {g.label}
                  </div>
                )}
                {items.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      title={tab.label}
                      onClick={() => onSelectTab(tab.id)}
                      className={`relative w-full flex items-center rounded-full transition-colors cursor-pointer ${
                        isSidebarCollapsed
                          ? 'justify-center px-2 py-2.5'
                          : 'justify-between gap-2 px-3.5 py-2.5 text-right'
                      } text-xs leading-snug ${
                        isActive
                          ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-extrabold'
                          : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)] font-medium'
                      }`}
                    >
                      <span className={`flex items-center min-w-0 ${isSidebarCollapsed ? '' : 'gap-2.5'}`}>
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-[var(--md-sys-color-primary)]'
                              : 'text-[var(--md-sys-color-on-surface-variant)]'
                          }`}
                        />
                        {!isSidebarCollapsed && (
                          <span className="leading-snug truncate">{tab.label}</span>
                        )}
                      </span>
                      {!isSidebarCollapsed && tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold tabular-nums shrink-0 ${
                            isActive
                              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                      {isSidebarCollapsed && tab.badge !== undefined && tab.badge > 0 && (
                        <span className="absolute top-1.5 left-1.5 h-2 w-2 rounded-full bg-[var(--hesba-warn)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {userRole === 'admin' && dedicatedMode !== 'pos' && dedicatedMode !== 'kds' && (
          <div className="pt-4 mt-5 border-t border-[var(--md-sys-color-outline-variant)]">
            <button
              type="button"
              title={isEn ? 'All Modules Index' : 'فهرس جميع الشاشات'}
              onClick={() => setIsServicesHubOpen(true)}
              className={`w-full flex items-center justify-center gap-2 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] py-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition cursor-pointer ${
                isSidebarCollapsed ? 'px-2' : 'px-3'
              }`}
            >
              <LayoutGrid className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
              {!isSidebarCollapsed && (
                <span>{isEn ? 'All Modules Index' : 'فهرس جميع الشاشات'}</span>
              )}
            </button>
          </div>
        )}

        {renderModulesModal()}
      </aside>
    );
  }

  // ============================================================================
  // MATERIAL DESIGN 3 OPERATIONAL TOP RAIL (Desktop POS / Tablet) +
  // COMPACT MOBILE BOTTOM NAVIGATION BAR (< md)
  // ============================================================================
  const mobileBarTabs = visibleTabs.slice(0, 4);
  const hasMoreTabsForMobile = visibleTabs.length > 4 || userRole === 'admin';

  return (
    <>
      {/* Tablet & Desktop Horizontal M3 Navigation Strip */}
      <nav className="hidden md:block relative z-10 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
        <div className="mx-auto max-w-[1680px] px-3 sm:px-5">
          <div className="flex items-center justify-between gap-2 py-1.5">
            <div className="flex items-center gap-1.5 flex-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap py-0.5">
              {visibleTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs whitespace-nowrap transition-colors shrink-0 cursor-pointer border ${
                      isActive
                        ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]/40 font-extrabold'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)] font-semibold'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive
                          ? 'text-[var(--md-sys-color-primary)]'
                          : 'text-[var(--md-sys-color-on-surface-variant)]'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums ${
                          isActive
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/60 text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]'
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
                  className="flex items-center gap-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 cursor-pointer mr-auto"
                  title={isEn ? 'All System Modules Index' : 'فهرس جميع شاشات النظام'}
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span>{isEn ? 'All Modules' : 'كل الشاشات'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Compact M3 Bottom Navigation Bar (Stays strictly within 15% viewport height cap) */}
      <nav
        aria-label={isEn ? 'Mobile navigation bar' : 'شريط التنقل السريع'}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[var(--md-sys-color-surface-container)]/95 backdrop-blur-md border-t border-[var(--md-sys-color-outline-variant)] px-1 flex items-center justify-around"
      >
        {mobileBarTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="relative flex-1 min-w-0 h-12 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <span
                className={`h-7 px-3.5 rounded-full flex items-center justify-center transition-colors ${
                  isActive
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
              </span>
              <span
                className={`text-[10px] leading-none truncate max-w-[68px] ${
                  isActive
                    ? 'font-extrabold text-[var(--md-sys-color-on-surface)]'
                    : 'font-semibold text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {tab.shortLabel}
              </span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="absolute top-0.5 left-1/2 translate-x-2 h-4 min-w-[16px] px-1 rounded-full bg-[var(--md-sys-color-error)] text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}

        {hasMoreTabsForMobile && (
          <button
            type="button"
            onClick={() => setIsServicesHubOpen(true)}
            className="flex-1 min-w-0 h-12 flex flex-col items-center justify-center gap-0.5 cursor-pointer text-[var(--md-sys-color-on-surface-variant)]"
          >
            <span className="h-7 px-3.5 rounded-full flex items-center justify-center">
              <LayoutGrid className="h-4 w-4 shrink-0" />
            </span>
            <span className="text-[10px] font-semibold leading-none truncate">
              {isEn ? 'More' : 'المزيد'}
            </span>
          </button>
        )}
      </nav>

      {renderModulesModal()}
    </>
  );
};
