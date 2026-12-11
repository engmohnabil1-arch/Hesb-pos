import React from 'react';
import {
  Building2,
  CloudUpload,
  Printer,
  ReceiptText,
  Users,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

/**
 * شاشة إعدادات للعرض فقط (T9).
 * كل قيمة تأتي كـ prop من الأعلى، وكل حقل يُسلِّم تعديله عبر callbacks
 * اختيارية. لا حفظ فعلي هنا — الربط يبقى للشاشة الأم عند التركيب.
 */
export interface SettingsPanelProps {
  storeName?: string;
  storePhone?: string;
  onStoreNameChange?: (value: string) => void;
  onStorePhoneChange?: (value: string) => void;

  printerName?: string;
  paperWidth?: string;
  onPrinterNameChange?: (value: string) => void;

  taxRatePercent?: number;
  taxRegistrationLabel?: string;

  usersSummary?: string;
  usersCount?: number;
  onManageUsers?: () => void;

  backupStatusLabel?: string;
  lastBackupAt?: string;
  onBackupNow?: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  storeName = '',
  storePhone = '',
  onStoreNameChange,
  onStorePhoneChange,
  printerName = '',
  paperWidth = '',
  onPrinterNameChange,
  taxRatePercent,
  taxRegistrationLabel,
  usersSummary,
  usersCount,
  onManageUsers,
  backupStatusLabel,
  lastBackupAt,
  onBackupNow,
}) => (
  <div className="flex flex-col gap-4">
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            المتجر
          </CardTitle>
          <CardDescription>اسم المحل وبيانات التواصل المعروضة على الفاتورة.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="set-store-name">اسم المتجر</Label>
            <Input
              className="h-11 rounded-xl"
              id="set-store-name"
              value={storeName}
              onChange={(e) => onStoreNameChange?.(e.target.value)}
              placeholder="مثال: مقهى النيل"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-store-phone">رقم التواصل</Label>
            <Input
              id="set-store-phone"
              value={storePhone}
              onChange={(e) => onStorePhoneChange?.(e.target.value)}
              placeholder="01xxxxxxxxx"
              dir="ltr"
              className="text-start"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5 text-primary" />
            الطباعة
          </CardTitle>
          <CardDescription>الطابعة الافتراضية وعرض ورق الفواتير.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="set-printer">اسم الطابعة</Label>
            <Input
              className="h-11 rounded-xl"
              id="set-printer"
              value={printerName}
              onChange={(e) => onPrinterNameChange?.(e.target.value)}
              placeholder="طابعة الشباك الرئيسية"
            />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
            <span className="text-muted-foreground">عرض الورق</span>
            <Badge variant="outline">{paperWidth || '—'}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ReceiptText className="h-5 w-5 text-primary" />
            الضريبة
          </CardTitle>
          <CardDescription>عرض فقط — القيم من إعدادات النظام الحالية.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">نسبة الضريبة</span>
            <span className="font-bold tabular-nums">
              {typeof taxRatePercent === 'number' ? `${taxRatePercent}٪` : '—'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">رقم التسجيل الضريبي</span>
            <span className="font-semibold">{taxRegistrationLabel || '—'}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            المستخدمون والصلاحيات
          </CardTitle>
          <CardDescription>ملخص الأدوار الحالية — التعديل من شاشة الصلاحيات.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {usersSummary || 'لا توجد بيانات مستخدمين معروضة هنا.'}
          </p>
          <div className="flex items-center gap-2">
            {typeof usersCount === 'number' ? (
              <Badge>{usersCount} مستخدم</Badge>
            ) : null}
            <button
              type="button"
              onClick={onManageUsers}
              disabled={!onManageUsers}
              className="text-sm font-bold text-primary underline-offset-4 hover:underline disabled:opacity-50"
            >
              إدارة المستخدمين
            </button>
          </div>
        </CardContent>
      </Card>
    </div>

    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CloudUpload className="h-5 w-5 text-primary" />
          النسخ الاحتياطي
        </CardTitle>
        <CardDescription>حالة آخر نسخة احتياطية — التنفيذ من أدوات الصيانة الحالية.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 text-sm">
          <p className="font-semibold">{backupStatusLabel || 'الحالة غير معروضة'}</p>
          {lastBackupAt ? (
            <p className="text-muted-foreground">آخر نسخة: {lastBackupAt}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onBackupNow}
          disabled={!onBackupNow}
          className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-bold text-primary-foreground disabled:opacity-50"
        >
          نسخ احتياطي الآن
        </button>
      </CardContent>
    </Card>
  </div>
);
