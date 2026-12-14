import { beforeEach, describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../../config/appConfig';
import { bookSession, getMemberWallet } from '../engine';
import { loadPersistedState, resetPersistedState, savePersistedState } from '../storage';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('Scenario 14: Persistence across page refresh & reset', () => {
  beforeEach(() => {
    const mockStorage = createMemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: mockStorage },
      configurable: true,
    });
  });

  it('persists bookings, balances, and resets cleanly', () => {
    const now = 1_797_000_000_000;
    const initial = loadPersistedState(now);
    const booked = bookSession(
      initial,
      { learnerId: 'mem-preeti', offerId: 'offer-3', slotId: 'slot-3-1' },
      now
    );
    expect(booked.ok).toBe(true);
    savePersistedState(booked.state);

    // Simulate page refresh by loading from storage again
    const reloaded = loadPersistedState(now + 1000);
    expect(getMemberWallet(reloaded, 'mem-preeti').balance).toBe(7);
    expect(reloaded.bookings.some((b) => b.id === booked.bookingId)).toBe(true);

    // Simulate corrupted JSON -> safe recovery
    window.localStorage.setItem(APP_CONFIG.storageKey, '{bad-json');
    const recovered = loadPersistedState(now + 2000);
    expect(getMemberWallet(recovered, 'mem-preeti').balance).toBe(10);

    // Explicit Reset Demo restores initial state
    savePersistedState(booked.state);
    const reset = resetPersistedState(now + 3000);
    expect(getMemberWallet(reset, 'mem-preeti').balance).toBe(10);
  });
});
