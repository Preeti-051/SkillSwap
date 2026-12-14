import { APP_CONFIG } from '../config/appConfig';
import { createDemoSeedState } from './seedData';
import type { SkillSwapState } from './types';

function isValidStateShape(candidate: unknown): candidate is SkillSwapState {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<SkillSwapState>;
  return (
    obj.version === APP_CONFIG.schemaVersion &&
    typeof obj.activeMemberId === 'string' &&
    Array.isArray(obj.members) &&
    obj.members.length > 0 &&
    Array.isArray(obj.offers) &&
    Array.isArray(obj.bookings) &&
    Array.isArray(obj.ledger)
  );
}

export function loadPersistedState(now = Date.now()): SkillSwapState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDemoSeedState(now);
  }
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.storageKey);
    if (!raw) {
      const seeded = createDemoSeedState(now);
      savePersistedState(seeded);
      return seeded;
    }
    const parsed: unknown = JSON.parse(raw);
    if (isValidStateShape(parsed)) {
      return parsed;
    }
  } catch {
    // Corrupted localStorage falls back cleanly to time-anchored demo fixtures
  }
  const fallback = createDemoSeedState(now);
  savePersistedState(fallback);
  return fallback;
}

export function savePersistedState(state: SkillSwapState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly in restricted contexts
  }
}

export function resetPersistedState(now = Date.now()): SkillSwapState {
  const fresh = createDemoSeedState(now);
  savePersistedState(fresh);
  return fresh;
}
