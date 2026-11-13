import React, { useState } from 'react';
import { Lock, ShieldCheck, X, Delete, AlertCircle, CheckCircle2 } from 'lucide-react';
import { verifyPinInput } from '../utils/securityEngine';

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

  if (!isOpen) return null;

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      onClick={() => {
        setPin('');
        setError(false);
        onClose();
      }}
      dir="rtl"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={actionTitle}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-900 space-y-4 my-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <div className="h-10 w-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{actionTitle}</h3>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                {actionDescription}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق نافذة التحقق"
            onClick={() => {
              setPin('');
              setError(false);
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mandatory Reason Selector when deleting/voiding/discounting/editing */}
        {requireReason && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <label
              htmlFor="admin-pin-custom-reason"
              className="block font-bold text-slate-900 text-xs"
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
                    className={`w-full text-right px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? opt.isWaste
                          ? 'bg-rose-50 border-rose-500 text-rose-800'
                          : 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.isWaste && (
                      <span className="text-[10px] bg-rose-600 text-white px-1.5 py-0.5 rounded font-semibold shrink-0 whitespace-nowrap">
                        هالك مخزون
                      </span>
                    )}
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
              className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>
        )}

        {/* PIN Indicators */}
        <div className="flex flex-col items-center justify-center py-1 space-y-2">
          <div className="flex items-center gap-3.5" dir="ltr">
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
                      : 'bg-slate-100 border border-slate-300'
                  }`}
                />
              );
            })}
          </div>

          {error ? (
            <p className="text-xs text-rose-700 font-semibold flex items-center gap-1 mt-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>باسورد المدير غير صحيح، لا يمكن تنفيذ العملية</span>
            </p>
          ) : (
            <p className="text-xs text-slate-600">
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
              className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 active:scale-95 text-base font-bold font-mono tabular-nums text-slate-900 transition-colors border border-slate-200"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPin('')}
            className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 active:scale-95 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors border border-slate-200 whitespace-nowrap"
          >
            مسح
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 active:scale-95 text-base font-bold font-mono tabular-nums text-slate-900 transition-colors border border-slate-200"
          >
            0
          </button>

          <button
            type="button"
            aria-label="حذف رقم"
            onClick={handleDelete}
            className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors border border-slate-200"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
