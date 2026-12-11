import React, { useState } from 'react';
import { AlertCircle, Delete, Eye, EyeOff, KeyRound, Loader2, Lock } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { cn } from '../../lib/utils';

/**
 * شاشة دخول للعرض والتجميع فقط (T9).
 * SECURITY (audit T9): صفر منطق مصادقة هنا. التحقق الكامل يأتي كـ
 * `onSubmit(identifier, secret)` من الأعلى (الشاشة الأم تستخدم
 * `securityEngine.verifyPinInput` الحالي عند الربط). رسائل الخطأ
 * وحالات التحميل تُمرَّر كـ props — لا تخزين لأي سر في هذا الملف.
 */
export interface LoginPanelProps {
  onSubmit?: (identifier: string, secret: string) => void | Promise<void>;
  errorMessage?: string | null;
  isSubmitting?: boolean;
  submitLabel?: string;
  title?: string;
  description?: string;
  pinMode?: boolean;
  identifierValue?: string;
  onIdentifierChange?: (value: string) => void;
  secretValue?: string;
  onSecretChange?: (value: string) => void;
  showHeader?: boolean;
}

const PIN_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export const LoginPanel: React.FC<LoginPanelProps> = ({
  onSubmit,
  errorMessage,
  isSubmitting = false,
  submitLabel = 'دخول',
  title = 'تسجيل الدخول',
  description = 'ادخل برقم الموظف والرمز السري لبدء الوردية.',
  pinMode = false,
  identifierValue,
  onIdentifierChange,
  secretValue,
  onSecretChange,
  showHeader = true,
}) => {
  const [internalIdentifier, setInternalIdentifier] = useState('');
  const [internalSecret, setInternalSecret] = useState('');
  const identifier = identifierValue ?? internalIdentifier;
  const secret = secretValue ?? internalSecret;
  const setIdentifier = (value: string) => {
    if (identifierValue === undefined) setInternalIdentifier(value);
    onIdentifierChange?.(value);
  };
  const setSecret = (value: string | ((prev: string) => string)) => {
    const next = typeof value === 'function' ? value(secret) : value;
    if (secretValue === undefined) setInternalSecret(next);
    onSecretChange?.(next);
  };
  const [secretVisible, setSecretVisible] = useState(false);

  const handleSubmit = () => {
    if (isSubmitting) return;
    void onSubmit?.(identifier, secret);
  };

  const appendPinDigit = (digit: string) => {
    if (isSubmitting) return;
    setSecret((prev) => (prev.length >= 12 ? prev : prev + digit));
    // SECURITY (audit T9-pin): فتح تلقائي عند 4 أرقام مثل لوحة PIN الحالية بالحرف — التحقق نفسه في الأعلى.
    if (pinMode && secret.length + 1 === 4) {
      window.setTimeout(() => onSubmit?.(identifier, `${secret}${digit}`), 100);
    }
  };

  const clearPin = () => {
    if (isSubmitting) return;
    setSecret('');
  };

  return (
    <Card className="mx-auto w-full max-w-md rounded-2xl shadow-sm">
      {showHeader ? (
        <CardHeader className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <KeyRound className="h-7 w-7" />
          </span>
          <CardTitle className="text-xl font-extrabold">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      ) : null}
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="login-id">رقم الموظف / اسم المستخدم</Label>
          <Input
            id="login-id"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="مثال: EMP-001"
            autoComplete="username"
            className="h-[52px] rounded-xl text-base"
            disabled={isSubmitting}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="login-secret">
            {pinMode ? 'الرمز السري (PIN)' : 'كلمة المرور / الرمز السري'}
          </Label>
          {pinMode ? (
            <div
              id="login-secret"
              className="flex h-14 items-center justify-center gap-1.5 rounded-2xl border bg-muted/40 text-xl tracking-[0.4em] shadow-inner"
              aria-live="polite"
            >
              {secret.length > 0 ? '●'.repeat(secret.length) : '—'}
            </div>
          ) : (
            <div className="relative">
              <Input
                id="login-secret"
                type={secretVisible ? 'text' : 'password'}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit();
                }}
                placeholder="••••••"
                autoComplete="current-password"
                className="h-[52px] rounded-xl pe-11 text-base"
                disabled={isSubmitting}
              />
              <button
                type="button"
                onClick={() => setSecretVisible((v) => !v)}
                className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:text-foreground"
                aria-label={secretVisible ? 'إخفاء الرمز' : 'إظهار الرمز'}
                tabIndex={-1}
              >
                {secretVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          )}
        </div>

        {pinMode ? (
          <div dir="ltr" className="grid grid-cols-3 gap-2.5" aria-label="لوحة أرقام الرمز السري">
            {PIN_DIGITS.map((digit) => (
              <Button
                key={digit}
                type="button"
                variant="outline"
                className="h-14 text-xl font-extrabold transition-transform duration-150 hover:border-primary hover:text-primary active:scale-95"
                onClick={() => appendPinDigit(digit)}
                disabled={isSubmitting}
              >
                {digit}
              </Button>
            ))}
            <span />
            <Button
              type="button"
              variant="outline"
              className="h-14 text-xl font-extrabold transition-transform duration-150 hover:border-primary hover:text-primary active:scale-95"
              onClick={() => appendPinDigit('0')}
              disabled={isSubmitting}
            >
              0
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-14"
              onClick={clearPin}
              disabled={isSubmitting}
              aria-label="مسح الرمز"
            >
              <Delete className="h-6 w-6" />
            </Button>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm font-semibold text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <Button
          type="button"
          className={cn('h-14 w-full rounded-xl text-base font-extrabold shadow-sm')}
          onClick={handleSubmit}
          disabled={isSubmitting || !onSubmit}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              جارٍ التحقق…
            </>
          ) : (
            <>
              <Lock className="h-5 w-5" />
              {submitLabel}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
};
