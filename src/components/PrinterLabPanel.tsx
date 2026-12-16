// Printer Lab (packaging phase 3 + Android native BT/TCP): answers "will printing work on
// this machine?" before buying a printer. Lists Windows printers (Electron) or Android Bluetooth
// (SPP / BLE) printers, probes & scans LAN TCP 9100 directly, prints a real test page, kicks the
// cash drawer, and explains any failure in plain Arabic instead of a raw error code.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildTestPageEscPosRasterBytes } from '../utils/directPrinter';
import {
  describePrintFailure,
  isDesktopShell,
  listAvailablePrinters,
  probeNetworkPrinter,
  scanPrintersOnSubnet,
  sendRawOverNetwork,
  sendRawToInstalledPrinter,
  type AvailablePrinter,
  type ProbeResult,
} from '../utils/printTransport';
import { isAndroidApp } from '../utils/platformBridge';
import {
  getSavedAndroidBluetoothPrinter,
  listAndroidBluetoothPrinters,
  printBytesViaAndroidBluetooth,
  saveAndroidBluetoothPrinter,
  type AndroidBluetoothDeviceInfo,
} from '../utils/androidPrinter';

type PaperWidth = '80mm' | '58mm' | 'A4';

const DRAWER_PULSE = new Uint8Array([0x1b, 0x70, 0x00, 0x19, 0xfa]);

interface LogEntry {
  id: number;
  ok: boolean;
  text: string;
}

export default function PrinterLabPanel() {
  const desktop = isDesktopShell();
  const android = isAndroidApp();
  const [printers, setPrinters] = useState<AvailablePrinter[]>([]);
  const [btPrinters, setBtPrinters] = useState<AndroidBluetoothDeviceInfo[]>([]);
  const [savedBtAddress, setSavedBtAddress] = useState<string>(
    () => getSavedAndroidBluetoothPrinter()?.address || ''
  );
  const [paperWidth, setPaperWidth] = useState<PaperWidth>('80mm');
  const [ip, setIp] = useState('192.168.1.50');
  const [port, setPort] = useState('9100');
  const [subnet, setSubnet] = useState('192.168.1');
  const [busy, setBusy] = useState('');
  const [log, setLog] = useState<LogEntry[]>([]);
  const [copied, setCopied] = useState(false);

  // A shop owner cannot describe a printer fault over the phone. One button produces the evidence a
  // support call actually needs: what the machine sees, and what each attempt returned.
  const copyDiagnostics = useCallback(async () => {
    const platform =
      (window.electronAPI && window.electronAPI.platform) ||
      (android ? 'android-capacitor' : 'browser');
    const savedBt = getSavedAndroidBluetoothPrinter();
    const lines = [
      'تقرير تشخيص الطباعة — حِسبة POS',
      `التوقيت: ${new Date().toLocaleString('ar-EG')}`,
      `المنصة: ${platform}`,
      `مقاس الورق: ${paperWidth}`,
      `الهدف الحالي: ${ip}:${port}`,
      `طابعة بلوتوث أندرويد المحفوظة: ${savedBt ? `${savedBt.name} (${savedBt.address} / ${savedBt.transport})` : 'لا يوجد'}`,
      `الطابعات المثبتة: ${printers.length ? printers.map((p) => p.displayName).join(' | ') : 'لا يوجد'}`,
      '--- آخر المحاولات ---',
      ...(log.length ? log.map((entry) => `${entry.ok ? 'نجح' : 'فشل'} — ${entry.text}`) : ['لا محاولات بعد']),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }, [android, ip, log, paperWidth, port, printers]);

  const push = useCallback((result: ProbeResult) => {
    setLog((previous) =>
      [{ id: Date.now() + Math.random(), ok: result.ok, text: result.message }, ...previous].slice(0, 6)
    );
  }, []);

  const refreshPrinters = useCallback(async () => {
    const list = await listAvailablePrinters();
    setPrinters(list);
  }, []);

  const refreshAndroidBluetooth = useCallback(
    async (scanBle = true) => {
      const res = await listAndroidBluetoothPrinters({ scanBle });
      setBtPrinters(res.devices);
      return { ok: res.ok, code: res.code, message: res.message };
    },
    []
  );

  useEffect(() => {
    if (desktop) void refreshPrinters();
    if (android) void refreshAndroidBluetooth(false);
  }, [android, desktop, refreshAndroidBluetooth, refreshPrinters]);

  const target = useMemo(() => `${ip}:${port}`, [ip, port]);

  const run = useCallback(
    async (label: string, action: () => Promise<ProbeResult>) => {
      setBusy(label);
      try {
        push(await action());
      } catch {
        push({ ok: false, code: 'UNKNOWN', message: describePrintFailure('UNKNOWN') });
      } finally {
        setBusy('');
      }
    },
    [push]
  );

  const testBytes = useCallback(
    () => buildTestPageEscPosRasterBytes(target, paperWidth, true, false),
    [target, paperWidth]
  );

  return (
    <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">مختبر الطابعات — افحص قبل ما تشتري</div>
          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            يعرض الطابعات المثبتة وطابعات البلوتوث (أندرويد)، يفحص الشبكة، ويطبع صفحة اختبار ويشرح سبب أي فشل بلغة مفهومة.
          </div>
        </div>
        <select
          aria-label="مقاس الورق"
          value={paperWidth}
          onChange={(event) => setPaperWidth(event.target.value as PaperWidth)}
          className="rounded-lg border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] px-2 py-1 text-[11px]"
        >
          <option value="80mm">80mm</option>
          <option value="58mm">58mm</option>
          <option value="A4">A4</option>
        </select>
      </div>

      <div className="rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">1) طابعات ويندوز المثبتة</div>
          <button
            type="button"
            onClick={() => void refreshPrinters()}
            className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
          >
            تحديث القائمة
          </button>
        </div>
        {!desktop && (
          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
            قائمة طابعات ويندوز تظهر داخل نسخة سطح المكتب (exe) فقط. باقي الاختبارات تعمل هنا.
          </div>
        )}
        {desktop && printers.length === 0 && (
          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">لا توجد طابعة مثبتة على هذا الجهاز بعد.</div>
        )}
        {printers.map((printer) => (
          <div key={printer.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--md-sys-color-surface-container)] px-2.5 py-1.5">
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface)]" dir="ltr">
              {printer.displayName}{printer.isDefault ? ' (افتراضية)' : ''}
            </span>
            <span className="flex gap-1.5">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  void run('printer', () =>
                    sendRawToInstalledPrinter(printer.name, buildTestPageEscPosRasterBytes(printer.name, paperWidth, true, false))
                  )
                }
                className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
              >
                صفحة اختبار
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => void run('drawer', () => sendRawToInstalledPrinter(printer.name, DRAWER_PULSE))}
                className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
              >
                فتح الدرج
              </button>
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
            2) طابعة البلوتوث على أندرويد (SPP / BLE)
          </div>
          <button
            type="button"
            disabled={Boolean(busy) || !android}
            onClick={() => void run('bt-scan', () => refreshAndroidBluetooth(true))}
            className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)] disabled:opacity-50"
          >
            بحث بلوتوث / BLE
          </button>
        </div>
        {!android && (
          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
            فحص البلوتوث المباشر (SPP وBLE) يعمل داخل تطبيق الأندرويد المثبّت على الهاتف أو التابلت.
          </div>
        )}
        {android && btPrinters.length === 0 && (
          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
            لم تُعرض طابعات بلوتوث بعد — اضغط «بحث بلوتوث / BLE» وتأكد من تشغيل البلوتوث.
          </div>
        )}
        {btPrinters.map((dev) => {
          const isSaved = savedBtAddress === dev.address;
          return (
            <div
              key={dev.address}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--md-sys-color-surface-container)] px-2.5 py-1.5"
            >
              <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface)]" dir="ltr">
                {dev.name} ({dev.address} · {dev.transport.toUpperCase()})
                {isSaved ? ' ✓' : ''}
              </div>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    saveAndroidBluetoothPrinter({
                      address: dev.address,
                      name: dev.name,
                      transport: dev.transport,
                    });
                    setSavedBtAddress(dev.address);
                    void run('bt-test', async () => {
                      const res = await printBytesViaAndroidBluetooth(
                        buildTestPageEscPosRasterBytes(dev.name, paperWidth, true, false),
                        dev.address,
                        dev.transport
                      );
                      return { ok: res.ok, code: res.code, message: res.message };
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
                >
                  ربط وصفحة اختبار
                </button>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() =>
                    void run('bt-drawer', async () => {
                      const res = await printBytesViaAndroidBluetooth(
                        DRAWER_PULSE,
                        dev.address,
                        dev.transport
                      );
                      return { ok: res.ok, code: res.code, message: res.message };
                    })
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
                >
                  فتح الدرج
                </button>
              </span>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 space-y-2">
        <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
          3) طابعة الشبكة (IP){android ? ' — اتصال TCP مباشر من أندرويد' : ''}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            dir="ltr"
            aria-label="عنوان IP الطابعة"
            value={ip}
            onChange={(event) => setIp(event.target.value.trim())}
            className="rounded-lg border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] px-2 py-1 text-[11px] font-mono"
          />
          <input
            dir="ltr"
            aria-label="منفذ الطابعة"
            value={port}
            onChange={(event) => setPort(event.target.value.trim())}
            className="rounded-lg border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] px-2 py-1 text-[11px] font-mono"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void run('probe', () => probeNetworkPrinter(ip, Number(port) || 9100))}
              className="flex-1 px-2 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
            >
              فحص الاتصال
            </button>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void run('net', () => sendRawOverNetwork(ip, Number(port) || 9100, testBytes()))}
              className="flex-1 px-2 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]"
            >
              صفحة اختبار
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            dir="ltr"
            aria-label="بداية شبكة البحث"
            value={subnet}
            onChange={(event) => setSubnet(event.target.value.trim())}
            className="rounded-lg border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container)] px-2 py-1 text-[11px] font-mono w-40"
          />
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() =>
              void run('scan', async () => {
                const result = await scanPrintersOnSubnet(subnet, Number(port) || 9100);
                if (result.ok && result.hosts.length) setIp(result.hosts[0]);
                return { ok: result.ok, code: 'SCAN', message: result.message };
              })
            }
            className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
          >
            ابحث في الشبكة
          </button>
          <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
            يفحص 254 عنواناً على المنفذ الحالي — قد يستغرق ثانيتين.
          </span>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">4) سجل التشخيص</span>
          <button
            type="button"
            onClick={() => void copyDiagnostics()}
            className="px-2.5 py-1 rounded-lg text-[11px] border border-[var(--md-sys-color-outline-variant)]"
          >
            {copied ? 'تم النسخ ✓' : 'نسخ التقرير للدعم'}
          </button>
        </div>
        {busy && <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">جارٍ التنفيذ…</div>}
        {log.map((entry) => (
          <div
            key={entry.id}
            className={`text-[11px] rounded-lg px-2.5 py-1.5 border ${
              entry.ok
                ? 'border-[var(--md-sys-color-primary-container)] bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'
                : 'border-[var(--md-sys-color-error-container)] bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
            }`}
          >
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}