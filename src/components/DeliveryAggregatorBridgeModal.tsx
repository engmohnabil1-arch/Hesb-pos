import React, { useState } from 'react';
import { X, Download, Copy, Check, Sparkles, Smartphone, QrCode, Globe, Printer, ShieldCheck } from 'lucide-react';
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
      className="fixed inset-0 z-[250] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[880px] rounded-3xl bg-[#090d16] border-2 border-[#d4af37]/40 shadow-2xl p-5 sm:p-7 text-white my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4 shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xl">🛵</span>
              <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/40 text-[#facc15]">
                كاشير وإدارة • Cashier & ERP
              </span>
              <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                مدمج في المنظومة
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white leading-snug">
              كاشير وإدارة: وحدة ربط ماكينات وتطبيقات الطلبات والتوصيل الخارجي
            </h2>
            <p className="text-xs sm:text-[13px] text-white/70 font-medium mt-1">
              حل أزمة المطاعم والكافيهات: لا حاجة لإعادة إدخال إيصالات رول الورق يدوياً في الكاشير!
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-white/10 py-3 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('architecture')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition cursor-pointer ${
              activeTab === 'architecture'
                ? 'bg-[#d4af37] text-black shadow-md'
                : 'bg-white/[0.05] text-white/75 hover:bg-white/10'
            }`}
          >
            1. حل أزمة المطاعم والكافيهات
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition cursor-pointer ${
              activeTab === 'simulator'
                ? 'bg-[#d4af37] text-black shadow-md'
                : 'bg-white/[0.05] text-white/75 hover:bg-white/10'
            }`}
          >
            2. محاكي الأوردرات الخارجي الحي
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition cursor-pointer ${
              activeTab === 'setup'
                ? 'bg-[#d4af37] text-black shadow-md'
                : 'bg-white/[0.05] text-white/75 hover:bg-white/10'
            }`}
          >
            3. ملف التحميل وأكواد الـ Webhook
          </button>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {activeTab === 'architecture' && (
            <div className="space-y-4 text-xs sm:text-sm">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 leading-relaxed">
                <strong className="block text-amber-300 font-black mb-1">
                  🚨 ما هي المشكلة الحقيقية في كل مطعم وكافيه؟
                </strong>
                في معظم المطاعم، توجد ماكينة خاصة لطلبات (تيرمينال طلبات، أو تابلت هنقرستيشن، أو جهاز جاهز).
                عندما يطلب الزبون، يخرج إيصال رول ورق من الماكينة، فيضطر الكاشير يدوياً لمسك الورقة وإعادة
                كتابة ونقر جميع الأصناف والمشروبات والملاحظات داخل سيستم الكاشير! هذا يسبب:
                <ul className="list-disc list-inside mt-2 space-y-1 text-white/80">
                  <li>بطء شديد وتأخير الأوردرات وتكدس الكاشير في أوقات الذروة.</li>
                  <li>أخطاء بشرية في تسجيل الأسعار أو تفويت الملاحظات (مثل: بدون بصل / صوص إضافي).</li>
                  <li>عدم تزامن رصيد المخزن ومكونات الريسبي لحظياً.</li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 leading-relaxed">
                <strong className="block text-emerald-300 font-black mb-1">
                  💡 الحل المدمج في «حِسبة — كل شغلك محسوب» ككاشير وإدارة
                </strong>
                النظام يربط ماكينة وتطبيقات التوصيل الخارجي مباشرة بشاشة الكاشير والمطبخ عبر 3 طرق مرنة:
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/10 space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 font-black flex items-center justify-center">
                    <Globe className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-white text-sm">1. Webhook وAPI السحابي</h4>
                  <p className="text-white/70 text-xs leading-relaxed">
                    استقبال إشعار الأوردر فورياً من بوابة الشريك (Partner Portal) مباشرة لكاشير وإدارة حِسبة، ليدخل في ثانية واحدة للمطبخ وحسابات اليومية.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/10 space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-white text-sm">2. مسح باركود إيصال الماكينة</h4>
                  <p className="text-white/70 text-xs leading-relaxed">
                    مسح الـ QR أو الباركود المطبوع على إيصال ماكينة التوصيل بكاميرا الكاشير أو قارئ 2D، فيقوم النظام بتفكيك الأصناف والأسعار وفتح الفاتورة بلمسة واحدة.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/10 space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 font-black flex items-center justify-center">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-white text-sm">3. جسر إشعارات تابلت الأندرويد</h4>
                  <p className="text-white/70 text-xs leading-relaxed">
                    تطبيق جسر مصغر على تابلت التوصيل يلتقط إشعار الأوردر فور وصوله ويرسله تلقائياً لكاشير وإدارة حِسبة عبر الشبكة المحلية (LAN) حتى بدون نت خارجي.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'simulator' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#0f172a] border border-white/10">
                <div className="text-xs text-white/70 mb-2 font-bold">
                  جرّب إرسال أوردر تجريبي وشاهد كيف يستقبله كاشير وإدارة حِسبة لحظياً:
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSimulate('talabat')}
                    className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black text-xs transition cursor-pointer"
                  >
                    🍔 إرسال أوردر تجريبي (طلبات)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulate('hungerstation')}
                    className="px-3.5 py-2 rounded-xl bg-yellow-600 hover:bg-yellow-500 text-black font-black text-xs transition cursor-pointer"
                  >
                    🍕 إرسال أوردر تجريبي (هنقرستيشن)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSimulate('jahez')}
                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition cursor-pointer"
                  >
                    ☕ إرسال أوردر تجريبي (جاهز)
                  </button>
                </div>
              </div>

              {/* Feed of simulated incoming orders */}
              <div className="space-y-2.5">
                <div className="text-xs font-black text-white/80">
                  سجل الأوردرات المستلمة والموزعة تلقائياً على الكاشير والمطبخ:
                </div>
                {simulatedOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-2xl bg-[#0f172a] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md font-black text-[11px] ${
                            ord.aggregator === 'talabat'
                              ? 'bg-orange-500 text-white'
                              : ord.aggregator === 'hungerstation'
                              ? 'bg-yellow-500 text-black'
                              : 'bg-red-500 text-white'
                          }`}
                        >
                          {ord.aggregator === 'talabat'
                            ? 'طلبات Talabat'
                            : ord.aggregator === 'hungerstation'
                            ? 'هنقرستيشن'
                            : 'جاهز Jahez'}
                        </span>
                        <strong className="text-white font-mono">{ord.orderCode}</strong>
                        <span className="text-white/50">• العميل: {ord.customerName}</span>
                      </div>
                      <span className="text-white/40 text-[11px] font-mono">{ord.time}</span>
                    </div>

                    <div className="text-xs text-white/80 pr-2">
                      {ord.items.join(' + ')}
                    </div>

                    <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3 text-emerald-400 font-bold">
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
                      <div className="font-mono font-black text-[#facc15]">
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
              <div className="p-4 rounded-2xl bg-slate-900 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-white text-sm flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#d4af37]" />
                    <span>عنوان Webhook المحلي لكاشير حِسبة (Local LAN Endpoint)</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('http://127.0.0.1:19100/delivery-order');
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedCode ? 'تم النسخ' : 'نسخ الرابط'}</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-black font-mono text-sky-400 text-xs direction-ltr text-left overflow-x-auto">
                  POST http://127.0.0.1:19100/delivery-order
                </div>

                <div className="text-white/60 text-xs">
                  مثال على هيكل بيانات الأوردر (JSON Payload) المدعوم:
                </div>

                <div className="p-3 rounded-xl bg-black font-mono text-emerald-400 text-xs direction-ltr text-left overflow-x-auto max-h-48 whitespace-pre">
                  {sampleWebhookPayload}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <h4 className="font-black text-emerald-300 text-sm">
                    تحميل ملف الجسر المستقل (Hesba-Delivery-Aggregator-Bridge.html)
                  </h4>
                  <p className="text-emerald-200/80 text-xs mt-0.5">
                    يعمل أوفلاين كأداة اختبار وإعداد سريعة لماكينات الطلبات على أي تابلت أو كمبيوتر
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
                  className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center gap-2 shrink-0 cursor-pointer shadow-lg"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل ملف الجسر المستقل</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-white/10 pt-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-white/50">
            «حِسبة — كل شغلك محسوب» • وحدة الربط لماكينات التوصيل الخارجي
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
              className="px-4 py-2 rounded-xl bg-[#d4af37] text-black font-black text-xs flex items-center gap-1.5 cursor-pointer hover:bg-amber-400 transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تحميل الأداة (ملف مستقل)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
