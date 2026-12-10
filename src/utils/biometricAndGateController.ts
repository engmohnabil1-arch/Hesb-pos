import { Employee } from '../types';
import { isElectronShell } from './platformBridge';
import { getActiveBridgePort, getLocalBridgeAuthHeaders } from './directPrinter';
import { notifySectorHubChanged } from './sectorHubSync';
import { resolveApiUrl } from './lanClient';

// ============================================================================
// 1. REAL WEBSERIAL USB RELAY & NETWORK TURNSTILE CONTROLLER
//    (Controls Tripod Turnstiles, Flap Barriers & Magnetic Door Locks 12V)
// ============================================================================

export interface GateHardwareConfig {
  connectionMode: 'usb_serial_relay' | 'network_ip_webhook';
  networkGateIp: string; // e.g., 192.168.1.205
  pulseDurationSeconds: number; // Default 3 seconds
  autoOpenOnValidScan: boolean;
  soundAlertsEnabled: boolean;
}

export interface GateAccessLogEntry {
  id: string;
  timestampIso: string;
  timeFormatted: string;
  dateIso: string;
  eventType: 'allowed_member' | 'denied_expired' | 'manual_override';
  memberName: string;
  memberCode: string;
  biometricOrCardId?: string;
  daysRemaining?: number;
  triggeredByRole: 'cashier' | 'owner' | 'kiosk_self_service';
  notes: string;
  relayOpened: boolean;
}

const GATE_CONFIG_STORAGE_KEY = 'hisba_gym_gate_hw_config_v1';
const GATE_LOGS_STORAGE_KEY = 'hisba_gym_gate_access_logs_v1';

// Singleton WebSerial port reference in memory during active session
let activeSerialPort: any = null;
let isGateCurrentlyOpen = false;

export function getGateHardwareConfig(): GateHardwareConfig {
  try {
    const raw = localStorage.getItem(GATE_CONFIG_STORAGE_KEY);
    if (raw) {
      return {
        connectionMode: 'usb_serial_relay',
        networkGateIp: '192.168.1.205',
        pulseDurationSeconds: 3,
        autoOpenOnValidScan: true,
        soundAlertsEnabled: true,
        ...JSON.parse(raw),
      };
    }
  } catch (_e) {}
  return {
    connectionMode: 'usb_serial_relay',
    networkGateIp: '192.168.1.205',
    pulseDurationSeconds: 3,
    autoOpenOnValidScan: true,
    soundAlertsEnabled: true,
  };
}

export function saveGateHardwareConfig(cfg: GateHardwareConfig): void {
  try {
    localStorage.setItem(GATE_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    notifySectorHubChanged(GATE_CONFIG_STORAGE_KEY);
  } catch (_e) {}
}

export function isUsbRelayConnected(): boolean {
  return Boolean(activeSerialPort);
}

export function isGateOpenRightNow(): boolean {
  return isGateCurrentlyOpen;
}

/**
 * Prompts the user to pair a USB Serial Relay module (CH340 / LCUS-1 / Arduino Relay)
 * at 9600 baud using the browser's native WebSerial API.
 */
export async function connectUsbRelayGate(): Promise<{
  connected: boolean;
  message: string;
}> {
  try {
    const nav = navigator as any;
    if (!nav.serial) {
      return {
        connected: false,
        message:
          'متصفحك الحالي لا يدعم توصيل كابل البوابة المباشر — استخدم Chrome أو Edge على الكمبيوتر، أو استخدم وضع بوابة الشبكة.',
      };
    }

    const port = await nav.serial.requestPort();
    await port.open({ baudRate: 9600 });
    activeSerialPort = port;

    return {
      connected: true,
      message: 'تم الاتصال بوحدة فتح البوابة بنجاح ✓',
    };
  } catch (err: any) {
    return {
      connected: false,
      message:
        err?.name === 'NotFoundError'
          ? 'لم يتم اختيار منفذ البوابة — تأكد من توصيل كابل البوابة بالكمبيوتر.'
          : `تعذر فتح منفذ البوابة: ${err?.message || 'خطأ غير معروف'}`,
    };
  }
}

// ============================================================================
// 0. REALISTIC HARDWARE AUDIO FEEDBACK (ZKTeco Beep, Solenoid Relay, Denied Alarm)
// ============================================================================

export function playBiometricSuccessBeep(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1850, ctx.currentTime);
    osc.frequency.setValueAtTime(2400, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {}
}

export function playGateGrantedSound(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    // 1. Solenoid mechanical relay click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(140, ctx.currentTime);
    clickOsc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.06);
    clickGain.gain.setValueAtTime(0.35, ctx.currentTime);
    clickGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.06);
    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start();
    clickOsc.stop(ctx.currentTime + 0.07);

    // 2. Access Granted dual ascending tone
    const chime = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.06); // C6
    chime.frequency.setValueAtTime(1318.5, ctx.currentTime + 0.16); // E6
    chime.frequency.setValueAtTime(1567.98, ctx.currentTime + 0.26); // G6
    chimeGain.gain.setValueAtTime(0.2, ctx.currentTime + 0.06);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chime.start(ctx.currentTime + 0.06);
    chime.stop(ctx.currentTime + 0.46);
  } catch {}
}

export function playGateDeniedAlarm(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    for (let i = 0; i < 3; i++) {
      const start = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, start);
      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.11);
    }
  } catch {}
}

export function playCashDrawerKickSound(): void {
  // If running in Desktop wrapper container, trigger physical drawer RJ11 pulse!
  if (isElectronShell()) {
    try {
      window.electronAPI?.kickCashDrawer();
    } catch (_e) {}
  }

  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    // Cash drawer bell ding + spring release
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2093, ctx.currentTime); // High bell C7
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.56);
  } catch {}
}

/**
 * Sends a real hardware pulse to unlock the Turnstile / Magnetic Door Lock
 * for `pulseDurationSeconds` (e.g., 3 seconds) and then re-locks it automatically.
 * Standard LCUS-1 / CH340 Hex Protocol:
 * - OPEN Channel 1:  [0xA0, 0x01, 0x01, 0xA2]
 * - CLOSE Channel 1: [0xA0, 0x01, 0x00, 0xA1]
 */
export async function triggerTurnstileRelayPulse(
  customSeconds?: number
): Promise<{
  opened: boolean;
  modeUsed: 'usb_serial' | 'network_ip' | 'none';
  durationSec: number;
  hardwareDetail?: string;
  error?: string;
}> {
  const cfg = getGateHardwareConfig();
  const durationSec = customSeconds || cfg.pulseDurationSeconds || 3;

  // 1. Try real WebSerial USB Relay if connected
  if (activeSerialPort && activeSerialPort.writable) {
    try {
      const writer = activeSerialPort.writable.getWriter();
      // Send Relay ON command: A0 01 01 A2
      await writer.write(new Uint8Array([0xa0, 0x01, 0x01, 0xa2]));
      writer.releaseLock();

      isGateCurrentlyOpen = true;
      if (cfg.soundAlertsEnabled !== false) {
        playGateGrantedSound();
      }

      setTimeout(async () => {
        try {
          if (activeSerialPort && activeSerialPort.writable) {
            const closeWriter = activeSerialPort.writable.getWriter();
            // Send Relay OFF command: A0 01 00 A1
            await closeWriter.write(new Uint8Array([0xa0, 0x01, 0x00, 0xa1]));
            closeWriter.releaseLock();
          }
        } catch (_e) {}
        isGateCurrentlyOpen = false;
      }, durationSec * 1000);

      return {
        opened: true,
        modeUsed: 'usb_serial',
        durationSec,
        hardwareDetail: 'كابل البوابة المباشر (USB)',
      };
    } catch (_serialErr) {
      // Fall through to Windows Hardware Bridge
    }
  }

  // 2. Try Local Windows Hardware Bridge (127.0.0.1:PORT/gate) for COM Relay or LAN Turnstile
  try {
    const bridgePort = getActiveBridgePort();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const bridgeRes = await fetch(`http://127.0.0.1:${bridgePort}/gate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        ...getLocalBridgeAuthHeaders(),
      },
      body: JSON.stringify({
        ip: cfg.networkGateIp || '192.168.1.205',
        durationSec,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (bridgeRes.ok) {
      const data = await bridgeRes.json().catch(() => ({}));
      if (data && data.ok) {
        isGateCurrentlyOpen = true;
        if (cfg.soundAlertsEnabled !== false) {
          playGateGrantedSound();
        }
        setTimeout(() => {
          isGateCurrentlyOpen = false;
        }, durationSec * 1000);
        return {
          opened: true,
          modeUsed: cfg.connectionMode === 'network_ip_webhook' ? 'network_ip' : 'usb_serial',
          durationSec,
          hardwareDetail: data.method || 'Local Hardware Bridge',
        };
      }
    }
  } catch {}

  // 3. Check if Network IP Turnstile Controller is actually reachable on the LAN via backend TCP check
  if (cfg.networkGateIp) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1600);
      const hwToken =
        typeof window !== 'undefined'
          ? String((window as unknown as { __HESBA_HW_TOKEN__?: string }).__HESBA_HW_TOKEN__ || '')
          : '';
      const netRes = await fetch(resolveApiUrl('/api/hardware/gate-test'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(hwToken ? { 'x-hesba-hw-token': hwToken } : {}),
        },
        body: JSON.stringify({ ip: cfg.networkGateIp, port: 80 }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (netRes.ok) {
        const data = await netRes.json().catch(() => ({}));
        if (data && data.ok) {
          try {
            fetch(`http://${cfg.networkGateIp}/relay/0?turn=on&timer=${durationSec}`, {
              method: 'GET',
              mode: 'no-cors',
            }).catch(() => {});
          } catch {}
          isGateCurrentlyOpen = true;
          if (cfg.soundAlertsEnabled !== false) {
            playGateGrantedSound();
          }
          setTimeout(() => {
            isGateCurrentlyOpen = false;
          }, durationSec * 1000);
          return {
            opened: true,
            modeUsed: 'network_ip',
            durationSec,
            hardwareDetail: `LAN Controller (${cfg.networkGateIp})`,
          };
        }
      }
    } catch {}
  }

  // 4. Honest Hardware Failure: No USB Relay and No Network Gate Controller found!
  isGateCurrentlyOpen = false;
  if (cfg.soundAlertsEnabled !== false) {
    playGateDeniedAlarm();
  }

  return {
    opened: false,
    modeUsed: 'none',
    durationSec: 0,
    hardwareDetail: 'غير متصل',
    error: `❌ فشل فتح البوابة: لا يوجد جهاز بوابة دخول متصل على الشبكة (${cfg.networkGateIp || '192.168.1.205'}) ولا يوجد كابل توصيل مقترن بالكمبيوتر! قم بتوصيل البوابة أولاً ثم اضغط «إقران كابل البوابة» أو تأكد من توصيل البوابة بالراوتر.`,
  };
}

export async function testNetworkGateConnection(
  ip: string
): Promise<{ connected: boolean; message: string }> {
  const cleanIp = (ip || '192.168.1.205').trim();
  // 1. Check via Local Hardware Bridge
  try {
    const bridgePort = getActiveBridgePort();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    const bridgeRes = await fetch(`http://127.0.0.1:${bridgePort}/gate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        ...getLocalBridgeAuthHeaders(),
      },
      body: JSON.stringify({ ip: cleanIp, durationSec: 1 }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (bridgeRes.ok) {
      const data = await bridgeRes.json().catch(() => ({}));
      if (data && data.ok) {
        playGateGrantedSound();
        return {
          connected: true,
          message: `✅ متصل فعلياً ببوابة الدخول (${cleanIp})`,
        };
      }
    }
  } catch {}

  // 2. Check via Backend TCP socket test
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    const hwToken =
      typeof window !== 'undefined'
        ? String((window as unknown as { __HESBA_HW_TOKEN__?: string }).__HESBA_HW_TOKEN__ || '')
        : '';
    const res = await fetch(resolveApiUrl('/api/hardware/gate-test'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(hwToken ? { 'x-hesba-hw-token': hwToken } : {}),
      },
      body: JSON.stringify({ ip: cleanIp, port: 80 }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && data.ok) {
        playGateGrantedSound();
        return {
          connected: true,
          message: `✅ متصل فعلياً ببوابة الدخول على الشبكة (${cleanIp})`,
        };
      }
    }
  } catch {}

  playGateDeniedAlarm();
  return {
    connected: false,
    message: `❌ لا توجد بوابة دخول متصلة على العنوان (${cleanIp}) حالياً! تأكد من توصيل البوابة بالكهرباء والراوتر أو توصيل كابل البوابة المباشر.`,
  };
}

// ============================================================================
// 2. GATE ACCESS SECURITY AUDIT LOG (Tracks Valid, Denied & Manual Overrides)
// ============================================================================

const INITIAL_GATE_LOGS: GateAccessLogEntry[] = [
  {
    id: 'glog-101',
    timestampIso: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    timeFormatted: '09:15 ص',
    dateIso: new Date().toISOString().slice(0, 10),
    eventType: 'allowed_member',
    memberName: 'كابتن أحمد صلاح الدين',
    memberCode: 'GYM-101',
    biometricOrCardId: 'FP-101 / RFID',
    daysRemaining: 22,
    triggeredByRole: 'kiosk_self_service',
    notes: 'فتح تلقائي للبوابة — اشتراك ساري (متبقي 22 يوم)',
    relayOpened: true,
  },
  {
    id: 'glog-102',
    timestampIso: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    timeFormatted: '09:32 ص',
    dateIso: new Date().toISOString().slice(0, 10),
    eventType: 'denied_expired',
    memberName: 'كابتن رامي عادل نصار',
    memberCode: 'GYM-103',
    biometricOrCardId: 'FP-103 / RFID',
    daysRemaining: -4,
    triggeredByRole: 'kiosk_self_service',
    notes: 'رفض فتح البوابة — الاشتراك منتهي منذ 4 أيام',
    relayOpened: false,
  },
  {
    id: 'glog-103',
    timestampIso: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    timeFormatted: '09:48 ص',
    dateIso: new Date().toISOString().slice(0, 10),
    eventType: 'manual_override',
    memberName: 'فتح يدوي من الاستقبال',
    memberCode: 'MANUAL-OPEN',
    triggeredByRole: 'cashier',
    notes: 'دخول فني صيانة أجهزة الكارديو (فتح يدوي بدون كارت)',
    relayOpened: true,
  },
];

export function getGateAccessLogs(): GateAccessLogEntry[] {
  try {
    const raw = localStorage.getItem(GATE_LOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_e) {}
  return INITIAL_GATE_LOGS;
}

export function appendGateAccessLog(
  entry: Omit<GateAccessLogEntry, 'id' | 'timestampIso' | 'timeFormatted' | 'dateIso'>
): GateAccessLogEntry[] {
  const now = new Date();
  const created: GateAccessLogEntry = {
    ...entry,
    id: `glog-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    timestampIso: now.toISOString(),
    timeFormatted: now.toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    dateIso: now.toISOString().slice(0, 10),
  };

  const current = getGateAccessLogs();
  const next = [created, ...current].slice(0, 200);
  try {
    localStorage.setItem(GATE_LOGS_STORAGE_KEY, JSON.stringify(next));
    notifySectorHubChanged(GATE_LOGS_STORAGE_KEY);
  } catch (_e) {}
  return next;
}

// ============================================================================
// 3. ZKTECO / HIKVISION BIOMETRIC ATTENDANCE LOG PARSER & PAYROLL SYNC
// ============================================================================

export interface BiometricParsedRecord {
  employeeId: string;
  biometricDeviceId: string;
  employeeName: string;
  shiftName: string;
  dateIso: string;
  checkInTime24: string; // e.g., "08:25"
  checkOutTime24: string; // e.g., "16:15"
  checkInFormatted: string; // e.g., "08:25 ص"
  checkOutFormatted: string; // e.g., "04:15 م"
  workedHours: number; // e.g., 7.8
  lateMinutes: number; // e.g., 25
  overtimeHours: number; // e.g., 1.25
  verifyMethod: 'بصمة إصبع (FP)' | 'بصمة وجه (FaceID)' | 'كارت ذكي (RFID)';
  suggestedFinancialType: 'none' | 'penalty' | 'bonus';
  suggestedAmountEgp: number;
  suggestedReason: string;
}

function format24ToArabic12(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr || '8', 10);
  const m = mStr || '00';
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${period}`;
}

/**
 * Parses real ZKTeco `attlog.dat` (Tab-separated: EnrollID \t YYYY-MM-DD HH:mm:ss \t ...)
 * OR CSV attendance sheets (`EnrollID,CheckIn,CheckOut`) and maps them to system Employees.
 */
export function parseBiometricAttendanceData(
  rawText: string,
  employees: Employee[]
): BiometricParsedRecord[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // Map employees by their biometricDeviceId or fallback index (101, 102, 103...)
  const empByBioId = new Map<string, Employee>();
  employees.forEach((emp, idx) => {
    const bioId = emp.biometricDeviceId || String(101 + idx);
    empByBioId.set(bioId, emp);
    empByBioId.set(String(idx + 1), emp);
  });

  // Group timestamps per EnrollID per Date
  const punchesByEmp = new Map<
    string,
    { emp: Employee; bioId: string; dateIso: string; times: string[]; verifyCode: string }
  >();

  for (const line of lines) {
    // Skip header lines
    if (
      line.toLowerCase().includes('enroll') ||
      line.includes('كود البصمة') ||
      line.toLowerCase().includes('employee')
    ) {
      continue;
    }

    // Case A: ZKTeco .dat tab/space separated format: "101   2026-10-06 08:22:10   1   15   0   0"
    const zkMatch = line.match(
      /^(\d+)\s+(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})(?::\d{2})?(?:\s+(\d+))?(?:\s+(\d+))?/
    );
    if (zkMatch) {
      const [, enrollId, dateIso, time24, , verifyMode] = zkMatch;
      const matchedEmp = empByBioId.get(enrollId);
      if (matchedEmp) {
        const key = `${matchedEmp.id}_${dateIso}`;
        const existing = punchesByEmp.get(key) || {
          emp: matchedEmp,
          bioId: matchedEmp.biometricDeviceId || enrollId,
          dateIso,
          times: [],
          verifyCode: verifyMode || '1',
        };
        existing.times.push(time24);
        punchesByEmp.set(key, existing);
      }
      continue;
    }

    // Case B: CSV format: "101,2026-10-06,07:18,15:45" or "101,اسم,08:20,16:10"
    const parts = line.split(/[,\t;]/).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (parts.length >= 3) {
      const enrollId = parts[0].replace(/\D/g, '');
      const matchedEmp = empByBioId.get(enrollId);
      if (matchedEmp) {
        const timeTokens = parts.filter((p) => /^\d{1,2}:\d{2}$/.test(p));
        const dateToken =
          parts.find((p) => /^\d{4}-\d{2}-\d{2}$/.test(p)) ||
          new Date().toISOString().slice(0, 10);
        if (timeTokens.length > 0) {
          const key = `${matchedEmp.id}_${dateToken}`;
          const existing = punchesByEmp.get(key) || {
            emp: matchedEmp,
            bioId: matchedEmp.biometricDeviceId || enrollId,
            dateIso: dateToken,
            times: [],
            verifyCode: '1',
          };
          timeTokens.forEach((t) => {
            const [hh, mm] = t.split(':');
            existing.times.push(`${hh.padStart(2, '0')}:${mm}`);
          });
          punchesByEmp.set(key, existing);
        }
      }
    }
  }

  const results: BiometricParsedRecord[] = [];

  punchesByEmp.forEach(({ emp, bioId, dateIso, times, verifyCode }) => {
    const sorted = [...times].sort();
    const checkIn24 = sorted[0] || '08:00';
    const checkOut24 = sorted.length > 1 ? sorted[sorted.length - 1] : '16:00';

    const [inH, inM] = checkIn24.split(':').map(Number);
    const [outH, outM] = checkOut24.split(':').map(Number);

    const inMinutesTotal = inH * 60 + inM;
    let outMinutesTotal = outH * 60 + outM;
    if (outMinutesTotal <= inMinutesTotal) {
      outMinutesTotal += 8 * 60; // Default 8h shift if only 1 punch
    }

    const workedHours = Number(((outMinutesTotal - inMinutesTotal) / 60).toFixed(1));

    // Determine expected shift start (Morning = 07:00 or 08:00, Evening = 15:00)
    const isEvening = emp.shift.includes('مسائي') || emp.shift.includes('3 م');
    const expectedStartMinutes = isEvening ? 15 * 60 : 8 * 60; // 08:00 AM or 03:00 PM
    const gracePeriodMinutes = 10; // 10 mins grace

    const lateMinutes = Math.max(
      0,
      inMinutesTotal > expectedStartMinutes + gracePeriodMinutes
        ? inMinutesTotal - expectedStartMinutes
        : 0
    );

    const overtimeHours = Math.max(0, Number((workedHours - 8).toFixed(1)));

    const hourlyWage = Math.max(25, Math.round(emp.baseSalary / 26 / 8));
    let suggestedFinancialType: 'none' | 'penalty' | 'bonus' = 'none';
    let suggestedAmountEgp = 0;
    let suggestedReason = 'التزام كامل بمواعيد البصمة';

    if (lateMinutes >= 15) {
      suggestedFinancialType = 'penalty';
      suggestedAmountEgp = Math.round((lateMinutes / 60) * hourlyWage * 1.5);
      suggestedReason = `خصم تأخير بصمة (${lateMinutes} دقيقة) — حضور ${format24ToArabic12(
        checkIn24
      )}`;
    } else if (overtimeHours >= 1) {
      suggestedFinancialType = 'bonus';
      suggestedAmountEgp = Math.round(overtimeHours * hourlyWage * 1.25);
      suggestedReason = `حافز ساعات عمل إضافية بالبصمة (+${overtimeHours} ساعة أوفر تايم)`;
    }

    results.push({
      employeeId: emp.id,
      biometricDeviceId: bioId,
      employeeName: emp.name,
      shiftName: emp.shift,
      dateIso,
      checkInTime24: checkIn24,
      checkOutTime24: checkOut24,
      checkInFormatted: format24ToArabic12(checkIn24),
      checkOutFormatted: format24ToArabic12(checkOut24),
      workedHours,
      lateMinutes,
      overtimeHours,
      verifyMethod:
        verifyCode === '15'
          ? 'بصمة وجه (FaceID)'
          : verifyCode === '4'
          ? 'كارت ذكي (RFID)'
          : 'بصمة إصبع (FP)',
      suggestedFinancialType,
      suggestedAmountEgp,
      suggestedReason,
    });
  });

  return results;
}

/**
 * Generates sample ZKTeco `attlog.dat` lines matching the store's actual employees
 * so the owner can test or download the exact template expected from ZKTeco devices.
 */
export function generateSampleZktecoDatContent(employees: Employee[]): string {
  const today = new Date().toISOString().slice(0, 10);
  const sampleScenario = [
    { inTime: '07:55:12', outTime: '17:30:00', verify: '1' }, // Overtime +1.5h
    { inTime: '08:42:19', outTime: '16:05:10', verify: '15' }, // Late 42 mins
    { inTime: '08:02:05', outTime: '16:04:40', verify: '1' }, // On time
    { inTime: '15:35:00', outTime: '23:10:00', verify: '4' }, // Evening shift late 35 mins
  ];

  const rows: string[] = [];
  employees.forEach((emp, idx) => {
    const bioId = emp.biometricDeviceId || String(101 + idx);
    const sc = sampleScenario[idx % sampleScenario.length];
    rows.push(`${bioId}\t${today} ${sc.inTime}\t1\t${sc.verify}\t0\t0`);
    rows.push(`${bioId}\t${today} ${sc.outTime}\t1\t${sc.verify}\t0\t0`);
  });

  return rows.join('\n');
}

export async function testBiometricDeviceConnection(
  ip: string,
  port: string = '4370'
): Promise<{
  connected: boolean;
  isPhysicalSocket: boolean;
  resolvedIp: string;
  message: string;
}> {
  const cleanIp = (ip || '192.168.1.201').trim();
  const cleanPort = Number(port) || 4370;

  // 1. Check Local Windows Hardware Bridge (127.0.0.1:PORT/biometric)
  try {
    const bridgePort = getActiveBridgePort();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    const res = await fetch(`http://127.0.0.1:${bridgePort}/biometric`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
        ...getLocalBridgeAuthHeaders(),
      },
      body: JSON.stringify({ ip: cleanIp, port: cleanPort }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && data.ok) {
        playBiometricSuccessBeep();
        return {
          connected: true,
          isPhysicalSocket: true,
          resolvedIp: data.ip || cleanIp,
          message: `✅ متصل فعلياً بجهاز البصمة عبر الشبكة (${data.ip || cleanIp}:${cleanPort} - ZKTeco/Hikvision TCP)`,
        };
      }
    }
  } catch {}

  // 2. Check Vite / Express local proxy (/api/hardware/biometric-test)
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1800);
    const hwToken =
      typeof window !== 'undefined'
        ? String((window as unknown as { __HESBA_HW_TOKEN__?: string }).__HESBA_HW_TOKEN__ || '')
        : '';
    const res = await fetch(resolveApiUrl('/api/hardware/biometric-test'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(hwToken ? { 'x-hesba-hw-token': hwToken } : {}),
      },
      body: JSON.stringify({ ip: cleanIp, port: cleanPort }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data && data.ok) {
        playBiometricSuccessBeep();
        return {
          connected: true,
          isPhysicalSocket: true,
          resolvedIp: data.ip || cleanIp,
          message: `✅ متصل فعلياً بجهاز البصمة عبر الشبكة (${data.ip || cleanIp}:${cleanPort})`,
        };
      }
    }
  } catch {}

  playGateDeniedAlarm();
  return {
    connected: false,
    isPhysicalSocket: false,
    resolvedIp: cleanIp,
    message: `❌ فشل الاتصال بجهاز البصمة على العنوان (${cleanIp}:${cleanPort}) — لا يوجد جهاز بصمة متصل على الشبكة أو الكابل حالياً! تأكد من توصيل جهاز البصمة وتشغيله على نفس الراوتر، أو استورد ملف الفلاشة (.dat) يدوياً.`,
  };
}

export async function connectUsbBiometricReader(): Promise<{
  connected: boolean;
  deviceName?: string;
  message: string;
}> {
  try {
    const nav = navigator as any;
    if (!nav.usb) {
      playGateDeniedAlarm();
      return {
        connected: false,
        message: '❌ متصفحك الحالي لا يدعم توصيل جهاز البصمة المباشر — استخدم متصفح Chrome أو Edge على الكمبيوتر.',
      };
    }
    const device = await nav.usb.requestDevice({ filters: [] });
    if (!device) {
      playGateDeniedAlarm();
      return {
        connected: false,
        message: '❌ لم يتم اختيار أي جهاز بصمة USB.',
      };
    }
    await device.open();
    const name = device.productName || 'USB Biometric Scanner';
    playBiometricSuccessBeep();
    return {
      connected: true,
      deviceName: name,
      message: `✅ تم توصيل قارئ البصمة عبر كابل USB (${name}) بنجاح!`,
    };
  } catch (err: any) {
    playGateDeniedAlarm();
    return {
      connected: false,
      message:
        err?.name === 'NotFoundError'
          ? '❌ لم يتم العثور على جهاز بصمة USB متصل بالكمبيوتر! تأكد من توصيل كابل جهاز البصمة أولاً.'
          : `❌ تعذر الاتصال بجهاز البصمة عبر USB: ${err?.message || 'غير متصل'}`,
    };
  }
}
