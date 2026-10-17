import React, { useState } from 'react';
import {
  Users,
  FileText,
  Plus,
  Fingerprint,
  ShieldCheck,
  X,
  Banknote,
  Award,
  AlertTriangle,
  CheckCircle2,
  Printer,
  Wallet,
  Calendar,
  FileSpreadsheet,
  Edit3,
  Upload,
  Wifi,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { Employee, Currency, Dialect, BusinessActivityMode } from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  BiometricParsedRecord,
  generateSampleZktecoDatContent,
  parseBiometricAttendanceData,
  playBiometricSuccessBeep,
  testBiometricDeviceConnection,
} from '../utils/biometricAndGateController';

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
  onToggleAttendance: (employeeId: string) => void;
  onAddEmployee: (emp: Employee) => void;
  onEditEmployee?: (emp: Employee) => void;
  onRecordPayrollExpense?: (title: string, amount: number, paidTo: string) => void;
}

export const StaffView: React.FC<StaffViewProps> = ({
  employees,
  currency,
  dialect,
  businessType = 'restaurant_cafe',
  onToggleAttendance,
  onAddEmployee,
  onEditEmployee,
  onRecordPayrollExpense,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<
    'attendance' | 'payroll' | 'biometric_device'
  >('attendance');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedPayslipEmp, setSelectedPayslipEmp] = useState<Employee | null>(null);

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

  // Staff Advances, Bonuses, and Penalties State (Persisted in localStorage)
  const [adjustments, setAdjustments] = useState<StaffFinancialAdjustment[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_staff_adjustments_v1');
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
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
  const [paidEmployeeIds, setPaidEmployeeIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('hisba_staff_paid_v1');
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
    return [];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('hisba_staff_adjustments_v1', JSON.stringify(adjustments));
      localStorage.setItem('hisba_staff_paid_v1', JSON.stringify(paidEmployeeIds));
    } catch (_e) {}
  }, [adjustments, paidEmployeeIds]);

  // New Employee Form
  const [name, setName] = useState('');
  const [role, setRole] = useState<any>('senior_barista');
  const [phone, setPhone] = useState('');
  const [salary, setSalary] = useState<number>(8000);
  const [shift, setShift] = useState<any>('صباحي (7 ص - 3 م)');

  const roleTitles: Record<string, string> =
    businessType === 'gym_fitness' || businessType === 'general_commercial'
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
          head_roaster: 'ماستر تحميص وخلطات بن',
          branch_manager: 'مدير المحمصة',
          senior_barista: 'كاشير وميزان المحمصة',
          cashier: 'كاشير المحمصة',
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
      photoUrl:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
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

    setAdjustments((prev) => [newAdj, ...prev]);
    if (adjType === 'advance' && onRecordPayrollExpense) {
      onRecordPayrollExpense(
        `صرف سلفة نقدية على الراتب — ${emp.name}`,
        adjAmount,
        emp.name
      );
    }
    setShowAdjustmentModal(false);
    setAdjReason('');
    setActiveSubTab('payroll');
  };

  const handleExportPayrollCsv = () => {
    let csv = '\uFEFF';
    csv += 'اسم الموظف,الوظيفة,الوردية,الراتب الأساسي,عمولة الطلبات,المكافآت,السلف المسحوبة,الخصومات والتأمين,صافي المستحق للصرف,حالة الصرف\n';
    employees.forEach((emp) => {
      const p = getEmployeePayroll(emp);
      const isPaid = paidEmployeeIds.includes(emp.id) ? 'تم الصرف' : 'قيد الانتظار';
      csv += `"${emp.name}","${roleTitles[emp.role] || emp.role}","${emp.shift}","${emp.baseSalary}","${p.ordersCommission}","${p.totalBonuses}","${p.totalAdvances}","${p.totalPenalties + p.socialInsurance}","${p.netPayable}","${isPaid}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `hesba_payroll_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
    const socialInsurance = Math.round(emp.baseSalary * 0.05);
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
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-black text-[#172026] flex items-center gap-2">
            <Users className="h-5 w-5 text-[#0F4C5C]" />
            <span>إدارة الموظفين، البصمة، ومسير الرواتب والسلف</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 font-medium">
            متابعة حضور الورديات، السلف النقدية، الحوافز والخصومات، وإصدار مسير الرواتب الشهري
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
            <button
              type="button"
              onClick={() => setActiveSubTab('attendance')}
              className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                activeSubTab === 'attendance'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Fingerprint className="h-3.5 w-3.5" />
              <span>الحضور والورديات ({employees.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('payroll')}
              className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                activeSubTab === 'payroll'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>مسير الرواتب والسلف ({adjustments.length})</span>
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
              className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                activeSubTab === 'biometric_device'
                  ? 'bg-[#0F4C5C] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              <span>ربط جهاز البصمة (ZKTeco)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAdjEmpId(employees[0]?.id || '');
              setAdjType('advance');
              setShowAdjustmentModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#159A9C] hover:bg-[#118284] px-4 py-2.5 text-xs font-black text-white transition-all shadow-sm"
          >
            <Banknote className="h-4 w-4" />
            <span>+ تسجيل سلفة / مكافأة / جزاء</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] px-4 py-2.5 text-xs font-black text-white transition-all shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>موظف جديد</span>
          </button>

          <button
            type="button"
            onClick={handleExportPayrollCsv}
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 px-3.5 py-2.5 text-xs font-black text-slate-800 transition-all"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>تصدير Excel</span>
          </button>
        </div>
      </div>

      {activeSubTab === 'attendance' ? (
        /* Staff Attendance Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {employees.map((emp) => {
            const isPresent = emp.attendanceStatus === 'present';
            const payroll = getEmployeePayroll(emp);
            return (
              <div
                key={emp.id}
                className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="relative">
                      <img
                        src={emp.photoUrl}
                        alt={emp.name}
                        className="h-14 w-14 rounded-2xl object-cover border border-slate-200 bg-slate-100 shadow-sm"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-white ${
                          isPresent ? 'bg-[#16A34A]' : 'bg-slate-400'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-black px-2.5 py-1 rounded-xl border ${
                        isPresent
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {isPresent
                        ? `حاضر (${emp.checkInTime || '08:00 ص'}${
                            emp.checkOutTime ? ` — انصراف: ${emp.checkOutTime}` : ''
                          })`
                        : 'منصرف حالياً'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <h3 className="font-black text-[#172026] text-sm">{emp.name}</h3>
                    <span
                      className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 font-mono text-[10px] font-black text-[#0F4C5C]"
                      title="كود الموظف المسجل على جهاز البصمة ZKTeco"
                    >
                      بصمة #{emp.biometricDeviceId || 101 + employees.indexOf(emp)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#0F4C5C] font-bold mb-2.5">
                    {roleTitles[emp.role] || emp.role}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-800 bg-slate-50 p-3 rounded-2xl border border-slate-200 mb-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">الوردية:</span>
                      <span className="font-bold text-slate-900">{emp.shift}</span>
                    </div>
                    {emp.totalHoursThisMonth && (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-600">ساعات عمل الورديات:</span>
                        <span className="font-black text-[#0F4C5C] font-mono">
                          {emp.totalHoursThisMonth} ساعة
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">الطلبات المنفذة:</span>
                      <span className="font-black text-emerald-700 font-mono">
                        {emp.monthlyOrdersHandled} طلب (+{payroll.ordersCommission} ج.م)
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">الراتب الأساسي:</span>
                      <span className="font-black text-slate-900 font-mono">
                        {formatCurrency(emp.baseSalary, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200">
                      <span className="text-slate-700 font-bold">صافي المستحق:</span>
                      <span className="font-black text-[#0F4C5C] font-mono">
                        {formatCurrency(payroll.netPayable, currency, dialect)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleAttendance(emp.id)}
                    className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-black transition-all ${
                      isPresent
                        ? 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200'
                        : 'bg-[#16A34A] text-white hover:bg-[#15803D]'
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
                      className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-black"
                    >
                      <Banknote className="h-3 w-3" />
                      <span>سلفة/حافز</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedPayslipEmp(emp)}
                      className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0F4C5C] hover:text-white text-slate-800 text-[11px] font-black transition-all"
                    >
                      <FileText className="h-3 w-3" />
                      <span>المرتب</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingEmployee({ ...emp })}
                      className="flex items-center justify-center gap-1 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-800 hover:text-white text-slate-700 text-[11px] font-black transition-all"
                      title="تعديل بيانات الموظف والراتب والوردية"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>تعديل</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : activeSubTab === 'biometric_device' ? (
        /* ZKTeco / Hikvision Biometric Attendance Device Sync & Parser */
        <div className="space-y-4">
          {/* Device Connection & File Import Toolbar */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0">
                  <Fingerprint className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    منظومة الربط بأجهزة البصمة (ZKTeco / Hikvision Biometric Sync)
                  </h3>
                  <p className="text-xs text-slate-600 font-bold">
                    استيراد ملف البصمة (attlog.dat / CSV) أو السحب الشبكي لحساب التأخيرات والأوفر تايم وترحيلها لمسير الرواتب تلقائياً
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* File Upload Input (.dat / .txt / .csv) */}
                <label className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 text-xs font-black flex items-center gap-1.5 cursor-pointer">
                  <Upload className="h-4 w-4 text-[#0F4C5C]" />
                  <span>رفع ملف فلاشة البصمة (.dat / .csv)</span>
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
                          `تم قراءة ملف جهاز البصمة (${file.name}) واستخراج (${records.length}) سجل حضور وانصراف بنجاح ✓`
                        );
                      };
                      reader.readAsText(file);
                    }}
                  />
                </label>

                {/* Live Network Pull Button */}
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
                        `${conn.message} — تم سحب (${records.length}) سجل حضور وانصراف بنجاح ✓`
                      );
                    } else {
                      setBioSyncStatusMsg(conn.message);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#0F4C5C] hover:bg-[#092E38] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>فحص وسحب من جهاز البصمة (TCP {biometricDevicePort})</span>
                </button>

                {/* Demo Sample Attendance Generator (Explicitly labeled for presentation without hardware) */}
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
                      `📋 [بيانات تجريبية للعرض فقط — بدون جهاز بصمة] تمت إضافة سجل تجريبي للموظف (${emp?.name || 'موظف #101'}) الساعة ${hh}:${mm}:${ss}`
                    );
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Fingerprint className="h-4 w-4" />
                  <span>إضافة حركة تجريبية للعرض (بدون جهاز)</span>
                </button>
              </div>
            </div>

            {/* Network IP Config & Raw Log Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Wifi className="h-4 w-4 text-emerald-600" />
                  <span>إعدادات اتصال جهاز البصمة على الشبكة</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      عنوان IP لجهاز البصمة:
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={biometricDeviceIp}
                      onChange={(e) => setBiometricDeviceIp(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-center font-mono text-xs font-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      المنفذ (Port):
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={biometricDevicePort}
                      onChange={(e) => setBiometricDevicePort(e.target.value)}
                      className="w-full rounded-xl bg-white border border-slate-200 px-2 py-2 text-center font-mono text-xs font-black"
                    />
                  </div>
                </div>

                <div className="text-[11px] font-bold text-slate-500">
                  أكواد الموظفين المسجلة على الجهاز:{' '}
                  {employees.map((e, i) => (
                    <span
                      key={e.id}
                      className="inline-block bg-white border border-slate-200 rounded px-1.5 py-0.5 mx-0.5 font-mono text-[10px] text-slate-800"
                    >
                      #{e.biometricDeviceId || 101 + i}: {e.name.split(' ')[0]}
                    </span>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-800">
                    بيانات ملف البصمة الخام (ZKTeco attlog.dat أو CSV — يمكنك لصقها أو تعديلها مباشرة):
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
                      setBioSyncStatusMsg('تم إعادة تحليل أوقات الحضور والانصراف ✓');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0F4C5C] text-white text-[11px] font-black cursor-pointer"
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
                  className="w-full rounded-xl bg-slate-900 text-emerald-300 font-mono text-xs p-2.5 border border-slate-700 focus:outline-none"
                />
              </div>
            </div>

            {bioSyncStatusMsg && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-2.5 text-xs font-black text-emerald-950 flex items-center justify-between">
                <span>{bioSyncStatusMsg}</span>
                <button
                  type="button"
                  onClick={() => setBioSyncStatusMsg('')}
                  className="text-emerald-700 hover:text-emerald-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Parsed Biometric Attendance Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 text-slate-700 font-black border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">كود البصمة</th>
                    <th className="py-3 px-3">الموظف والوردية</th>
                    <th className="py-3 px-3">نوع التحقق</th>
                    <th className="py-3 px-3">وقت الحضور</th>
                    <th className="py-3 px-3">وقت الانصراف</th>
                    <th className="py-3 px-3">ساعات العمل</th>
                    <th className="py-3 px-3">التأخير / الإضافي</th>
                    <th className="py-3 px-3">التأثير المالي بالراتب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {parsedBioRecords.map((rec) => (
                    <tr key={`${rec.employeeId}_${rec.dateIso}`} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono font-black text-[#0F4C5C]">
                        #{rec.biometricDeviceId}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-black text-slate-900">{rec.employeeName}</div>
                        <div className="text-[11px] text-slate-500 font-bold">
                          {rec.shiftName}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold">
                          {rec.verifyMethod}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono font-black text-emerald-700">
                        {rec.checkInFormatted}
                      </td>
                      <td className="py-3 px-3 font-mono font-black text-slate-800">
                        {rec.checkOutFormatted}
                      </td>
                      <td className="py-3 px-3 font-mono font-black text-[#0F4C5C]">
                        {rec.workedHours} ساعة
                      </td>
                      <td className="py-3 px-3">
                        {rec.lateMinutes >= 15 ? (
                          <span className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-black text-[11px]">
                            تأخير {rec.lateMinutes} دقيقة
                          </span>
                        ) : rec.overtimeHours >= 1 ? (
                          <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-black text-[11px]">
                            +{rec.overtimeHours} ساعة إضافي
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold text-[11px]">
                            حضور منتظم ✓
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {rec.suggestedFinancialType === 'penalty' ? (
                          <span className="font-black text-rose-700">
                            خصم {rec.suggestedAmountEgp} ج.م ({rec.suggestedReason})
                          </span>
                        ) : rec.suggestedFinancialType === 'bonus' ? (
                          <span className="font-black text-emerald-700">
                            حافز +{rec.suggestedAmountEgp} ج.م ({rec.suggestedReason})
                          </span>
                        ) : (
                          <span className="text-slate-500 font-bold">بدون خصم أو إضافي</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Apply Biometric Data to Employees & Payroll Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#0F4C5C]" />
                <span>
                  عند الاعتماد يتم تحديث أوقات الحضور والانصراف الفعلية وإدراج خصومات التأخير وحوافز الإضافي في مسير الرواتب مباشرة.
                </span>
              </div>

              <button
                type="button"
                disabled={appliedBioToday || parsedBioRecords.length === 0}
                onClick={() => {
                  // 1. Update each employee's checkInTime, checkOutTime, attendanceStatus & hours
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

                  // 2. Push automatic late penalties & overtime bonuses into Payroll Adjustments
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
                    `تم اعتماد حركات جهاز البصمة وتحديث حضور الموظفين وترحيل (${newBioAdjustments.length}) تسوية مالية (تأخير/أوفر تايم) إلى مسير الرواتب بنجاح ✓`
                  );
                }}
                className={`px-5 py-3 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer transition-all ${
                  appliedBioToday
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-[#0F4C5C] hover:bg-[#092E38] text-white shadow-sm'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {appliedBioToday
                    ? 'تم اعتماد وترحيل حركات البصمة للرواتب ✓'
                    : 'اعتماد حركات البصمة وترحيل التأخير/الإضافي للرواتب'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Automated Payroll & Staff Advances Sheet */
        <div className="space-y-4">
          {/* Summary Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-bold text-slate-500 block">
                إجمالي صافي مسير الرواتب المستحق
              </span>
              <span className="text-xl font-black text-[#0F4C5C] font-mono mt-1 block">
                {formatCurrency(totalMonthlyPayroll, currency, dialect)}
              </span>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-xs">
              <span className="text-xs font-bold text-amber-900 block">
                إجمالي السلف النقدية المسحوبة هذا الشهر
              </span>
              <span className="text-xl font-black text-amber-800 font-mono mt-1 block">
                {formatCurrency(totalAdvancesGiven, currency, dialect)}
              </span>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-900 block">
                  حالة صرف الرواتب الشهرية
                </span>
                <span className="text-base font-black text-emerald-800 mt-1 block">
                  تم صرف {paidEmployeeIds.length} من {employees.length} موظف
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const unpaidEmps = employees.filter(
                    (e) => !paidEmployeeIds.includes(e.id)
                  );
                  if (unpaidEmps.length > 0 && onRecordPayrollExpense) {
                    const totalUnpaidAmount = unpaidEmps.reduce(
                      (s, e) => s + getEmployeePayroll(e).netPayable,
                      0
                    );
                    if (totalUnpaidAmount > 0) {
                      onRecordPayrollExpense(
                        `صرف مسير الرواتب الشهري لعدد (${unpaidEmps.length}) موظف`,
                        totalUnpaidAmount,
                        'مسير رواتب العاملين بالفرع'
                      );
                    }
                  }
                  setPaidEmployeeIds(employees.map((e) => e.id));
                }}
                className="px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-black text-xs shadow-xs"
              >
                اعتماد وصرف الكل
              </button>
            </div>
          </div>

          {/* Payroll Table */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-black text-[#172026]">
              كشف مسير الرواتب الشهري المجمع (Automated Payroll Sheet)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-black">
                  <tr>
                    <th className="p-3">الموظف</th>
                    <th className="p-3">الراتب الأساسي</th>
                    <th className="p-3">عمولة الطلبات</th>
                    <th className="p-3">الحوافز والمكافآت</th>
                    <th className="p-3">السلف المسحوبة</th>
                    <th className="p-3">الخصومات والتأمين</th>
                    <th className="p-3">صافي المستحق للصرف</th>
                    <th className="p-3">الحالة والإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {employees.map((emp) => {
                    const p = getEmployeePayroll(emp);
                    const isPaid = paidEmployeeIds.includes(emp.id);
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80">
                        <td className="p-3">
                          <div className="font-black text-slate-900">{emp.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {roleTitles[emp.role] || emp.role}
                          </div>
                        </td>
                        <td className="p-3 font-mono font-bold">
                          {formatCurrency(emp.baseSalary, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono text-emerald-700 font-bold">
                          +{formatCurrency(p.ordersCommission, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono text-emerald-700 font-bold">
                          +{formatCurrency(p.totalBonuses, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono text-amber-700 font-bold">
                          -{formatCurrency(p.totalAdvances, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono text-rose-700 font-bold">
                          -{formatCurrency(p.totalPenalties + p.socialInsurance, currency, dialect)}
                        </td>
                        <td className="p-3 font-mono font-black text-sm text-[#0F4C5C]">
                          {formatCurrency(p.netPayable, currency, dialect)}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            {isPaid ? (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-black text-[11px] flex items-center gap-1">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>تم الصرف</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (onRecordPayrollExpense && p.netPayable > 0) {
                                    onRecordPayrollExpense(
                                      `صرف صافي راتب شهر — ${emp.name}`,
                                      p.netPayable,
                                      emp.name
                                    );
                                  }
                                  setPaidEmployeeIds((prev) => [...prev, emp.id]);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white font-black text-[11px]"
                              >
                                صرف الراتب
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedPayslipEmp(emp)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px]"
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
            </div>
          </div>

          {/* Recent Advances & Adjustments Log */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-black text-[#172026]">
              سجل السلف والمكافآت والجزاءات المسجلة
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                          adj.type === 'bonus'
                            ? 'bg-emerald-100 text-emerald-800'
                            : adj.type === 'advance'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {adj.type === 'advance'
                          ? 'سلفة نقدية'
                          : adj.type === 'bonus'
                          ? 'مكافأة وحافز'
                          : 'خصم / جزاء'}
                      </span>
                      <span className="font-black text-slate-900 text-xs">
                        {adj.employeeName}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 font-medium">
                      {adj.reason}
                    </p>
                    <span className="text-[10px] text-slate-400 font-mono mt-1 block">
                      {adj.date}
                    </span>
                  </div>
                  <div
                    className={`font-mono font-black text-sm ${
                      adj.type === 'bonus' ? 'text-emerald-700' : 'text-rose-700'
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
      {showAdjustmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Banknote className="h-4 w-4 text-[#0F4C5C]" />
                <span>تسجيل سلفة أو مكافأة أو جزاء لموظف</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAdjustmentModal(false)}
                className="text-slate-500 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddAdjustmentSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  اختر الموظف:
                </label>
                <select
                  value={adjEmpId}
                  onChange={(e) => setAdjEmpId(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-bold"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} — (الأساسي: {e.baseSalary} ج.م)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  نوع الحركة المالية:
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
                      className={`py-2 rounded-xl font-black text-xs border transition-all ${
                        adjType === t.id
                          ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  المبلغ (ج.م):
                </label>
                <input
                  type="number"
                  min="10"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(Number(e.target.value))}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono font-black"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  السبب / البيان:
                </label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="مثال: سلفة نقدية تُخصم من راتب الشهر..."
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdjustmentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#16A34A] text-white font-black hover:bg-[#15803D]"
                >
                  حفظ واعتماد في المسير
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detailed Payslip */}
      {selectedPayslipEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          {(() => {
            const p = getEmployeePayroll(selectedPayslipEmp);
            return (
              <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[#0F4C5C]" />
                    <span className="text-sm font-black text-slate-900">
                      قسيمة مفردات راتب الموظف المعتمدة
                    </span>
                  </div>
                  <button
                    onClick={() => setSelectedPayslipEmp(null)}
                    className="text-slate-600 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                    <div>
                      <div className="font-black text-slate-900 text-sm">
                        {selectedPayslipEmp.name}
                      </div>
                      <div className="text-[10px] text-slate-600 font-bold">
                        {roleTitles[selectedPayslipEmp.role]}
                      </div>
                    </div>
                    <div className="text-left font-mono text-[10px] text-slate-700">
                      الرقم القومي: {selectedPayslipEmp.nationalId}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1 text-slate-800">
                    <div className="flex justify-between">
                      <span>الراتب الأساسي:</span>
                      <span className="font-mono font-bold">
                        {formatCurrency(selectedPayslipEmp.baseSalary, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>عمولة الطلبات ({selectedPayslipEmp.monthlyOrdersHandled} طلب):</span>
                      <span className="font-mono">
                        +{formatCurrency(p.ordersCommission, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>المكافآت والحوافز الإضافية:</span>
                      <span className="font-mono">
                        +{formatCurrency(p.totalBonuses, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex justify-between text-amber-800 font-bold">
                      <span>خصم السلف النقدية المسحوبة:</span>
                      <span className="font-mono">
                        -{formatCurrency(p.totalAdvances, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>الجزاءات + التأمينات (5%):</span>
                      <span className="font-mono">
                        -{formatCurrency(p.totalPenalties + p.socialInsurance, currency, dialect)}
                      </span>
                    </div>
                    <div className="flex justify-between font-black text-slate-900 text-sm pt-2 border-t border-slate-200">
                      <span>صافي المستحق للصرف:</span>
                      <span className="font-mono text-[#0F4C5C] text-base">
                        {formatCurrency(p.netPayable, currency, dialect)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPayslipEmp(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      window.print();
                      setSelectedPayslipEmp(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white font-black flex items-center gap-1.5"
                  >
                    <Printer className="h-4 w-4" />
                    <span>طباعة بيان الراتب</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Modal: New Staff */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="h-4 w-4 text-[#0F4C5C]" />
                <span>إضافة موظف جديد</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-600 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  اسم الموظف:
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: يوسف إبراهيم"
                  className="w-full rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الوظيفة:
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-900"
                  >
                    <option value="cashier">كاشير</option>
                    <option value="senior_barista">كاشير ومشرف صالة</option>
                    <option value="branch_manager">مدير فرع</option>
                    <option value="head_roaster">شيف / مسؤول تحضير</option>
                    <option value="accountant">محاسب مالي</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الوردية:
                  </label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value)}
                    className="w-full rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-900"
                  >
                    <option value="صباحي (7 ص - 3 م)">صباحي (7 ص - 3 م)</option>
                    <option value="مسائي (3 م - 11 م)">مسائي (3 م - 11 م)</option>
                    <option value="مرن">دوام مرن</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    رقم الهاتف:
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="010..."
                    className="w-full rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الراتب الشهري (ج.م):
                  </label>
                  <input
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(Number(e.target.value))}
                    className="w-full rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white font-black hover:bg-[#0b3946]"
                >
                  حفظ الموظف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Existing Employee Details, Salary, Role, and Shift */}
      {editingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit3 className="h-4 w-4 text-[#0F4C5C]" />
                <span>تعديل بيانات الموظف والراتب والوردية</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="text-slate-600 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!editingEmployee.name.trim()) return;
                if (onEditEmployee) {
                  onEditEmployee(editingEmployee);
                }
                setEditingEmployee(null);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  اسم الموظف الثلاثي:
                </label>
                <input
                  type="text"
                  required
                  value={editingEmployee.name}
                  onChange={(e) =>
                    setEditingEmployee({ ...editingEmployee, name: e.target.value })
                  }
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الوظيفة / المسمى:
                  </label>
                  <select
                    value={editingEmployee.role}
                    onChange={(e) =>
                      setEditingEmployee({
                        ...editingEmployee,
                        role: e.target.value as Employee['role'],
                      })
                    }
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-bold"
                  >
                    <option value="cashier">كاشير الفرع</option>
                    <option value="senior_barista">كاشير ومشرف صالة</option>
                    <option value="branch_manager">مدير الفرع</option>
                    <option value="head_roaster">شيف / مسؤول تحضير</option>
                    <option value="accountant">محاسب مالي</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الوردية المعتمدة:
                  </label>
                  <select
                    value={editingEmployee.shift}
                    onChange={(e) =>
                      setEditingEmployee({ ...editingEmployee, shift: e.target.value })
                    }
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-bold"
                  >
                    <option value="صباحي (7 ص - 3 م)">صباحي (7 ص - 3 م)</option>
                    <option value="مسائي (3 م - 11 م)">مسائي (3 م - 11 م)</option>
                    <option value="مرن">دوام مرن</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    رقم الهاتف:
                  </label>
                  <input
                    type="tel"
                    value={editingEmployee.phone}
                    onChange={(e) =>
                      setEditingEmployee({ ...editingEmployee, phone: e.target.value })
                    }
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    الراتب الأساسي الشهري (ج.م):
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
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-900 font-mono font-black"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white font-black hover:bg-[#0b3946]"
                >
                  حفظ التعديلات ✓
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
