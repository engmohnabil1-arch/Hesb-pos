import { useEffect, useState } from 'react';
import type { DeviceLayoutProfile, TouchDensityMode } from '../sectors/types';

export type DensityPreference = 'auto' | TouchDensityMode;

const DENSITY_STORAGE_KEY = 'hisba_pos_density_mode_v1';

function detectViewportProfile(densityPref: DensityPreference): {
  profile: DeviceLayoutProfile;
  effectiveDensity: TouchDensityMode;
} {
  if (typeof window === 'undefined') {
    return { profile: 'desktop', effectiveDensity: 'compact' };
  }
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 800;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (w < 960) {
    return {
      profile: 'tablet-portrait',
      effectiveDensity: densityPref === 'compact' ? 'compact' : 'touch',
    };
  }

  const isTouchPosResolution = w <= 1366 && h <= 860 && (isCoarsePointer || w <= 1100);

  if (densityPref === 'touch') {
    return {
      profile: w < 1280 ? 'tablet-landscape' : 'touch-pos',
      effectiveDensity: 'touch',
    };
  }

  if (densityPref === 'compact') {
    return {
      profile: 'desktop',
      effectiveDensity: 'compact',
    };
  }

  if (isCoarsePointer) {
    return {
      profile: w < 1280 ? 'tablet-landscape' : 'touch-pos',
      effectiveDensity: 'touch',
    };
  }

  if (isTouchPosResolution) {
    return {
      profile: 'touch-pos',
      effectiveDensity: 'touch',
    };
  }

  return {
    profile: w < 1280 ? 'tablet-landscape' : 'desktop',
    effectiveDensity: w < 1280 ? 'touch' : 'compact',
  };
}

export function useDeviceLayoutProfile() {
  const [densityPreference, setDensityPreferenceState] = useState<DensityPreference>(() => {
    try {
      const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
      if (saved === 'touch' || saved === 'compact' || saved === 'auto') {
        return saved;
      }
    } catch {
      // ignore storage failure
    }
    return 'auto';
  });

  const [snapshot, setSnapshot] = useState(() => detectViewportProfile(densityPreference));

  useEffect(() => {
    const update = () => setSnapshot(detectViewportProfile(densityPreference));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [densityPreference]);

  const setDensityPreference = (next: DensityPreference) => {
    setDensityPreferenceState(next);
    try {
      localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // ignore storage failure
    }
  };

  return {
    profile: snapshot.profile,
    effectiveDensity: snapshot.effectiveDensity,
    isTouchLayout: snapshot.effectiveDensity === 'touch',
    isPortraitCompact: snapshot.profile === 'tablet-portrait',
    densityPreference,
    setDensityPreference,
  };
}
