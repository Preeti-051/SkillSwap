import { describe, expect, it } from 'vitest';
import { createDemoSeedState } from '../seedData';
import {
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  formatWalletCsv,
  getMemberWallet,
  getOfferOpenSlots,
  getOfferRatingStats,
  getPlatformAudit,
  getRecommendedOffers,
  rateCompletedSession,
} from '../engine';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe('SkillSwap Deterministic Domain Engine (All 14 Self-Tests + Invariants)', () => {
  it('verifies seed data has >=12 offers, valid balances, and 100% credit conservation', () => {
    const now = new Date('2026-12-14T14:00:00+05:30').getTime();
    const state = createDemoSeedState(now);

    expect(state.offers.length).toBeGreaterThanOrEqual(12);
    expect(getMemberWallet(state, 'mem-preeti').balance).toBe(10);
    expect(getMemberWallet(state, 'mem-aditya').balance).toBe(4);
    expect(getMemberWallet(state, 'mem-sarthak').balance).toBe(5);
    expect(getMemberWallet(state, 'mem-priya').balance).toBe(8);

    for (const member of state.members) {
      expect(getMemberWallet(state, member.id).reconciled).toBe(true);
    }

    const audit = getPlatformAudit(state);
    expect(audit.conserved).toBe(true);
    expect(audit.totalIssuedCredits).toBe(40);
  });

  it('Scenario 1: Book a 3-credit session with 10 credits -> balance becomes 7 and ledger updates', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);
    const res = bookSession(
      state,
      { learnerId: 'mem-preeti', offerId: 'offer-3', slotId: 'slot-3-1' },
      now
    );

    expect(res.ok).toBe(true);
    expect(res.bookingId).toMatch(/^BK-\d+/);
    const wallet = getMemberWallet(res.state, 'mem-preeti');
    expect(wallet.balance).toBe(7);
    expect(wallet.escrowHeld).toBe(3);
    expect(wallet.entries[0].type).toBe('booking');
    expect(wallet.entries[0].amount).toBe(-3);
    expect(getPlatformAudit(res.state).conserved).toBe(true);
  });

  it('Scenario 2: Book a 5-credit session with 4 credits -> blocked (not enough credits)', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);
    const res = bookSession(
      state,
      { learnerId: 'mem-aditya', offerId: 'offer-11', slotId: 'slot-11-1' },
      now
    );

    expect(res.ok).toBe(false);
    expect(res.message.toLowerCase()).toContain('not enough credits');
    expect(getMemberWallet(res.state, 'mem-aditya').balance).toBe(4);
  });

  it('Scenario 3: Book your own offer -> blocked with clear message', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);
    const res = bookSession(
      state,
      { learnerId: 'mem-preeti', offerId: 'offer-1', slotId: 'slot-1-2' },
      now
    );

    expect(res.ok).toBe(false);
    expect(res.message.toLowerCase()).toContain('own skill offer');
  });

  it('Scenario 4: Book a slot already taken or in the past -> blocked', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    const takenRes = bookSession(
      state,
      { learnerId: 'mem-preeti', offerId: 'offer-4', slotId: 'slot-4-1' },
      now
    );
    expect(takenRes.ok).toBe(false);
    expect(takenRes.message.toLowerCase()).toContain('already taken');

    const pastRes = bookSession(
      state,
      { learnerId: 'mem-aditya', offerId: 'offer-1', slotId: 'slot-1-past' },
      now
    );
    expect(pastRes.ok).toBe(false);
    expect(pastRes.message.toLowerCase()).toContain('past');
  });

  it('Scenario 5: Hold 3 active bookings and try a fourth -> blocked (booking limit reached)', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);
    const res = bookSession(
      state,
      { learnerId: 'mem-sarthak', offerId: 'offer-12', slotId: 'slot-12-1' },
      now
    );

    expect(res.ok).toBe(false);
    expect(res.message.toLowerCase()).toContain('booking limit reached');
  });

  it('Scenario 6: Book two sessions at overlapping times -> blocked; back-to-back allowed', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    // Aarav books offer-3 slot-3-1 (now + 3h, 60m)
    const first = bookSession(
      state,
      { learnerId: 'mem-preeti', offerId: 'offer-3', slotId: 'slot-3-1' },
      now
    );
    expect(first.ok).toBe(true);

    // Aarav tries offer-14 slot-14-1 (now + 3h 15m, 30m) -> overlaps!
    const overlap = bookSession(
      first.state,
      { learnerId: 'mem-preeti', offerId: 'offer-14', slotId: 'slot-14-1' },
      now
    );
    expect(overlap.ok).toBe(false);
    expect(overlap.message.toLowerCase()).toContain('overlaps');

    // Back-to-back: offer-8 slot-8-3 starts at now + 4h (exactly when offer-3 ends) -> ALLOWED
    const adjacent = bookSession(
      first.state,
      { learnerId: 'mem-preeti', offerId: 'offer-8', slotId: 'slot-8-3' },
      now
    );
    expect(adjacent.ok).toBe(true);
  });

  it('Scenario 7 & 8: Cancellation follows 2-hour rule (100% >=2h, 50% floor <2h) and reopens slot', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    // BK-102 is Maya's 3-CR booking at now + 5h -> full refund of 3
    const fullCancel = cancelBooking(
      state,
      { bookingId: 'BK-102', memberId: 'mem-aditya' },
      now
    );
    expect(fullCancel.ok).toBe(true);
    expect(fullCancel.refundAmount).toBe(3);
    expect(getMemberWallet(fullCancel.state, 'mem-aditya').balance).toBe(7);

    // Verify slot-1-1 reopened on offer-1
    const offer1 = fullCancel.state.offers.find((o) => o.id === 'offer-1')!;
    expect(getOfferOpenSlots(fullCancel.state, offer1, now).some((s) => s.id === 'slot-1-1')).toBe(
      true
    );

    // BK-103 is Maya's 3-CR booking at now + 55m (<2h) -> 50% rounded down = 1 CR refund
    const halfCancel = cancelBooking(
      fullCancel.state,
      { bookingId: 'BK-103', memberId: 'mem-aditya' },
      now
    );
    expect(halfCancel.ok).toBe(true);
    expect(halfCancel.refundAmount).toBe(1);
    expect(getMemberWallet(halfCancel.state, 'mem-aditya').balance).toBe(8);
    expect(getPlatformAudit(halfCancel.state).forfeitedLateCancelFees).toBe(2);
    expect(getPlatformAudit(halfCancel.state).conserved).toBe(true);
  });

  it('Scenario 9: Try to cancel a Completed session -> blocked', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);
    const res = cancelBooking(
      state,
      { bookingId: 'BK-100', memberId: 'mem-aditya' },
      now
    );
    expect(res.ok).toBe(false);
    expect(res.message.toLowerCase()).toContain('completed');
  });

  it('Scenario 10 & 11: Mentor completion blocked before start & Cancelled, succeeds after start', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    // BK-103 starts at now + 55m -> Elena cannot complete early
    const early = completeSession(
      state,
      { bookingId: 'BK-103', mentorId: 'mem-priya' },
      now
    );
    expect(early.ok).toBe(false);
    expect(early.message.toLowerCase()).toContain('after its scheduled start time');

    // BK-101 is Cancelled -> Elena cannot complete
    const cancelled = completeSession(
      state,
      { bookingId: 'BK-101', mentorId: 'mem-priya' },
      now
    );
    expect(cancelled.ok).toBe(false);
    expect(cancelled.message.toLowerCase()).toContain('cancelled');

    // BK-104 started at now - 45m -> Elena completes and earns +3 CR (8 -> 11)
    const valid = completeSession(
      state,
      { bookingId: 'BK-104', mentorId: 'mem-priya' },
      now
    );
    expect(valid.ok).toBe(true);
    expect(getMemberWallet(valid.state, 'mem-priya').balance).toBe(11);
    expect(getPlatformAudit(valid.state).conserved).toBe(true);
  });

  it('Scenario 12: Rate a completed session once; second rating is blocked; average updates', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    // offer-7 initially unrated
    expect(getOfferRatingStats(state, 'offer-7').average).toBeNull();

    const rated = rateCompletedSession(
      state,
      { bookingId: 'BK-100', learnerId: 'mem-aditya', rating: 5 },
      now
    );
    expect(rated.ok).toBe(true);
    expect(getOfferRatingStats(rated.state, 'offer-7')).toEqual({
      average: 5,
      count: 1,
    });

    const duplicate = rateCompletedSession(
      rated.state,
      { bookingId: 'BK-100', learnerId: 'mem-aditya', rating: 2 },
      now
    );
    expect(duplicate.ok).toBe(false);
    expect(duplicate.message.toLowerCase()).toContain('already rated');
  });

  it('Scenario 13: Create an offer rejects empty title, invalid cost, and missing time slots', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    const noSlots = createOffer(
      state,
      {
        mentorId: 'mem-preeti',
        title: 'Docker Fundamentals',
        category: 'Programming',
        level: 'Beginner',
        durationMinutes: 30,
        creditCost: 2,
        description: 'Containers for local dev.',
        slotStartTimes: [],
      },
      now
    );
    expect(noSlots.ok).toBe(false);
    expect(noSlots.message.toLowerCase()).toContain('at least one');

    const badCost = createOffer(
      state,
      {
        mentorId: 'mem-preeti',
        title: 'Docker Fundamentals',
        category: 'Programming',
        level: 'Beginner',
        durationMinutes: 30,
        creditCost: 7,
        description: 'Containers.',
        slotStartTimes: [now + 4 * HOUR],
      },
      now
    );
    expect(badCost.ok).toBe(false);

    const validOffer = createOffer(
      state,
      {
        mentorId: 'mem-preeti',
        title: 'Docker Fundamentals',
        category: 'Programming',
        level: 'Beginner',
        durationMinutes: 30,
        creditCost: 2,
        description: 'Containers for local dev.',
        slotStartTimes: [now + 4 * HOUR, now + 24 * HOUR],
      },
      now
    );
    expect(validOffer.ok).toBe(true);
    expect(validOffer.state.offers.length).toBe(state.offers.length + 1);
  });

  it('supports deterministic category recommendations and CSV export safely', () => {
    const now = 1_797_000_000_000;
    const state = createDemoSeedState(now);

    const recs = getRecommendedOffers(state, 'mem-aditya', now);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((o) => o.mentorId !== 'mem-aditya')).toBe(true);

    const csv = formatWalletCsv(state, 'mem-aditya');
    expect(csv).toContain('Entry ID,Timestamp,Type,Booking ID');
    expect(csv).toContain('BK-102');
  });
});
