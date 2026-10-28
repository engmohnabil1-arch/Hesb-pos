import type { ElectronPrinterInfo, ElectronPrintOptions, ElectronPrintResult } from '../types/electron';

/**
 * Native Hardware Bridge Service
 * Seamlessly interfaces between web browser / PWA and Electron Desktop (.EXE) runtime.
 * Handles silent thermal receipt printing, cash drawer RJ11 pulses, hardware ID licensing,
 * and kiosk window controls.
 */
class NativeHardwareService {
  /**
   * Check if running inside Electron Native Desktop Container
   */
  public isDesktop(): boolean {
    return Boolean(typeof window !== 'undefined' && window.electronAPI?.isElectron);
  }

  /**
   * Get machine hardware fingerprint (CPU + Motherboard ID)
   * Used for machine-locked perpetual licensing so clients cannot piratically copy the software.
   */
  public async getMachineHardwareId(): Promise<string> {
    if (this.isDesktop() && window.electronAPI?.getHardwareId) {
      try {
        const hwId = await window.electronAPI.getHardwareId();
        if (hwId && hwId.length > 5) return hwId;
      } catch (err) {
        console.warn('Failed to retrieve native hardware ID, falling back to local storage UUID', err);
      }
    }

    // Fallback for Web/PWA
    let storedId = localStorage.getItem('hesba_local_machine_guid');
    if (!storedId) {
      storedId = 'HW-' + Math.random().toString(36).substring(2, 10).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
      localStorage.setItem('hesba_local_machine_guid', storedId);
    }
    return storedId;
  }

  /**
   * Get list of physical thermal printers installed on Windows/Linux
   */
  public async getInstalledPrinters(): Promise<ElectronPrinterInfo[]> {
    if (this.isDesktop() && window.electronAPI?.getPrinters) {
      try {
        return await window.electronAPI.getPrinters();
      } catch (err) {
        console.warn('Failed to query native printers', err);
      }
    }
    return [
      {
        name: 'Default System Printer',
        displayName: 'طابعة النظام الافتراضية (POS Thermal)',
        description: 'Windows Default Printer',
        status: 0,
        isDefault: true,
      },
    ];
  }

  /**
   * Execute Silent Thermal Printing (0.2s instant print without browser dialog)
   */
  public async printReceipt(options?: ElectronPrintOptions): Promise<ElectronPrintResult> {
    if (this.isDesktop() && window.electronAPI?.printSilent) {
      try {
        const result = await window.electronAPI.printSilent({
          silent: true,
          printBackground: true,
          printerName: options?.printerName,
          copies: options?.copies || 1,
        });
        return result;
      } catch (err: any) {
        console.error('Native silent print failed, falling back to standard print', err);
        window.print();
        return { success: true, failureReason: err?.message };
      }
    }

    // Standard Browser / PWA fallback
    try {
      window.print();
      return { success: true };
    } catch (err: any) {
      return { success: false, failureReason: err?.message || 'Print cancelled' };
    }
  }

  /**
   * Trigger Cash Drawer Kick Pulse (RJ11 / USB)
   * In Electron: sends ESC/POS pulse \x1B\x70\x00\x19\xFA
   * In Web: plays cash drawer kick audio chime
   */
  public async kickCashDrawer(printerName?: string): Promise<{ success: boolean; isNative: boolean }> {
    let nativeSuccess = false;
    if (this.isDesktop() && window.electronAPI?.kickCashDrawer) {
      try {
        const res = await window.electronAPI.kickCashDrawer(printerName);
        nativeSuccess = res.success;
      } catch (err) {
        console.warn('Native cash drawer kick failed', err);
      }
    }

    // Always play tactile drawer chime
    this.playDrawerKickChime();

    return {
      success: true,
      isNative: nativeSuccess,
    };
  }

  /**
   * Audio feedback chime when cash drawer opens
   */
  public playDrawerKickChime(): void {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.exponentialRampToValueAtTime(783.99, audioCtx.currentTime + 0.12); // G5
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    } catch {}
  }

  /**
   * Toggle Kiosk Mode (Lock Fullscreen for Cashier Protection)
   */
  public async toggleKiosk(enable?: boolean): Promise<boolean> {
    if (this.isDesktop() && window.electronAPI?.toggleKiosk) {
      return await window.electronAPI.toggleKiosk(enable);
    }
    // Web Fullscreen API fallback
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      return true;
    } else {
      document.exitFullscreen?.().catch(() => {});
      return false;
    }
  }

  /**
   * Exit Application (Protected by Manager PIN in UI)
   */
  public async exitApplication(): Promise<void> {
    if (this.isDesktop() && window.electronAPI?.exitApp) {
      await window.electronAPI.exitApp();
    } else {
      window.close();
    }
  }
}

export const nativeHardwareService = new NativeHardwareService();
