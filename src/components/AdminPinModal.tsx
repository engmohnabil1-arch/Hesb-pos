import React, { useState } from 'react';
import { Lock, Delete, AlertCircle } from 'lucide-react';
import { verifyPinInput } from '../utils/securityEngine';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';

export interface ManagerOverrideReasonOption {
  label: string;
  isWaste?: boolean;
}

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (reason?: string, isWaste?: boolean, approvedByLabel?: string) => void;
  correctPin: string;
  managerPin?: string;
  allowManagerPin?: boolean;
  actionTitle?: string;
  actionDescription?: string;
  requireReason?: boolean;
  reasonOptions?: ManagerOverrideReasonOption[];
}

const DEFAULT_REASONS: ManagerOverrideReasonOption[] = [
  { label: 'العميل غير رأيه قبل التحضير (إرجاع للمخزن)', isWaste: false },
  { label: 'تالف / اتكب أثناء التحضير (يُسجل هالك ويُخصم من المخزن)', isWaste: true },
  { label: 'خطأ إدخال من الكاشير (قبل التحضير)', isWaste: false },
  { label: 'خصم خاص أو إكرامية بموافقة الإدارة', isWaste: false },
];

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  correctPin,
  managerPin,
  allowManagerPin = true,
  actionTitle = 'مطلوب اعتماد وباسورد مدير الفرع أو المالك',
  actionDescription = 'هذه العملية محمية، يرجى إدخال الرقم السري لمدير الفرع المناوب أو مالك النشاط للموافقة',
  requireReason = false,
  reasonOptions = DEFAULT_REASONS,
}) => {
  const [pin, setPin] = useState<string>('');
  const [error, setError] = useState<boolean>(false);
  const [selectedReasonIdx, setSelectedReasonIdx] = useState<number>(0);
  const [customReason, setCustomReason] = useState<string>('');

  const handleClose = () => {
    setPin('');
    setError(false);
    onClose();
  };

  const chosenOption = reasonOptions[selectedReasonIdx] || reasonOptions[0];
  const finalReason = customReason.trim() || chosenOption?.label || 'بموافقة المدير';
  const isWaste = Boolean(chosenOption?.isWaste);

  const handleVerify = (enteredPin: string) => {
    const cleanEntered = String(enteredPin || '').trim();
    const isOwnerMatch = verifyPinInput(cleanEntered, correctPin, 'admin');
    const isManagerMatch =
      allowManagerPin !== false &&
      verifyPinInput(cleanEntered, managerPin, 'manager');

    if (isOwnerMatch || isManagerMatch) {
      const approverLabel = isOwnerMatch
        ? 'مالك النشاط (PIN المالك المشفر)'
        : 'مدير الفرع المناوب (PIN المدير المشفر)';
      setTimeout(() => {
        onSuccess(finalReason, isWaste, approverLabel);
        setPin('');
        setCustomReason('');
        setSelectedReasonIdx(0);
        onClose();
      }, 120);
    } else {
      setError(true);
      setTimeout(() => {
        setPin('');
      }, 650);
    }
  };

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      setError(false);

      if (newPin.length === 4) {
        handleVerify(newPin);
      }
    }
  };

  const handleDelete = () => {
    setPin((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={handleClose}
      title={actionTitle}
      subtitle={actionDescription}
      icon={<Lock className="h-4 w-4" />}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Mandatory Reason Selector when deleting/voiding/discounting/editing */}
        {requireReason && (
          <div className="md3-card bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-2.5 text-xs">
            <label
              htmlFor="admin-pin-custom-reason"
              className="block font-bold text-[var(--md-sys-color-on-surface)] text-xs"
            >
              حدد سبب التعديل أو الإلغاء (يُسجل في تقرير الرقابة):
            </label>
            <div className="space-y-1.5">
              {reasonOptions.map((opt, idx) => {
                const active = selectedReasonIdx === idx && !customReason.trim();
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedReasonIdx(idx);
                      setCustomReason('');
                    }}
                    className={`w-full text-right px-3.5 py-2.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? opt.isWaste
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-900 dark:text-rose-200'
                          : 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.isWaste && <StatusIndicator tone="danger" label="هالك مخزون" />}
                  </button>
                );
              })}
            </div>

            <input
              id="admin-pin-custom-reason"
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="أو اكتب سبباً آخر بالتفصيل..."
              className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>
        )}

        {/* PIN Indicators */}
        <div className="flex flex-col items-center justify-center py-2 space-y-2.5">
          <div className="flex items-center gap-4" dir="ltr">
            {[0, 1, 2, 3].map((idx) => {
              const isFilled = pin.length > idx;
              return (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
                    error
                      ? 'bg-rose-600 ring-4 ring-rose-500/20'
                      : isFilled
                      ? 'bg-emerald-600 ring-4 ring-emerald-500/20 scale-110'
                      : 'bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline)]'
                  }`}
                />
              );
            })}
          </div>

          {error ? (
            <p className="text-xs text-rose-700 dark:text-rose-400 font-bold flex items-center gap-1.5 mt-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>باسورد المدير غير صحيح، لا يمكن تنفيذ العملية</span>
            </p>
          ) : (
            <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              أدخل باسورد المدير السري المكون من 4 أرقام للموافقة
            </p>
          )}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2 pt-1" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleKeyPress(digit)}
              className="h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-95 text-base font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)] transition-colors border border-[var(--md-sys-color-outline-variant)] cursor-pointer"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPin('')}
            className="h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] active:scale-95 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap cursor-pointer"
          >
            مسح
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] active:scale-95 text-base font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)] transition-colors border border-[var(--md-sys-color-outline-variant)] cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            aria-label="حذف رقم"
            onClick={handleDelete}
            className="h-12 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] active:scale-95 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors border border-[var(--md-sys-color-outline-variant)] cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

