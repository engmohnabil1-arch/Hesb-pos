import { BusinessActivityMode, SalonGenderMode } from './Product';

export type Dialect = 'ar' | 'en' | 'egyptian' | 'english';
export type AppLanguage = 'ar' | 'en';
export type ViewMode = 'tablet' | 'phone' | 'fullscreen' | 'code' | 'mobile';
export type ActiveTab =
  | 'dashboard'
  | 'pos'
  | 'tables'
  | 'delivery'
  | 'aggregators'
  | 'kds'
  | 'inventory'
  | 'wholesale'
  | 'suppliers'
  | 'expenses'
  | 'staff'
  | 'reports'
  | 'permissions'
  | 'code'
  | 'about';

export type UserRole = 'cashier' | 'manager' | 'accountant' | 'admin';

export type AppThemeId =
  | 'royal_gold'
  | 'morning_latte'
  | 'turquoise_copper'
  | 'roastery_emerald'
  | 'warm_mocha';

export type KitchenWorkflowMode =
  | 'dual_printers'
  | 'printer_plus_kds'
  | 'hybrid_printers_kds'
  | 'single_customer_print';

export type DeviceTargetEdition = 'cashier_edition' | 'owner_edition' | 'barista_kds';

export type SoftwareBrandId =
  | 'bunni_pro'
  | 'tahna_fengan'
  | 'barista_mill'
  | 'royal_bunn';

export type AppDedicatedMode = 'pos' | 'admin' | 'kds';

export interface SystemSetupConfig {
  deviceEdition: DeviceTargetEdition;
  kitchenWorkflow: KitchenWorkflowMode;
  themeId: AppThemeId;
  autoPrintOnCheckout: boolean;
  instantPrintSkipPreview?: boolean;
  allowCashierThemeSwitch: boolean;
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  eInvoiceSystem?: 'eta_egypt' | 'zatca_sa' | 'standard';
  lockAfterPrint?: boolean;
  showHijriDate?: boolean;
  language?: 'ar' | 'en';
  defaultDeliveryFee?: number;
  defaultOpeningFloat?: number;
  shiftOpenHour?: number;
  shiftCloseHour?: number;
  blindShiftClosing?: boolean;
  businessType?: BusinessActivityMode;
  salonGenderMode?: SalonGenderMode;
  softwareBrandId?: SoftwareBrandId;
  ownerAlertEmail?: string;
  maxDailyVoidsThreshold?: number;
  maxDiscountPercentThreshold?: number;
}

export interface AppPermissions {
  cashier: {
    allowDiscount: boolean;
    maxDiscountPercent: number;
    // OWNER DECISION: each limit can be switched into a PERMISSION (owner chooses which ones
    // bind) instead of always-on. Absent = historical behaviour (limit always applies).
    enforceMaxDiscount?: boolean;
    maxStoreCreditPercent: number;
    enforceMaxStoreCredit?: boolean;
    storeCreditValidityDays: number;
    enforceStoreCreditValidity?: boolean;
    allowVoid: boolean;
    allowManualDrawerOpen: boolean;
    canViewProfits: boolean;
    canEditPrices: boolean;
    canViewCustomerDatabase?: boolean;
    canAccessCallCenter?: boolean;
  };
  barista: {
    canPrepareOrders: boolean;
    canEditRecipes: boolean;
    canRecordRoastBatches: boolean;
  };
  manager: {
    canCloseShiftZReport: boolean;
    canReceiveSupplies: boolean;
    canApproveExpenses: boolean;
    canVoidAndRefund?: boolean;
    canEditMenu?: boolean;
    canViewNetProfits?: boolean;
  };
}

export interface Employee {
  id: string;
  biometricDeviceId?: string;
  name: string;
  username?: string;
  password?: string;
  role: 'head_roaster' | 'branch_manager' | 'senior_barista' | 'cashier' | 'accountant';
  phone: string;
  nationalId: string;
  branch: string;
  baseSalary: number;
  joinDate: string;
  shift: 'صباحي (7 ص - 3 م)' | 'مسائي (3 م - 11 م)' | 'مرن' | string;
  attendanceStatus: 'present' | 'absent' | 'leave';
  checkInTime?: string;
  checkOutTime?: string;
  lateMinutesToday?: number;
  overtimeHoursThisMonth?: number;
  lastShiftHours?: number;
  totalHoursThisMonth?: number;
  photoUrl: string;
  monthlyOrdersHandled: number;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  taxNumber: string;
  phone: string;
  isMainRoastery: boolean;
}

export interface GymMemberSubscription {
  id: string;
  memberCode: string;
  biometricDeviceId?: string;
  rfidCardCode?: string;
  name: string;
  phone: string;
  planName: string;
  firstJoinDate?: string;
  startDate: string;
  endDate: string;
  pricePaid: number;
  renewalsCountThisYear?: number;
  monthlyAttendanceCount?: number;
  totalAttendanceDays?: number;
  attendanceDates?: string[];
  reminderDaysBeforeExpiry?: number;
  remainingPtSessions: number;
  remainingInbodyCount: number;
  invitationsRemaining?: number;
  assignedPtCaptain?: string;
  lastPtSessionIso?: string;
  isFrozen: boolean;
  frozenAtDate?: string;
  frozenDaysRemaining?: number;
  lastWhatsappReminderSentIso?: string;
  lastCheckInIso?: string;
  notes?: string;
}

export interface PairedPosDevice {
  id: string;
  name: string;
  deviceType: 'cashier_pos' | 'admin_console' | 'kitchen_kds';
  branchId: string;
  branchName: string;
  activationCode: string;
  status: 'active' | 'deactivated';
  isOnline: boolean;
  lastSyncIso: string;
  activeCashierName?: string;
  pendingOfflineOrders?: number;
}
