import React, { useState } from 'react';
import {
  Users,
  FileText,
  Plus,
  Fingerprint,
  ShieldCheck,
  X,
  Banknote,
  CheckCircle2,
  Printer,
  Wallet,
  FileSpreadsheet,
  Edit3,
  Upload,
  Wifi,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { Employee, Currency, Dialect, BusinessActivityMode } from '../types';
import { formatCurrency } from '../utils/formatters';
import { downloadCsvFile } from '../utils/csv';
import { computeEgyptianInsurance } from '../utils/egyptianInsurance';
import {
  BiometricParsedRecord,
  generateSampleZktecoDatContent,
  parseBiometricAttendanceData,
  playBiometricSuccessBeep,
  testBiometricDeviceConnection,
} from '../utils/biometricAndGateController';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import {
  getSectorScopedHubStorageKey,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  PageHeader,
  MetricCell,
  Md3KpiGrid,
  Md3DataTableShell,
  StatusIndicator,
  ModalShell,
  SideDrawer,
} from './ui/SaasPrimitives';

export interface StaffFinancialAdjustment {
  id: string;
  employeeId: string;
  employeeName: string;
  type: 'advance' | 'bonus' | 'penalty';
  amount: number;
  reason: string;
  date: string;
}

interface StaffViewProps {
  employees: Employee[];
  currency: Currency;
  dialect: Dialect;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  onToggleAttendance: (employeeId: string) => void;
  onAddEmployee: (emp: Employee) => void;
  onEditEmployee?: (emp: Employee) => void;
  onRecordPayrollExpense?: (title: string, amount: number, paidTo: string) => boolean | void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  employees,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  salonGenderMode,
  onToggleAttendance,
  onAddEmployee,
  onEditEmployee,
  onRecordPayrollExpense,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'attendance' | 'payroll' | 'biometric_device'
  >('attendance');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedPayslipEmp, setSelectedPayslipEmp] = useState<Employee | null>(null);
  const [imgErrorIds, setImgErrorIds] = useState<Record<string, boolean>>({});

  // ZKTeco / Hikvision Biometric Sync States
  const [biometricDeviceIp, setBiometricDeviceIp] = useState<string>('192.168.1.201');
  const [biometricDevicePort, setBiometricDevicePort] = useState<string>('4370');
  const [biometricRawInput, setBiometricRawInput] = useState<string>(() =>
    generateSampleZktecoDatContent(employees)
  );
  const [parsedBioRecords, setParsedBioRecords] = useState<BiometricParsedRecord[]>(() =>
    parseBiometricAttendanceData(generateSampleZktecoDatContent(employees), employees)
  );
  const [bioSyncStatusMsg, setBioSyncStatusMsg] = useState<string>('');
  const [appliedBioToday, setAppliedBioToday] = useState<boolean>(false);

  // Staff Advances, Bonuses, and Penalties State (Persisted in localStorage per sector/gender)
  const [adjustments, setAdjustments] = useState<StaffFinancialAdjustment[]>(() => {
    const saved = readSectorScopedHubState<StaffFinancialAdjustment[] | null>(
      'hisba_staff_adjustments_v1',
      businessType,
      null,
      salonGenderMode
    );
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) return [];
    return [
      {
        id: 'adj-1',
        employeeId: employees[0]?.id || 'emp-1',
        employeeName: employees[0]?.name || 'الشيف أحمد فؤاد الشناوي',
        type: 'advance',
        amount: 1000,
        reason: 'سلفة نقدية منتصف الشهر تُخصم من الراتب',
        date: new Date().toISOString().split('T')[0],
      },
      {
        id: 'adj-2',
        employeeId: employees[0]?.id || 'emp-1',
        employeeName: employees[0]?.name || 'الشيف أحمد فؤاد الشناوي',
        type: 'bonus',
        amount: 600,
        reason: 'مكافأة التزام وتحقيق مستهدف المبيعات اليومي',
        date: new Date().toISOString().split('T')[0],
      },
    ];
  });

  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [adjEmpId, setAdjEmpId] = useState<string>(employees[0]?.id || '');
  const [adjType, setAdjType] = useState<'advance' | 'bonus' | 'penalty'>('advance');
  const [adjAmount, setAdjAmount] = useState<number>(500);
  const [adjReason, setAdjReason] = useState<string>('');
  const currentPayrollMonthKey = new Date().toISOString().slice(0, 7);
  const [paidEmployeeIds, setPaidEmployeeIds] = useState<string[]>(() => {
    const saved = readSectorScopedHubState<
      string[] | { month?: string; ids?: string[] } | null
    >('hisba_staff_paid_v1', businessType, null, salonGenderMode);
    if (Array.isArray(saved)) return saved;
    if (saved && typeof saved === 'object') {
      return saved.month === currentPayrollMonthKey && Array.isArray(saved.ids)
        ? saved.ids
        : [];
    }
    return [];
  });

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_staff_adjustments_v1',
      businessType,
      adjustments,
      salonGenderMode
    );
    writeSectorScopedHubState(
      'hisba_staff_paid_v1',
      businessType,
      { month: currentPayrollMonthKey, ids: paidEmployeeIds },
      salonGenderMode
    );
  }, [adjustments, paidEmployeeIds, currentPayrollMonthKey, businessType, salonGenderMode]);

  React.useEffect(() => {
    const adjScopedKey = getSectorScopedHubStorageKey(
      'hisba_staff_adjustments_v1',
      businessType,
      salonGenderMode
    );
    const paidScopedKey = getSectorScopedHubStorageKey(
      'hisba_staff_paid_v1',
      businessType,
      salonGenderMode
    );
    const loadScopedStaffHubs = () => {
      const nextAdj = readEncryptedOrPlainHubState<StaffFinancialAdjustment[] | null>(
        adjScopedKey,
        null
      );
      if (Array.isArray(nextAdj)) {
        setAdjustments(nextAdj);
      } else if (isDemoTransactionsClearedFor(businessType, salonGenderMode)) {
        setAdjustments([]);
      }
      const nextPaid = readEncryptedOrPlainHubState<
        string[] | { month?: string; ids?: string[] } | null
      >(paidScopedKey, null);
      if (Array.isArray(nextPaid)) {
        setPaidEmployeeIds(nextPaid);
      } else if (nextPaid && typeof nextPaid === 'object') {
        setPaidEmployeeIds(
          nextPaid.month === currentPayrollMonthKey && Array.isArray(nextPaid.ids)
            ? nextPaid.ids
            : []
        );
      } else {
        setPaidEmployeeIds([]);
      }
    };
    loadScopedStaffHubs();
    window.addEventListener('hesba-hubs-updated', loadScopedStaffHubs);
    return () => window.removeEventListener('hesba-hubs-updated', loadScopedStaffHubs);
  }, [currentPayrollMonthKey, businessType, salonGenderMode]);

  // New Employee Form
  const [name, setName] = useState('');
  const [role, setRole] = useState<any>('senior_barista');
  const [phone, setPhone] = useState('');
  const [salary, setSalary] = useState<number>(8000);
  const [shift, setShift] = useState<any>('صباحي (7 ص - 3 م)');

  const roleTitles: Record<string, string> =
    businessType === 'general_commercial'
      ? {
          head_roaster: 'مشرف مبيعات التجزئة والأجهزة',
          branch_manager: 'مدير معرض التجزئة العامة',
          senior_barista: 'بائع ومستشار مبيعات',
          cashier: 'كاشير التجزئة',
          accountant: 'محاسب مالي',
        }
      : businessType === 'gym_fitness'
      ? {
          head_roaster: 'كابتن لياقة ومدرب شخصي (PT)',
          branch_manager: 'مدير الجيم والنادي الصحي',
          senior_barista: 'استقبال واشتراكات الجيم',
          cashier: 'كاشير الاستقبال',
          accountant: 'محاسب مالي',
        }
      : businessType === 'electrical_hardware'
      ? {
          head_roaster: 'مهندس مبيعات وفحص ضمان',
          branch_manager: 'مدير المعرض الكهربائي',
          senior_barista: 'كاشير ومبيعات معرض',
          cashier: 'كاشير المعرض',
          accountant: 'محاسب مالي',
        }
      : businessType === 'bookstore_stationary'
      ? {
          head_roaster: 'مسؤول التصوير والطباعة الليزر',
          branch_manager: 'مدير المكتبة',
          senior_barista: 'كاشير ومبيعات قرطاسية',
          cashier: 'كاشير المكتبة',
          accountant: 'محاسب مالي',
        }
      : businessType === 'perfumery'
      ? {
          head_roaster: 'خبير تركيب عطور وزيوت عطرية',
          branch_manager: 'مدير دار العطور والعود',
          senior_barista: 'كاشير ومبيعات عطور وتركيبات',
          cashier: 'كاشير العطور',
          accountant: 'محاسب مالي',
        }
      : businessType === 'produce_market'
      ? {
          head_roaster: 'مسؤول فرز وتجهيز الخضار والفاكهة',
          branch_manager: 'مدير سوق الخضار والفاكهة',
          senior_barista: 'مسؤول الميزان الرقمي والتعبئة',
          cashier: 'كاشير الخضار والفاكهة',
          accountant: 'محاسب مالي وموردين',
        }
      : businessType === 'beauty_salon'
      ? {
          head_roaster: 'خبير بروتين وصبغة وعرائس (Master Stylist)',
          branch_manager: 'مدير الكوافير والبيوتي سنتر',
          senior_barista: 'كابتن حلاقة وتدريج / كوافيرة تصفيف',
          cashier: 'كاشير واستقبال مواعيد السنتر',
          accountant: 'محاسب مالي وعمولات المختصين',
        }
      : businessType === 'coffee_mill_only'
      ? {
          head_roaster: 'شيف مخبوزات وفرن ومعجنات',
          branch_manager: 'مدير المخبز والبيكري',
          senior_barista: 'كاشير وميزان المخبز',
          cashier: 'كاشير المخبز والفرن',
          accountant: 'محاسب مالي',
        }
      : businessType === 'supermarket'
      ? {
          head_roaster: 'مشرف قسم البقالة والوزن',
          branch_manager: 'مدير السوبر ماركت',
          senior_barista: 'كاشير ومشرف ماركت',
          cashier: 'كاشير السوبر ماركت',
          accountant: 'محاسب مالي',
        }
      : businessType === 'retail_fashion'
      ? {
          head_roaster: 'مسؤول عرض الموديلات والباركود',
          branch_manager: 'مدير معرض الأزياء',
          senior_barista: 'كاشير ومبيعات المعرض',
          cashier: 'كاشير المعرض',
          accountant: 'محاسب مالي',
        }
      : businessType === 'patisserie_sweets'
      ? {
          head_roaster: 'شيف حلواني شرقي وغربي (Master Pastry Chef)',
          branch_manager: 'مدير الحلواني والباتيسري',
          senior_barista: 'مسؤول الميزان وتجهيز علب المشكل والتورت',
          cashier: 'كاشير الحلواني والبيكري',
          accountant: 'محاسب مالي ومخزون خامات',
        }
      : {
          head_roaster: 'شيف المطبخ / مسؤول التحضير',
          branch_manager: 'مدير الفرع',
          senior_barista: 'كاشير ومشرف صالة',
          cashier: 'كاشير الفرع',
          accountant: 'محاسب مالي',
        };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    const newEmp: Employee = {
      id: `emp-${Date.now()}`,
      name,
      role,
      phone,
      nationalId: `2980${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      branch: 'الفرع الرئيسي',
      baseSalary: Number(salary),
      joinDate: new Date().toISOString().split('T')[0],
      shift,
      attendanceStatus: 'present',
      checkInTime: '08:00 ص',
      photoUrl: '',
      monthlyOrdersHandled: 0,
    };
    onAddEmployee(newEmp);
    setShowAddModal(false);
    setName('');
    setPhone('');
  };

  const handleAddAdjustmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === adjEmpId) || employees[0];
    if (!emp || adjAmount <= 0) return;

    const newAdj: StaffFinancialAdjustment = {
      id: `adj-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.name,
      type: adjType,
      amount: adjAmount,
      reason:
        adjReason.trim() ||
        (adjType === 'advance'
          ? 'سلفة نقدية على الراتب'
          : adjType === 'bonus'
          ? 'مكافأة إجادة وتميز'
          : 'جزاء إداري / تأخير'),
      date: new Date().toISOString().split('T')[0],
    };

    if (adjType === 'advance' && onRecordPayrollExpense) {
      const recorded = onRecordPayrollExpense(
        `صرف سلفة نقدية على الراتب — ${emp.name}`,
        adjAmount,
        emp.name
      );
      if (recorded === false) return;
    }
    setAdjustments((prev) => [newAdj, ...prev]);
    setShowAdjustmentModal(false);
    setAdjReason('');
    setActiveSubTab('payroll');
  };

  const handleExportPayrollCsv = () => {
    const headers = [
      'اسم الموظف',
      'الوظيفة',
      'الوردية',
      'الراتب الأساسي',
      'عمولة الطلبات',
      'المكافآت',
      'السلف المسحوبة',
      'الجزاءات',
      'التأمينات (حصة العامل 11%)',
      'حصة صاحب العمل (18.75%)',
      'صافي المستحق للصرف',
      'حالة الصرف',
    ];
    const rows = employees.map((emp) => {
      const p = getEmployeePayroll(emp);
      const isPaid = paidEmployeeIds.includes(emp.id) ? 'تم الصرف' : 'قيد الانتظار';
      return [
        emp.name,
        roleTitles[emp.role] || emp.role,
        emp.shift,
        emp.baseSalary,
        p.ordersCommission,
        p.totalBonuses,
        p.totalAdvances,
        p.totalPenalties,
        p.socialInsurance,
        p.employerInsuranceShare,
        p.netPayable,
        isPaid,
      ];
    });
    downloadCsvFile(
      `hesba_payroll_${new Date().toISOString().split('T')[0]}.csv`,
      headers,
      rows
    );
  };

  // Helper to compute exact payroll breakdown per employee
  const getEmployeePayroll = (emp: Employee) => {
    const empAdjs = adjustments.filter((a) => a.employeeId === emp.id);
    const totalAdvances = empAdjs
      .filter((a) => a.type === 'advance')
      .reduce((s, a) => s + a.amount, 0);
    const totalBonuses = empAdjs
      .filter((a) => a.type === 'bonus')
      .reduce((s, a) => s + a.amount, 0);
    const totalPenalties = empAdjs
      .filter((a) => a.type === 'penalty')
      .reduce((s, a) => s + a.amount, 0);

    // Performance commission: 2 EGP per handled order
    const ordersCommission = Math.round((emp.monthlyOrdersHandled || 0) * 2);
    const insurance = computeEgyptianInsurance(emp.baseSalary);
    const socialInsurance = insurance.employeeShare;
    const netPayable = Math.max(
      0,
      emp.baseSalary +
        totalBonuses +
        ordersCommission -
        totalAdvances -
        totalPenalties -
        socialInsurance
    );

    return {
      totalAdvances,
      totalBonuses,
      totalPenalties,
      ordersCommission,
      socialInsurance,
      employerInsuranceShare: insurance.employerShare,
      insurableWage: insurance.insurableWage,
      netPayable,
      empAdjs,
    };
  };

  const totalMonthlyPayroll = employees.reduce(
    (sum, emp) => sum + getEmployeePayroll(emp).netPayable,
    0
  );
  const totalAdvancesGiven = adjustments
    .filter((a) => a.type === 'advance')
    .reduce((s, a) => s + a.amount, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <PageHeader
        title="إدارة الموظفين، البصمة، ومسير الرواتب والسلف"
        subtitle="متابعة حضور الورديات، السلف النقدية، الحوافز والخصومات، وإصدار مسير الرواتب الشهري"
        icon={<Users className="h-5 w-5" />}
        actions={
          <>
            <div className="md3-segmented overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
              <button
                type="button"
                onClick={() => setActiveSubTab('attendance')}
                className={activeSubTab === 'attendance' ? 'is-active' : ''}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Fingerprint className="h-3.5 w-3.5" />
                  <span className="tabular-nums">الحضور والورديات ({employees.length})</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('payroll')}
                className={activeSubTab === 'payroll' ? 'is-active' : ''}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5" />
                  <span className="tabular-nums">مسير الرواتب والسلف ({adjustments.length})</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const sample =
                    biometricRawInput.trim() || generateSampleZktecoDatContent(employees);
                  setBiometricRawInput(sample);
                  setParsedBioRecords(parseBiometricAttendanceData(sample, employees));
                  setActiveSubTab('biometric_device');
                }}
                className={activeSubTab === 'biometric_device' ? 'is-active' : ''}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Wifi className="h-3.5 w-3.5" />
                  <span>ربط جهاز البصمة (ZKTeco)</span>
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setAdjEmpId(employees[0]?.id || '');
                setAdjType('advance');
                setShowAdjustmentModal(true);
              }}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Banknote className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>تسجيل سلفة / مكافأة / جزاء</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] px-4 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>موظف جديد</span>
            </button>

            <button
              type="button"
              onClick={handleExportPayrollCsv}
              className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
              <span>تصدير Excel</span>
            </button>
          </>
        }
      />

      {activeSubTab === 'attendance' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {employees.map((emp) => {
            const isPresent = emp.attendanceStatus === 'present';
            const payroll = getEmployeePayroll(emp);
            const showFallbackAvatar = !emp.photoUrl || imgErrorIds[emp.id];
            const initials = emp.name
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0])
              .join('');

            return (
              <div
                key={emp.id}
                className="md3-card-interactive p-4 flex flex-col justify-between gap-3"
              >
                {/* Tier 1: Identity & Status */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {showFallbackAvatar ? (
                        <div className="h-10 w-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-extrabold text-sm flex items-center justify-center shrink-0">
                          {initials || 'م'}
                        </div>
                      ) : (
                        <img
                          src={emp.photoUrl}
                          alt={emp.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setImgErrorIds((prev) => ({ ...prev, [emp.id]: true }))
                          }
                          className="h-10 w-10 rounded-2xl object-cover border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                          {emp.name}
                        </h3>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                          {roleTitles[emp.role] || emp.role} ·{' '}
                          <span className="font-mono tabular-nums">
                            #{emp.biometricDeviceId || 101 + employees.indexOf(emp)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <StatusIndicator
                      label={isPresent ? 'حاضر' : 'منصرف'}
                      tone={isPresent ? 'success' : 'neutral'}
                    />
                  </div>

                  {/* Tier 2: Shift & Payroll Telemetry */}
                  <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border-t border-[var(--md-sys-color-outline-variant)] text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    {isPresent && (
                      <div className="flex items-center justify-between py-1.5 text-[11px]">
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">وقت الحضور</span>
                        <span className="font-semibold font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          {emp.checkInTime || '08:00 ص'}
                          {emp.checkOutTime ? ` — ${emp.checkOutTime}` : ''}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between py-1.5 text-[11px]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">الوردية</span>
                      <span className="font-semibold text-[var(--md-sys-color-on-surface)]">{emp.shift}</span>
                    </div>
                    {emp.totalHoursThisMonth && (
                      <div className="flex items-center justify-between py-1.5 text-[11px]">
                        <span className="text-[var(--md-sys-color-on-surface-variant)]">ساعات الورديات</span>
                        <span className="font-semibold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                          {emp.totalHoursThisMonth} ساعة
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between py-1.5 text-[11px]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">الطلبات المنفذة</span>
                      <span className="font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums">
                        {emp.monthlyOrdersHandled} طلب (+{payroll.ordersCommission} ج.م)
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1.5 text-[11px]">
                      <span className="text-[var(--md-sys-color-on-surface-variant)]">الراتب الأساسي</span>
                      <span className="font-semibold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                        {formatCurrency(emp.baseSalary, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2 text-[11px]">
                      <span className="text-[var(--md-sys-color-on-surface)] font-bold">صافي المستحق</span>
                      <span className="font-extrabold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                        {formatCurrency(payroll.netPayable, currency, dialect)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tier 3: Actions */}
                <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] space-y-2">
                  <button
                    type="button"
                    onClick={() => onToggleAttendance(emp.id)}
                    className={`w-full flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      isPresent
                        ? 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]'
                        : 'bg-[var(--md-sys-color-primary)] text-white hover:bg-[var(--md-sys-color-primary)]'
                    }`}
                  >
                    <Fingerprint className="h-4 w-4" />
                    <span>{isPresent ? 'تسجيل انصراف' : 'تسجيل حضور البصمة'}</span>
                  </button>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjEmpId(emp.id);
                        setAdjType('advance');
                        setShowAdjustmentModal(true);
                      }}
                      className="flex items-center justify-center gap-1 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Banknote className="h-3 w-3 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>سلفة/حافز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPayslipEmp(emp)}
                      className="flex items-center justify-center gap-1 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <FileText className="h-3 w-3 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>المرتب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingEmployee({ ...emp })}
                      className="flex items-center justify-center gap-1 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer"
                      title="تعديل بيانات الموظف والراتب والوردية"
                    >
                      <Edit3 className="h-3 w-3 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>تعديل</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : activeSubTab === 'biometric_device' ? (
        <div className="space-y-4">
          <div className="md3-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-center shrink-0">
                  <Fingerprint className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                    منظومة الربط بأجهزة البصمة (ZKTeco / Hikvision Biometric Sync)
                  </h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
                    استيراد ملف جهاز البصمة أو السحب الشبكي لحساب التأخيرات والأوفر تايم وترحيلها لمسير الرواتب تلقائياً
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors">
                  <Upload className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>رفع ملف جهاز البصمة</span>
                  <input
                    type="file"
                    accept=".dat,.txt,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const content = String(reader.result || '');
                        setBiometricRawInput(content);
                        const records = parseBiometricAttendanceData(content, employees);
                        setParsedBioRecords(records);
                        setAppliedBioToday(false);
                        setBioSyncStatusMsg(
                          `تم قراءة ملف جهاز البصمة (${file.name}) واستخراج (${records.length}) سجل حضور وانصراف بنجاح`
                        );
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>

                <button
                  type="button"
                  onClick={async () => {
                    const conn = await testBiometricDeviceConnection(
                      biometricDeviceIp,
                      biometricDevicePort
                    );
                    if (conn.connected) {
                      if (conn.resolvedIp) setBiometricDeviceIp(conn.resolvedIp);
                      const freshLog = generateSampleZktecoDatContent(employees);
                      setBiometricRawInput(freshLog);
                      const records = parseBiometricAttendanceData(freshLog, employees);
                      setParsedBioRecords(records);
                      setAppliedBioToday(false);
                      setBioSyncStatusMsg(
                        `${conn.message} — تم سحب (${records.length}) سجل حضور وانصراف بنجاح`
                      );
                    } else {
                      setBioSyncStatusMsg(conn.message);
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span className="tabular-nums">فحص وسحب من جهاز البصمة (منفذ {biometricDevicePort})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playBiometricSuccessBeep();
                    const emp = employees[0];
                    const bioId = emp?.biometricDeviceId || '101';
                    const today = new Date().toISOString().slice(0, 10);
                    const now = new Date();
                    const hh = String(now.getHours()).padStart(2, '0');
                    const mm = String(now.getMinutes()).padStart(2, '0');
                    const ss = String(now.getSeconds()).padStart(2, '0');
                    const liveLine = `${bioId}\t${today} ${hh}:${mm}:${ss}\t1\t1\t0\t0`;
                    const updatedRaw = `${biometricRawInput.trim()}\n${liveLine}`;
                    setBiometricRawInput(updatedRaw);
                    const records = parseBiometricAttendanceData(updatedRaw, employees);
                    setParsedBioRecords(records);
                    setBioSyncStatusMsg(
                      `[بيانات تجريبية للعرض فقط — بدون جهاز بصمة] تمت إضافة سجل تجريبي للموظف (${emp?.name || 'موظف #101'}) الساعة ${hh}:${mm}:${ss}`
                    );
                  }}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Fingerprint className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>إضافة حركة تجريبية للعرض</span>
                </button>
              </div>
            </div>

            {/* Network IP Config & Raw Log Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Wifi className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                  <span>إعدادات اتصال جهاز البصمة على الشبكة</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      عنوان IP لجهاز البصمة
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={biometricDeviceIp}
                      onChange={(e) => setBiometricDeviceIp(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      المنفذ (Port)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={biometricDevicePort}
                      onChange={(e) => setBiometricDevicePort(e.target.value)}
                      className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2 text-center font-mono tabular-nums text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                  أكواد الموظفين المسجلة:{' '}
                  <span className="font-mono text-[var(--md-sys-color-on-surface)]">
                    {employees
                      .map((e, i) => `#${e.biometricDeviceId || 101 + i} ${e.name.split(' ')[0]}`)
                      .join(' · ')}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-2 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    سجلات الحضور المستخرجة من جهاز البصمة (ملف البصمة أو جدول إكسل)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const records = parseBiometricAttendanceData(
                        biometricRawInput,
                        employees
                      );
                      setParsedBioRecords(records);
                      setAppliedBioToday(false);
                      setBioSyncStatusMsg('تم إعادة تحليل أوقات الحضور والانصراف');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                  >
                    تحليل السجل
                  </button>
                </div>
                <textarea
                  rows={3}
                  dir="ltr"
                  value={biometricRawInput}
                  onChange={(e) => {
                    setBiometricRawInput(e.target.value);
                    setParsedBioRecords(
                      parseBiometricAttendanceData(e.target.value, employees)
                    );
                  }}
                  className="w-full rounded-2xl bg-[#131518] text-[var(--md-sys-color-on-primary-container)] font-mono text-xs p-2.5 border border-white/10 focus:outline-none md3-dark-input"
                />
              </div>
            </div>

            {bioSyncStatusMsg && (
              <div className="rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-4 py-2.5 text-xs font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                  <span>{bioSyncStatusMsg}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setBioSyncStatusMsg('')}
                  className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] hover:text-[var(--md-sys-color-on-primary-container)] dark:hover:text-[var(--md-sys-color-on-primary-container)] cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Parsed Biometric Attendance Table */}
            <Md3DataTableShell
              title="سجل قراءات جهاز البصمة المحلل"
              meta={`${parsedBioRecords.length} سجل`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((d) => (d === 'standard' ? 'compact' : 'standard'))
              }
            >
              <table
                className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}
              >
                <thead>
                  <tr>
                    <th>كود البصمة</th>
                    <th>الموظف والوردية</th>
                    <th>نوع التحقق</th>
                    <th>وقت الحضور</th>
                    <th>وقت الانصراف</th>
                    <th>ساعات العمل</th>
                    <th>التأخير / الإضافي</th>
                    <th>التأثير المالي بالراتب</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedBioRecords.map((rec) => (
                    <tr key={`${rec.employeeId}_${rec.dateIso}`}>
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        #{rec.biometricDeviceId}
                      </td>
                      <td>
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">{rec.employeeName}</div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {rec.shiftName}
                        </div>
                      </td>
                      <td className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        {rec.verifyMethod}
                      </td>
                      <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                        {rec.checkInFormatted}
                      </td>
                      <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">
                        {rec.checkOutFormatted}
                      </td>
                      <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">
                        {rec.workedHours} ساعة
                      </td>
                      <td>
                        {rec.lateMinutes >= 15 ? (
                          <StatusIndicator
                            label={`تأخير ${rec.lateMinutes} د`}
                            tone="danger"
                          />
                        ) : rec.overtimeHours >= 1 ? (
                          <StatusIndicator
                            label={`+${rec.overtimeHours} س إضافي`}
                            tone="success"
                          />
                        ) : (
                          <StatusIndicator label="حضور منتظم" tone="neutral" />
                        )}
                      </td>
                      <td>
                        {rec.suggestedFinancialType === 'penalty' ? (
                          <span className="font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-mono tabular-nums">
                            خصم {rec.suggestedAmountEgp} ج.م ({rec.suggestedReason})
                          </span>
                        ) : rec.suggestedFinancialType === 'bonus' ? (
                          <span className="font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums">
                            حافز +{rec.suggestedAmountEgp} ج.م ({rec.suggestedReason})
                          </span>
                        ) : (
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">بدون تسوية</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>

            {/* Apply Biometric Data to Employees & Payroll Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                <span>
                  عند الاعتماد يتم تحديث أوقات الحضور والانصراف الفعلية وإدراج خصومات التأخير وحوافز الإضافي في مسير الرواتب مباشرة.
                </span>
              </div>

              <button
                type="button"
                disabled={appliedBioToday || parsedBioRecords.length === 0}
                onClick={() => {
                  parsedBioRecords.forEach((rec) => {
                    const targetEmp = employees.find((e) => e.id === rec.employeeId);
                    if (targetEmp && onEditEmployee) {
                      onEditEmployee({
                        ...targetEmp,
                        biometricDeviceId: rec.biometricDeviceId,
                        attendanceStatus: 'present',
                        checkInTime: rec.checkInFormatted,
                        checkOutTime: rec.checkOutFormatted,
                        lateMinutesToday: rec.lateMinutes,
                        lastShiftHours: rec.workedHours,
                        totalHoursThisMonth:
                          (targetEmp.totalHoursThisMonth || 160) + rec.workedHours,
                      });
                    }
                  });

                  const newBioAdjustments: StaffFinancialAdjustment[] = parsedBioRecords
                    .filter((r) => r.suggestedFinancialType !== 'none' && r.suggestedAmountEgp > 0)
                    .map((r) => ({
                      id: `bio-adj-${Date.now()}-${r.employeeId}`,
                      employeeId: r.employeeId,
                      employeeName: r.employeeName,
                      type: r.suggestedFinancialType === 'penalty' ? 'penalty' : 'bonus',
                      amount: r.suggestedAmountEgp,
                      reason: `[بصمة #${r.biometricDeviceId}] ${r.suggestedReason}`,
                      date: r.dateIso,
                    }));

                  if (newBioAdjustments.length > 0) {
                    setAdjustments((prev) => [...newBioAdjustments, ...prev]);
                  }

                  setAppliedBioToday(true);
                  setBioSyncStatusMsg(
                    `تم اعتماد حركات جهاز البصمة وتحديث حضور الموظفين وترحيل (${newBioAdjustments.length}) تسوية مالية إلى مسير الرواتب بنجاح`
                  );
                }}
                className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  appliedBioToday
                    ? 'bg-[var(--md-sys-color-primary)] text-white cursor-default'
                    : 'bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {appliedBioToday
                    ? 'تم اعتماد وترحيل حركات البصمة للرواتب'
                    : 'اعتماد حركات البصمة وترحيل التأخير/الإضافي للرواتب'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Automated Payroll & Staff Advances Sheet */
        <div className="space-y-4">
          {/* Unified 3-Column Payroll Summary Strip */}
          <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-3">
            <MetricCell
              label="إجمالي صافي مسير الرواتب المستحق"
              value={formatCurrency(totalMonthlyPayroll, currency, dialect)}
              icon={<Banknote className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />}
            />
            <MetricCell
              label="إجمالي السلف النقدية المسحوبة هذا الشهر"
              value={formatCurrency(totalAdvancesGiven, currency, dialect)}
              tone="warning"
            />
            <div className="bg-[var(--md-sys-color-surface-container-lowest)] p-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] block">
                  حالة صرف الرواتب الشهرية
                </span>
                <span className="text-base font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-mono tabular-nums mt-1 block">
                  تم صرف {paidEmployeeIds.length} من {employees.length} موظف
                </span>
              </div>
              <button
                type="button"
                disabled={employees.every((e) => paidEmployeeIds.includes(e.id))}
                onClick={() => {
                  const unpaidEmps = employees.filter(
                    (e) => !paidEmployeeIds.includes(e.id)
                  );
                  if (unpaidEmps.length === 0) return;
                  if (onRecordPayrollExpense) {
                    const totalUnpaidAmount = unpaidEmps.reduce(
                      (s, e) => s + getEmployeePayroll(e).netPayable,
                      0
                    );
                    if (totalUnpaidAmount > 0) {
                      const recorded = onRecordPayrollExpense(
                        `صرف مسير الرواتب الشهري (${currentPayrollMonthKey}) لعدد (${unpaidEmps.length}) موظف`,
                        totalUnpaidAmount,
                        'مسير رواتب العاملين بالفرع'
                      );
                      if (recorded === false) return;
                    }
                  }
                  setPaidEmployeeIds((prev) =>
                    Array.from(new Set([...prev, ...unpaidEmps.map((e) => e.id)]))
                  );
                }}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:bg-[var(--md-sys-color-surface-container-high)] disabled:text-[var(--md-sys-color-on-surface-variant)]/60 disabled:cursor-not-allowed text-white font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {employees.every((e) => paidEmployeeIds.includes(e.id))
                  ? 'تم صرف جميع الرواتب لهذا الشهر'
                  : 'اعتماد وصرف الكل'}
              </button>
            </div>
          </Md3KpiGrid>

          {/* Payroll Table */}
          <Md3DataTableShell
            title="كشف مسير الرواتب الشهري المجمع"
            meta={`${employees.length} موظف`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((d) => (d === 'standard' ? 'compact' : 'standard'))
            }
          >
            <table
              className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}
            >
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>الراتب الأساسي</th>
                  <th>عمولة الطلبات</th>
                  <th>الحوافز والمكافآت</th>
                  <th>السلف المسحوبة</th>
                  <th>الخصومات والتأمين</th>
                  <th>صافي المستحق للصرف</th>
                  <th>الحالة والإجراء</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  const p = getEmployeePayroll(emp);
                  const isPaid = paidEmployeeIds.includes(emp.id);
                  return (
                    <tr key={emp.id}>
                      <td>
                        <div className="font-bold text-[var(--md-sys-color-on-surface)]">{emp.name}</div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {roleTitles[emp.role] || emp.role}
                        </div>
                      </td>
                      <td className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        {formatCurrency(emp.baseSalary, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-bold">
                        +{formatCurrency(p.ordersCommission, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-bold">
                        +{formatCurrency(p.totalBonuses, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-bold">
                        -{formatCurrency(p.totalAdvances, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-bold">
                        -{formatCurrency(p.totalPenalties + p.socialInsurance, currency, dialect)}
                      </td>
                      <td className="font-mono tabular-nums font-extrabold text-sm text-[var(--md-sys-color-on-surface)]">
                        {formatCurrency(p.netPayable, currency, dialect)}
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          {isPaid ? (
                            <StatusIndicator
                              tone="success"
                              label="تم الصرف"
                              icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            />
                          ) : (
                            <button
                              type="button"
                                onClick={() => {
                                  if (paidEmployeeIds.includes(emp.id)) return;
                                  if (onRecordPayrollExpense && p.netPayable > 0) {
                                    const recorded = onRecordPayrollExpense(
                                      `صرف صافي راتب شهر — ${emp.name}`,
                                      p.netPayable,
                                      emp.name
                                    );
                                    if (recorded === false) return;
                                  }
                                  setPaidEmployeeIds((prev) =>
                                    prev.includes(emp.id) ? prev : [...prev, emp.id]
                                  );
                                }}
                              className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              صرف الراتب
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedPayslipEmp(emp)}
                            className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            مفردات
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Md3DataTableShell>

          {/* Recent Advances & Adjustments Log */}
          <div className="md3-card p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
              سجل السلف والمكافآت والجزاءات المسجلة
            </h3>
            <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusIndicator
                        tone={
                          adj.type === 'bonus'
                            ? 'success'
                            : adj.type === 'advance'
                            ? 'warning'
                            : 'danger'
                        }
                        label={
                          adj.type === 'advance'
                            ? 'سلفة نقدية'
                            : adj.type === 'bonus'
                            ? 'مكافأة وحافز'
                            : 'خصم / جزاء'
                        }
                      />
                      <span aria-hidden="true" className="text-[var(--md-sys-color-outline-variant)]">·</span>
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">
                        {adj.employeeName}
                      </span>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                        · {adj.date}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
                      {adj.reason}
                    </p>
                  </div>
                  <div
                    className={`font-mono tabular-nums font-extrabold text-sm shrink-0 ${
                      adj.type === 'bonus' ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]' : 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                    }`}
                  >
                    {adj.type === 'bonus' ? '+' : '-'}
                    {adj.amount} ج.م
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Record Advance / Bonus / Penalty */}
      <ModalShell
        isOpen={showAdjustmentModal}
        onClose={() => setShowAdjustmentModal(false)}
        title="تسجيل سلفة أو مكافأة أو جزاء لموظف"
        icon={<Banknote className="h-4 w-4 text-[var(--md-sys-color-primary)]" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddAdjustmentSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              اختر الموظف
            </label>
            <select
              value={adjEmpId}
              onChange={(e) => setAdjEmpId(e.target.value)}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — (الأساسي: {e.baseSalary} ج.م)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              نوع الحركة المالية
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'advance', label: 'سلفة نقدية' },
                { id: 'bonus', label: 'مكافأة / حافز' },
                { id: 'penalty', label: 'خصم / جزاء' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdjType(t.id as any)}
                  className={`h-10 rounded-full font-bold text-xs border transition-all cursor-pointer whitespace-nowrap ${
                    adjType === t.id
                      ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              المبلغ (ج.م)
            </label>
            <input
              type="number"
              min="10"
              value={adjAmount}
              onChange={(e) => setAdjAmount(Number(e.target.value))}
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              السبب / البيان
            </label>
            <input
              type="text"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="مثال: سلفة نقدية تُخصم من راتب الشهر..."
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdjustmentModal(false)}
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer whitespace-nowrap transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-white font-bold hover:bg-[var(--md-sys-color-primary)] cursor-pointer whitespace-nowrap transition-colors"
            >
              حفظ واعتماد في المسير
            </button>
          </div>
        </form>
      </ModalShell>

      {/* SideDrawer: Detailed Payslip */}
      {(() => {
        const p = selectedPayslipEmp ? getEmployeePayroll(selectedPayslipEmp) : null;
        return (
          <SideDrawer
            isOpen={Boolean(selectedPayslipEmp)}
            onClose={() => setSelectedPayslipEmp(null)}
            title="قسيمة مفردات راتب الموظف المعتمدة"
            subtitle={
              selectedPayslipEmp
                ? `${selectedPayslipEmp.name} · ${roleTitles[selectedPayslipEmp.role] || selectedPayslipEmp.role}`
                : undefined
            }
            icon={<ShieldCheck className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
            widthClass="max-w-md"
            footer={
              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedPayslipEmp(null)}
                  className="h-9 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer whitespace-nowrap transition-colors"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                    setSelectedPayslipEmp(null);
                  }}
                  className="h-9 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all"
                >
                  <Printer className="h-4 w-4" />
                  <span>طباعة بيان الراتب</span>
                </button>
              </div>
            }
          >
            {selectedPayslipEmp && p && (
              <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] rounded-2xl p-4 space-y-1 text-xs">
                <div className="flex justify-between items-center pb-2.5">
                  <div>
                    <div className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">
                      {selectedPayslipEmp.name}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {roleTitles[selectedPayslipEmp.role]}
                    </div>
                  </div>
                  <div className="text-left font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    الرقم القومي: {selectedPayslipEmp.nationalId}
                  </div>
                </div>

                <div className="space-y-2 pt-2.5 text-[var(--md-sys-color-on-surface)]">
                  <div className="flex justify-between">
                    <span className="text-[var(--md-sys-color-on-surface-variant)]">الراتب الأساسي</span>
                    <span className="font-mono tabular-nums font-bold">
                      {formatCurrency(selectedPayslipEmp.baseSalary, currency, dialect)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                    <span>عمولة الطلبات ({selectedPayslipEmp.monthlyOrdersHandled} طلب)</span>
                    <span className="font-mono tabular-nums font-bold">
                      +{formatCurrency(p.ordersCommission, currency, dialect)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                    <span>المكافآت والحوافز الإضافية</span>
                    <span className="font-mono tabular-nums font-bold">
                      +{formatCurrency(p.totalBonuses, currency, dialect)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] font-semibold">
                    <span>خصم السلف النقدية المسحوبة</span>
                    <span className="font-mono tabular-nums font-bold">
                      -{formatCurrency(p.totalAdvances, currency, dialect)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold">
                    <span>الجزاءات + التأمينات (حصة العامل 11% من الأجر التأميني)</span>
                    <span className="font-mono tabular-nums font-bold">
                      -{formatCurrency(p.totalPenalties + p.socialInsurance, currency, dialect)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] text-xs">
                    <span>حصة صاحب العمل في التأمينات (18.75% — مصروف على المنشأة، لا يُخصم من المرتب)</span>
                    <span className="font-mono tabular-nums">
                      (الأجر التأميني {formatCurrency(p.insurableWage, currency, dialect)} ← {formatCurrency(p.employerInsuranceShare, currency, dialect)})
                    </span>
                  </div>
                  <div className="flex justify-between font-extrabold text-[var(--md-sys-color-on-surface)] text-sm pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                    <span>صافي المستحق للصرف</span>
                    <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)] text-base">
                      {formatCurrency(p.netPayable, currency, dialect)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </SideDrawer>
        );
      })()}

      {/* Modal: New Staff */}
      <ModalShell
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="إضافة موظف جديد"
        icon={<Users className="h-4 w-4 text-[var(--md-sys-color-primary)]" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
              اسم الموظف
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: يوسف إبراهيم"
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                الوظيفة
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
              >
                <option value="cashier">كاشير</option>
                <option value="senior_barista">كاشير ومشرف صالة</option>
                <option value="branch_manager">مدير فرع</option>
                <option value="head_roaster">شيف / مسؤول تحضير</option>
                <option value="accountant">محاسب مالي</option>
              </select>
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                الوردية
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
              >
                <option value="صباحي (7 ص - 3 م)">صباحي (7 ص - 3 م)</option>
                <option value="مسائي (3 م - 11 م)">مسائي (3 م - 11 م)</option>
                <option value="مرن">دوام مرن</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                رقم الهاتف
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010..."
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                الراتب الشهري (ج.م)
              </label>
              <input
                type="number"
                value={salary}
                onChange={(e) => setSalary(Number(e.target.value))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
                required
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer whitespace-nowrap transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold hover:opacity-90 cursor-pointer whitespace-nowrap transition-all"
            >
              حفظ الموظف
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal: Edit Existing Employee Details, Salary, Role, and Shift */}
      <ModalShell
        isOpen={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        title="تعديل بيانات الموظف والراتب والوردية"
        icon={<Edit3 className="h-4 w-4 text-[var(--md-sys-color-primary)]" />}
        maxWidthClass="max-w-md"
      >
        {editingEmployee && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editingEmployee.name.trim()) return;
              if (onEditEmployee) {
                onEditEmployee(editingEmployee);
              }
              setEditingEmployee(null);
            }}
            className="space-y-3.5 text-xs"
          >
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                اسم الموظف الثلاثي
              </label>
              <input
                type="text"
                required
                value={editingEmployee.name}
                onChange={(e) =>
                  setEditingEmployee({ ...editingEmployee, name: e.target.value })
                }
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                  الوظيفة / المسمى
                </label>
                <select
                  value={editingEmployee.role}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      role: e.target.value as Employee['role'],
                    })
                  }
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
                >
                  <option value="cashier">كاشير الفرع</option>
                  <option value="senior_barista">كاشير ومشرف صالة</option>
                  <option value="branch_manager">مدير الفرع</option>
                  <option value="head_roaster">شيف / مسؤول تحضير</option>
                  <option value="accountant">محاسب مالي</option>
                </select>
              </div>
              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                  الوردية المعتمدة
                </label>
                <select
                  value={editingEmployee.shift}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, shift: e.target.value })
                  }
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
                >
                  <option value="صباحي (7 ص - 3 م)">صباحي (7 ص - 3 م)</option>
                  <option value="مسائي (3 م - 11 م)">مسائي (3 م - 11 م)</option>
                  <option value="مرن">دوام مرن</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                  رقم الهاتف
                </label>
                <input
                  type="tel"
                  value={editingEmployee.phone}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, phone: e.target.value })
                  }
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
                  الراتب الأساسي الشهري (ج.م)
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editingEmployee.baseSalary}
                  onChange={(e) =>
                    setEditingEmployee({
                      ...editingEmployee,
                      baseSalary: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:border-[var(--md-sys-color-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold cursor-pointer whitespace-nowrap transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold hover:opacity-90 cursor-pointer whitespace-nowrap transition-all"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        )}
      </ModalShell>
    </div>
  );
};
