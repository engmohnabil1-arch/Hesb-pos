import React, { useState } from 'react';
import { X, Download, Copy, Check, Smartphone, QrCode, Globe, Printer, ShieldCheck } from 'lucide-react';
import { downloadStandaloneDeliveryAggregatorBridge } from '../utils/standaloneKeygenBuilder';
import {
  broadcastAggregatorOrder,
  savePendingAggregatorOrder,
  calculateAggregatorFinancials,
} from '../utils/deliveryIntegrationDraft';

interface DeliveryAggregatorBridgeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SimulatedOrder {
  id: string;
  aggregator: 'talabat' | 'hungerstation' | 'jahez';
  orderCode: string;
  customerName: string;
  items: string[];
  total: number;
  time: string;
}

export const DeliveryAggregatorBridgeModal: React.FC<DeliveryAggregatorBridgeModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'architecture' | 'simulator' | 'setup'>('architecture');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [simulatedOrders, setSimulatedOrders] = useState<SimulatedOrder[]>([
    {
      id: 'init-1',
      aggregator: 'talabat',
      orderCode: 'TB-78921',
      customerName: 'أحمد محمود',
      items: ['2x برجر دوبل لحم أنجوس', '1x بطاطس وسط مبهرة', '2x كولا كانز 330 مل'],
      total: 380,
      time: 'منذ دقيقة',
    },
  ]);

  if (!isOpen) return null;

  const handleSimulate = (aggregator: 'talabat' | 'hungerstation' | 'jahez') => {
    const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    let code = '';
    let name = '';
    let items: string[] = [];
    let total = 0;

    if (aggregator === 'talabat') {
      code = 'TB-' + Math.floor(10000 + Math.random() * 90000);
      name = 'طارق عبد الله';
      items = ['1x بيتزا سوبر سوبريم لارج', '1x تشيزي جارليك بريد', '1x لتر بيبسي'];
      total = 310;
    } else if (aggregator === 'hungerstation') {
      code = 'HS-' + Math.floor(10000 + Math.random() * 90000);
      name = 'فيصل العتيبي';
      items = ['2x وجبة شاورما عربي دجاج مع ثوم ومخلل', '1x بطاطس بالجبنة'];
      total = 195;
    } else {
      code = 'JH-' + Math.floor(10000 + Math.random() * 90000);
      name = 'سارة الشريف';
      items = ['2x سبانش لاتيه بارد حليب شوفان', '1x كيكة زعفران'];
      total = 145;
    }

    const newOrd: SimulatedOrder = {
      id: 'sim-' + Date.now(),
      aggregator,
      orderCode: code,
      customerName: name,
      items,
      total,
      time: timeStr,
    };

    setSimulatedOrders((prev) => [newOrd, ...prev.slice(0, 5)]);

    // Broadcast live event to POS & Delivery tabs
    const financials = calculateAggregatorFinancials(total, aggregator);
    const incomingPayload = {
      id: newOrd.id,
      platform: aggregator,
      platformOrderId: code,
      orderReference: code,
      customerName: name,
      customerPhone: '0501234567',
      customerAddress: 'استلام كابتن المنصة من الفرع',
      items: items.map((it) => {
        const parts = it.split('x ');
        const q = parseInt(parts[0], 10) || 1;
        const n = parts[1] || it;
        return {
          name: n,
          quantity: q,
          unitPrice: Math.round(total / (items.length * q)),
          totalPrice: Math.round(total / items.length),
        };
      }),
      subtotal: total,
      tax: 0,
      deliveryFee: 0,
      discount: 0,
      grandTotal: total,
      commissionPercent: financials.commissionPercent,
      commissionAmount: financials.commissionAmount,
      netPayableToStore: financials.netPayableToStore,
      createdAtIso: new Date().toISOString(),
      status: 'pending' as const,
    };
    savePendingAggregatorOrder(incomingPayload);
    broadcastAggregatorOrder(incomingPayload);
  };

  const sampleWebhookPayload = `{
  "aggregator": "talabat",
  "externalOrderId": "TB-89421",
  "customerName": "أحمد إبراهيم",
  "customerPhone": "01001234567",
  "items": [
    { "name": "ساندوتش زنجر سوبريم", "qty": 2, "price": 140, "notes": "بدون مايونيز" },
    { "name": "بيبسي كانز 330 مل", "qty": 2, "price": 25 }
  ],
  "total": 330,
  "deliveryFee": 20,
  "aggregatorCommission": 45,
  "paymentType": "aggregator_online_wallet"
}`;

  return (
    <div
      className="fixed inset-0 z-[250] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="وحدة ربط ماكينات وتطبيقات الطلبات والتوصيل الخارجي"
        className="relative w-full max-w-[880px] rounded-xl bg-white border border-slate-200 shadow-xl p-5 sm:p-7 text-slate-900 my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1.5 text-xs">
              <span className="font-semibold text-slate-700">
                كاشير وإدارة · Cashier &amp; ERP
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-emerald-700 font-semibold">
                مدمج في المنظومة
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              وحدة ربط ماكينات وتطبيقات الطلبات والتوصيل الخارجي
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 font-medium mt-1">
              حل أزمة المطاعم والكافيهات: لا حاجة لإعادة إدخال إيصالات رول الورق يدوياً في الكاشير
            </p>
          </div>

          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200 py-3 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('architecture')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'architecture'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            1. حل أزمة المطاعم والكافيهات
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'simulator'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            2. محاكي الأوردرات الخارجي الحي
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'setup'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            3. ملف التحميل وأكواد الـ Webhook
          </button>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {activeTab === 'architecture' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-slate-800 leading-relaxed">
                <strong className="block text-amber-950 font-bold mb-1">
                  ما هي المشكلة الحقيقية في كل مطعم وكافيه؟
                </strong>
                في معظم المطاعم، توجد ماكينة خاصة لطلبات (تيرمينال طلبات، أو تابلت هنقرستيشن، أو جهاز جاهز).
                عندما يطلب الزبون، يخرج إيصال رول ورق من الماكينة، فيضطر الكاشير يدوياً لمسك الورقة وإعادة
                كتابة ونقر جميع الأصناف والمشروبات والملاحظات داخل سيستم الكاشير! هذا يسبب:
                <ul className="list-disc list-inside mt-2 space-y-1 text-slate-700">
                  <li>بطء شديد وتأخير الأوردرات وتكدس الكاشير في أوقات الذروة.</li>
                  <li>أخطاء بشرية في تسجيل الأسعار أو تفويت الملاحظات (مثل: بدون بصل / صوص إضافي).</li>
                  <li>عدم تزامن رصيد المخزن ومكونات الريسبي لحظياً.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 leading-relaxed">
                <strong className="block text-emerald-900 font-bold mb-1">
                  الحل المدمج في «حِسبة — كل شغلك محسوب» ككاشير وإدارة
                </strong>
                النظام يربط ماكينة وتطبيقات التوصيل الخارجي مباشرة بشاشة الكاشير والمطبخ عبر 3 طرق مرنة:
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                    <Globe className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">1. Webhook وAPI السحابي</h4>
                  <p className="text-slate-600 text-xs leading-relaxed">
                    استقبال إشعار الأوردر فورياً من بوابة الشريك (Partner Portal) مباشرة لكاشير وإدارة حِسبة، ليدخل في ثانية واحدة للمطبخ وحسابات اليومية.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">2. مسح باركود إيصال الماكينة</h4>
                  <p className="text-slate-600 text-xs leading-relaxed">
                    مسح الـ QR أو الباركود المطبوع على إيصال ماكينة التوصيل بكاميرا الكاشير أو قارئ 2D، فيقوم النظام بتفكيك الأصناف والأسعار وفتح الفاتورة بلمسة واحدة.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="w-10 h-10 rounded-lg bg-slate-800 text-white flex items-center justify-center">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">3. جسر إشعارات تابلت الأندرويد</h4>
                  <p className="text-slate-600 text-xs leading-relaxed">
                    تطبيق جسر مصغر على تابلت التوصيل يلتقط إشعار الأوردر فور وصوله ويرسله تلقائياً لكاشير وإدارة حِسبة عبر الشبكة المحلية (LAN) حتى بدون نت خارجي.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'simulator' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-700 mb-2.5 font-semibold">
                  جرّب إرسال أوردر تجريبي وشاهد كيف يستقبله كاشير وإدارة حِسبة لحظياً:
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulate('talabat')}
                    className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    إرسال أوردر تجريبي (طلبات)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulate('hungerstation')}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    إرسال أوردر تجريبي (هنقرستيشن)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulate('jahez')}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    إرسال أوردر تجريبي (جاهز)
                  </button>
                </div>
              </div>

              {/* Feed of simulated incoming orders */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800">
                  سجل الأوردرات المستلمة والموزعة تلقائياً على الكاشير والمطبخ:
                </div>
                {simulatedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                            ord.aggregator === 'talabat'
                              ? 'bg-orange-600 text-white'
                              : ord.aggregator === 'hungerstation'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {ord.aggregator === 'talabat'
                            ? 'طلبات Talabat'
                            : ord.aggregator === 'hungerstation'
                            ? 'هنقرستيشن'
                            : 'جاهز Jahez'}
                        </span>
                        <strong className="text-slate-900 font-mono tabular-nums">{ord.orderCode}</strong>
                        <span className="text-slate-500">· العميل: {ord.customerName}</span>
                      </div>
                      <span className="text-slate-500 text-[11px] font-mono tabular-nums">{ord.time}</span>
                    </div>

                    <div className="text-xs text-slate-700 pr-2">
                      {ord.items.join(' + ')}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-3 text-emerald-700 font-semibold">
                        <span className="flex items-center gap-1">
                          <Check className="h-3.5 w-3.5" />
                          أُدرج في الكاشير
                        </span>
                        <span className="flex items-center gap-1">
                          <Printer className="h-3.5 w-3.5" />
                          طُبع بالمطبخ KDS
                        </span>
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          خُصم من المخزن
                        </span>
                      </div>
                      <div className="font-mono tabular-nums font-bold text-slate-900">
                        الإجمالي: {ord.total} ج.م / ر.س
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'setup' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Globe className="h-4 w-4 text-slate-700" />
                    <span>عنوان Webhook المحلي لكاشير حِسبة (Local LAN Endpoint)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('http://127.0.0.1:19100/delivery-order');
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCode ? 'تم النسخ' : 'نسخ الرابط'}</span>
                  </button>
                </div>

                <div className="p-3 rounded-lg bg-slate-950 font-mono text-sky-400 text-xs direction-ltr text-left overflow-x-auto">
                  POST http://127.0.0.1:19100/delivery-order
                </div>

                <div className="text-slate-600 text-xs font-medium">
                  مثال على هيكل بيانات الأوردر (JSON Payload) المدعوم:
                </div>

                <div className="p-3 rounded-lg bg-slate-950 font-mono text-emerald-400 text-xs direction-ltr text-left overflow-x-auto max-h-48 whitespace-pre">
                  {sampleWebhookPayload}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-emerald-950 text-sm">
                    تحميل ملف الجسر المستقل (Hesba-Delivery-Aggregator-Bridge.html)
                  </h4>
                  <p className="text-emerald-800 text-xs mt-0.5">
                    يعمل أوفلاين كأداة اختبار وإعداد سريعة لماكينات الطلبات على أي تابلت أو كمبيوتر
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل ملف الجسر المستقل</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            «حِسبة — كل شغلك محسوب» · وحدة الربط لماكينات التوصيل الخارجي
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تحميل الأداة (ملف مستقل)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
