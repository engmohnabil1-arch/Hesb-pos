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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-3xl border border-amber-500/40 bg-white p-5 sm:p-6 shadow-2xl text-slate-800 space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <div className="h-10 w-10 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-slate-900 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">{actionTitle}</h3>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                {actionDescription}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setPin('');
              setError(false);
              onClose();
            }}
            className="p-1 rounded-xl text-slate-600 hover:text-slate-900 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mandatory Reason Selector when deleting/voiding/discounting/editing */}
        {requireReason && (
          <div className="p-3 rounded-2xl bg-slate-100 border border-slate-200 space-y-2 text-xs">
            <label className="block font-black text-slate-900 text-[11px]">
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
                    className={`w-full text-right px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 transition-all ${
                      active
                        ? opt.isWaste
                          ? 'bg-rose-500/15 border-rose-500 text-rose-700'
                          : 'bg-amber-500/15 border-amber-400 text-slate-900'
                        : 'bg-slate-100 border-slate-200 text-slate-800 hover:border-slate-200'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.isWaste && (
                      <span className="text-[9px] bg-rose-600/80 text-white px-1.5 py-0.5 rounded font-black shrink-0">
                        هالك مخزون
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="أو اكتب سبباً آخر بالتفصيل..."
              className="w-full rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-amber-400"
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
                  className={`h-4 w-4 rounded-full transition-all duration-200 ${
                    error
                      ? 'bg-rose-500 ring-4 ring-rose-500/20'
                      : isFilled
                      ? 'bg-amber-400 ring-4 ring-amber-400/20 scale-110'
                      : 'bg-slate-100 border border-slate-200'
                  }`}
                />
              );
            })}
          </div>

          {error ? (
            <p className="text-xs text-rose-700 font-bold flex items-center gap-1 mt-1">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>باسورد المدير غير صحيح! لا يمكن تنفيذ العملية</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-600">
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
              className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-100 active:scale-95 text-base font-black font-mono text-slate-900 transition-all border border-slate-200 shadow-sm"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setPin('')}
            className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-100 active:scale-95 text-xs font-bold text-slate-600 transition-all border border-slate-200"
          >
            مسح
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-100 active:scale-95 text-base font-black font-mono text-slate-900 transition-all border border-slate-200 shadow-sm"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleDelete}
            className="h-12 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all border border-slate-200"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
