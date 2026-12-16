// SECURITY (audit ANDROID-PHASE2): one small, explicit shell boundary for web, Electron, and
// Capacitor/Android. It does not replace the existing Electron print paths; it only centralises
// environment detection and safe, optional native capabilities that are already declared here.
import { Capacitor } from '@capacitor/core';

export type HesbaShell = 'electron' | 'android' | 'web';

export interface PlatformCapabilities {
  shell: HesbaShell;
  isElectron: boolean;
  isAndroidApp: boolean;
  isNativeApp: boolean;
  platform: string;
  supportsNativePrint: boolean;
  supportsBluetoothPrint: boolean;
  supportsCameraBarcode: boolean;
  supportsLocalApiServer: boolean;
}

function hasElectronApi(): boolean {
  return typeof window !== 'undefined' && Boolean(window.electronAPI?.isElectron);
}

function hasCapacitorAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function getHesbaShell(): HesbaShell {
  if (hasElectronApi()) return 'electron';
  if (hasCapacitorAndroid()) return 'android';
  return 'web';
}

export function isElectronShell(): boolean {
  return getHesbaShell() === 'electron';
}

export function isAndroidApp(): boolean {
  return getHesbaShell() === 'android';
}

export function isNativeApp(): boolean {
  return getHesbaShell() !== 'web';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const shell = getHesbaShell();
  return {
    shell,
    isElectron: shell === 'electron',
    isAndroidApp: shell === 'android',
    isNativeApp: shell !== 'web',
    platform: shell === 'web' ? 'browser' : Capacitor.getPlatform(),
    supportsNativePrint: shell === 'electron' || shell === 'android',
    supportsBluetoothPrint: shell === 'android',
    supportsCameraBarcode: shell === 'android',
    supportsLocalApiServer: shell === 'electron',
  };
}

export async function vibrate(pattern: number | number[] = 30): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      return Boolean(navigator.vibrate(pattern));
    }
  } catch {
    // Vibration is a non-critical UX affordance.
  }
  return false;
}

export interface AppInfoLike {
  name: string;
  id: string;
  platform: string;
  nativePlatform: boolean;
}

/** Returns only public app metadata. It never exposes signing keys or vault material. */
export async function getAppInfo(): Promise<AppInfoLike> {
  const shell = getHesbaShell();
  return {
    name: 'حِسبة POS',
    id: shell === 'android' ? 'com.hesba.pos' : 'web',
    platform: shell === 'web' ? 'browser' : Capacitor.getPlatform(),
    nativePlatform: shell !== 'web',
  };
}
