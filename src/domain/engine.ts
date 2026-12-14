import { APP_CONFIG } from '../config/appConfig';
import type {
  ActionResult,
  Booking,
  CreateOfferInput,
  LedgerEntry,
  MemberWalletSummary,
  PlatformAuditSummary,
  SkillOffer,
  SkillSwapState,
  TimeSlot,
} from './types';

const MINUTE_MS = 60 * 1000;

export function getMemberById(state: SkillSwapState, memberId: string) {
  return state.members.find((m) => m.id === memberId);
}

export function getMemberName(state: SkillSwapState, memberId: string): string {
  return getMemberById(state, memberId)?.name ?? 'Unknown Member';
}

/**
 * Derive a member's wallet balance strictly from startingCredits + sum(ledger entries).
 * Balance can never drift from ledger history.
 */
export function getMemberWallet(
  state: SkillSwapState,
  memberId: string
): MemberWalletSummary {
  const member = getMemberById(state, memberId);
  const startingCredits = member?.startingCredits ?? APP_CONFIG.startingCredits;

  const memberEntriesChronological = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));

  let running = startingCredits;
  const entriesWithBalance = memberEntriesChronological.map((entry) => {
    running += entry.amount;
    return {
      ...entry,
      runningBalance: running,
    };
  });

  const ledgerSum = memberEntriesChronological.reduce((acc, e) => acc + e.amount, 0);
  const balance = startingCredits + ledgerSum;

  const totalBookedSpent = memberEntriesChronological
    .filter((e) => e.type === 'booking')
    .reduce((acc, e) => acc + Math.abs(e.amount), 0);

  const totalRefunded = memberEntriesChronological
    .filter((e) => e.type === 'refund')
    .reduce((acc, e) => acc + e.amount, 0);

  const totalEarned = memberEntriesChronological
    .filter((e) => e.type === 'earning')
    .reduce((acc, e) => acc + e.amount, 0);

  const escrowHeld = state.bookings
    .filter((b) => b.learnerId === memberId && b.status === 'Booked')
    .reduce((acc, b) => acc + b.creditCost, 0);

  return {
    startingCredits,
    balance,
    escrowHeld,
    totalBookedSpent,
    totalRefunded,
    totalEarned,
    ledgerSum,
    reconciled: running === balance,
    entries: entriesWithBalance.reverse(), // newest first for display
  };
}

/**
 * Platform-wide credit conservation proof:
 * Total Starting Credits === Sum(Member Balances) + Held Escrow + Forfeited Late-Cancel Fees.
 */
export function getPlatformAudit(state: SkillSwapState): PlatformAuditSummary {
  const totalIssuedCredits = state.members.reduce(
    (sum, m) => sum + m.startingCredits,
    0
  );
  const totalMemberBalances = state.members.reduce(
    (sum, m) => sum + getMemberWallet(state, m.id).balance,
    0
  );
  const totalActiveEscrow = state.bookings
    .filter((b) => b.status === 'Booked')
    .reduce((sum, b) => sum + b.creditCost, 0);

  const forfeitedLateCancelFees = state.bookings
    .filter((b) => b.status === 'Cancelled')
    .reduce((sum, b) => sum + (b.creditCost - (b.refundAmount ?? 0)), 0);

  return {
    totalIssuedCredits,
    totalMemberBalances,
    totalActiveEscrow,
    forfeitedLateCancelFees,
    conserved:
      totalIssuedCredits ===
      totalMemberBalances + totalActiveEscrow + forfeitedLateCancelFees,
  };
}

export function getActiveLearnerBookings(
  state: SkillSwapState,
  learnerId: string
): Booking[] {
  return state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  );
}

export function isSlotBooked(state: SkillSwapState, slotId: string): boolean {
  return state.bookings.some(
    (b) => b.slotId === slotId && b.status === 'Booked'
  );
}

export function getOfferOpenSlots(
  state: SkillSwapState,
  offer: SkillOffer,
  now = Date.now()
): TimeSlot[] {
  return offer.slots
    .filter((slot) => slot.startTime > now && !isSlotBooked(state, slot.id))
    .slice()
    .sort((a, b) => a.startTime - b.startTime);
}

export function getOfferRatingStats(
  state: SkillSwapState,
  offerId: string
): { average: number | null; count: number } {
  const rated = state.bookings.filter(
    (b) =>
      b.offerId === offerId &&
      b.status === 'Completed' &&
      typeof b.rating === 'number'
  );
  if (rated.length === 0) {
    return { average: null, count: 0 };
  }
  const sum = rated.reduce((acc, b) => acc + (b.rating ?? 0), 0);
  return {
    average: Math.round((sum / rated.length) * 10) / 10,
    count: rated.length,
  };
}

export function findOverlappingActiveSession(
  state: SkillSwapState,
  memberId: string,
  candidateStart: number,
  candidateEnd: number
): Booking | undefined {
  return state.bookings.find((b) => {
    if (b.status !== 'Booked') return false;
    if (b.learnerId !== memberId && b.mentorId !== memberId) return false;
    // Strict half-open interval overlap [start, end) allows back-to-back sessions
    return b.startTime < candidateEnd && candidateStart < b.endTime;
  });
}

export function calculateCancellationRefund(
  booking: Booking,
  now = Date.now()
): {
  allowed: boolean;
  reason?: string;
  isFullRefund: boolean;
  refundAmount: number;
  msUntilStart: number;
} {
  if (booking.status === 'Completed') {
    return {
      allowed: false,
      reason: 'Blocked: Completed sessions cannot be cancelled.',
      isFullRefund: false,
      refundAmount: 0,
      msUntilStart: booking.startTime - now,
    };
  }
  if (booking.status === 'Cancelled') {
    return {
      allowed: false,
      reason: 'Blocked: This session is already cancelled.',
      isFullRefund: false,
      refundAmount: 0,
      msUntilStart: booking.startTime - now,
    };
  }

  const msUntilStart = booking.startTime - now;
  if (msUntilStart <= 0) {
    return {
      allowed: false,
      reason:
        'Blocked: Cannot cancel after the session start time has passed. Only the mentor can mark it completed.',
      isFullRefund: false,
      refundAmount: 0,
      msUntilStart,
    };
  }

  const isFullRefund = msUntilStart >= APP_CONFIG.cancellationFullRefundWindowMs;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);

  return {
    allowed: true,
    isFullRefund,
    refundAmount,
    msUntilStart,
  };
}

/**
 * Pure atomic booking validator & executor covering all 5 mandatory booking blocks.
 */
export function bookSession(
  state: SkillSwapState,
  params: { learnerId: string; offerId: string; slotId: string },
  now = Date.now()
): ActionResult {
  const { learnerId, offerId, slotId } = params;
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return {
      ok: false,
      state,
      message: 'Blocked: Selected skill offer could not be found.',
    };
  }

  // 1. Self-booking block
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      state,
      message: 'Blocked: You cannot book your own skill offer.',
    };
  }

  // 2. Slot validity: exists, future, and not already taken
  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return {
      ok: false,
      state,
      message: 'Blocked: Selected time slot no longer exists.',
    };
  }
  if (slot.startTime <= now) {
    return {
      ok: false,
      state,
      message: 'Blocked: This time slot is in the past and cannot be booked.',
    };
  }
  if (isSlotBooked(state, slot.id)) {
    return {
      ok: false,
      state,
      message: 'Blocked: This slot is already taken by another learner.',
    };
  }

  // 3. Max 3 active bookings per learner
  const activeCount = getActiveLearnerBookings(state, learnerId).length;
  if (activeCount >= APP_CONFIG.maxActiveBookings) {
    return {
      ok: false,
      state,
      message: `Blocked: Booking limit reached (${activeCount}/${APP_CONFIG.maxActiveBookings} active bookings). Cancel or complete one first.`,
    };
  }

  // 4. Overlapping time block
  const slotEnd = slot.startTime + slot.durationMinutes * MINUTE_MS;
  const overlapping = findOverlappingActiveSession(
    state,
    learnerId,
    slot.startTime,
    slotEnd
  );
  if (overlapping) {
    const roleLabel =
      overlapping.mentorId === learnerId ? 'teaching' : 'booked to learn';
    return {
      ok: false,
      state,
      message: `Blocked: Overlaps with "${overlapping.skillTitle}" (${overlapping.id}) which you are already ${roleLabel} at this time.`,
    };
  }

  // 5. Sufficient credits block
  const wallet = getMemberWallet(state, learnerId);
  if (wallet.balance < offer.creditCost) {
    return {
      ok: false,
      state,
      message: `Blocked: Not enough credits. "${offer.title}" costs ${offer.creditCost} CR, and you have ${wallet.balance} CR available.`,
    };
  }

  const bookingId = `BK-${state.nextBookingSeq}`;
  const ledgerId = `LD-${String(state.nextLedgerSeq).padStart(3, '0')}`;
  const mentorName = getMemberName(state, offer.mentorId);

  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    category: offer.category,
    startTime: slot.startTime,
    endTime: slotEnd,
    durationMinutes: slot.durationMinutes,
    creditCost: offer.creditCost,
    status: 'Booked',
    createdAt: now,
  };

  const newLedgerEntry: LedgerEntry = {
    id: ledgerId,
    memberId: learnerId,
    type: 'booking',
    amount: -offer.creditCost,
    bookingId,
    offerId: offer.id,
    sessionTitle: offer.title,
    counterpartyName: mentorName,
    createdAt: now,
  };

  const nextState: SkillSwapState = {
    ...state,
    bookings: [...state.bookings, newBooking],
    ledger: [...state.ledger, newLedgerEntry],
    nextBookingSeq: state.nextBookingSeq + 1,
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    bookingId,
    message: `Booking confirmed (${bookingId}). ${offer.creditCost} CR held in escrow until session completion.`,
  };
}

/**
 * Cancel a Booked learner session following the 2-hour rule and reopening the slot.
 */
export function cancelBooking(
  state: SkillSwapState,
  params: { bookingId: string; memberId: string },
  now = Date.now()
): ActionResult {
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, message: 'Blocked: Booking record not found.' };
  }
  if (booking.learnerId !== params.memberId) {
    return {
      ok: false,
      state,
      message: 'Blocked: Only the learner who booked this session can cancel it.',
    };
  }

  const policy = calculateCancellationRefund(booking, now);
  if (!policy.allowed) {
    return {
      ok: false,
      state,
      message: policy.reason ?? 'Blocked: Session cannot be cancelled.',
    };
  }

  const ledgerId = `LD-${String(state.nextLedgerSeq).padStart(3, '0')}`;
  const mentorName = getMemberName(state, booking.mentorId);

  const refundEntry: LedgerEntry = {
    id: ledgerId,
    memberId: booking.learnerId,
    type: 'refund',
    amount: policy.refundAmount,
    bookingId: booking.id,
    offerId: booking.offerId,
    sessionTitle: booking.skillTitle,
    counterpartyName: mentorName,
    createdAt: now,
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Cancelled' as const,
          cancelledAt: now,
          refundAmount: policy.refundAmount,
        }
      : b
  );

  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    ledger: [...state.ledger, refundEntry],
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  const ruleText = policy.isFullRefund
    ? 'Full 100% refund (cancelled ≥2 hours before start)'
    : '50% rounded-down refund (cancelled <2 hours before start)';

  return {
    ok: true,
    state: nextState,
    bookingId: booking.id,
    refundAmount: policy.refundAmount,
    message: `Session ${booking.id} cancelled. ${ruleText}: +${policy.refundAmount} CR returned and slot reopened.`,
  };
}

/**
 * Mentor marks a Booked session Completed after its start time, releasing escrow to mentor wallet.
 */
export function completeSession(
  state: SkillSwapState,
  params: { bookingId: string; mentorId: string },
  now = Date.now()
): ActionResult {
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, message: 'Blocked: Booking record not found.' };
  }
  if (booking.mentorId !== params.mentorId) {
    return {
      ok: false,
      state,
      message: 'Blocked: Only the assigned mentor can complete this session.',
    };
  }
  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      state,
      message: 'Blocked: A cancelled session cannot be marked as Completed.',
    };
  }
  if (booking.status === 'Completed') {
    return {
      ok: false,
      state,
      message: 'Blocked: This session has already been marked as Completed.',
    };
  }
  if (now < booking.startTime) {
    return {
      ok: false,
      state,
      message:
        'Blocked: A session can only be marked Completed after its scheduled start time.',
    };
  }

  const ledgerId = `LD-${String(state.nextLedgerSeq).padStart(3, '0')}`;
  const learnerName = getMemberName(state, booking.learnerId);

  const earningEntry: LedgerEntry = {
    id: ledgerId,
    memberId: booking.mentorId,
    type: 'earning',
    amount: booking.creditCost,
    bookingId: booking.id,
    offerId: booking.offerId,
    sessionTitle: booking.skillTitle,
    counterpartyName: learnerName,
    createdAt: now,
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: 'Completed' as const,
          completedAt: now,
        }
      : b
  );

  const nextState: SkillSwapState = {
    ...state,
    bookings: nextBookings,
    ledger: [...state.ledger, earningEntry],
    nextLedgerSeq: state.nextLedgerSeq + 1,
  };

  return {
    ok: true,
    state: nextState,
    bookingId: booking.id,
    message: `Session ${booking.id} completed! +${booking.creditCost} CR credited to your wallet.`,
  };
}

/**
 * Learner rates a Completed session once from 1 to 5.
 */
export function rateCompletedSession(
  state: SkillSwapState,
  params: { bookingId: string; learnerId: string; rating: number },
  now = Date.now()
): ActionResult {
  const booking = state.bookings.find((b) => b.id === params.bookingId);
  if (!booking) {
    return { ok: false, state, message: 'Blocked: Booking record not found.' };
  }
  if (booking.learnerId !== params.learnerId) {
    return {
      ok: false,
      state,
      message: 'Blocked: Only the learner who attended can rate this session.',
    };
  }
  if (booking.status !== 'Completed') {
    return {
      ok: false,
      state,
      message: 'Blocked: You can only rate a session after it is marked Completed.',
    };
  }
  if (typeof booking.rating === 'number') {
    return {
      ok: false,
      state,
      message: `Blocked: You already rated ${booking.id} (${booking.rating}/5). Only one rating is allowed per session.`,
    };
  }
  if (!Number.isInteger(params.rating) || params.rating < 1 || params.rating > 5) {
    return {
      ok: false,
      state,
      message: 'Blocked: Rating must be a whole number from 1 to 5.',
    };
  }

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          rating: params.rating,
          ratedAt: now,
        }
      : b
  );

  return {
    ok: true,
    state: {
      ...state,
      bookings: nextBookings,
    },
    bookingId: booking.id,
    message: `Thank you! Rating (${params.rating}/5 ★) recorded for "${booking.skillTitle}".`,
  };
}

/**
 * Mentor creates a new validated skill offer with >= 1 valid future slot inside 7 days.
 */
export function createOffer(
  state: SkillSwapState,
  input: CreateOfferInput,
  now = Date.now()
): ActionResult {
  const title = input.title.trim();
  const description = input.description.trim();

  if (title.length < 3) {
    return {
      ok: false,
      state,
      message: 'Blocked: Offer title must be at least 3 characters long.',
    };
  }
  if (
    !Number.isInteger(input.creditCost) ||
    input.creditCost < APP_CONFIG.minCreditCost ||
    input.creditCost > APP_CONFIG.maxCreditCost
  ) {
    return {
      ok: false,
      state,
      message: `Blocked: Credit cost must be an integer between ${APP_CONFIG.minCreditCost} and ${APP_CONFIG.maxCreditCost}.`,
    };
  }
  if (input.durationMinutes !== 30 && input.durationMinutes !== 60) {
    return {
      ok: false,
      state,
      message: 'Blocked: Session duration must be 30 or 60 minutes.',
    };
  }
  if (!input.slotStartTimes || input.slotStartTimes.length === 0) {
    return {
      ok: false,
      state,
      message: 'Blocked: Add at least one future time slot before publishing an offer.',
    };
  }

  const horizonEnd = now + APP_CONFIG.maxBookingHorizonDays * 24 * 60 * MINUTE_MS;
  const uniqueStarts = Array.from(new Set(input.slotStartTimes)).sort((a, b) => a - b);

  for (const start of uniqueStarts) {
    if (!Number.isFinite(start) || start <= now) {
      return {
        ok: false,
        state,
        message: 'Blocked: All offer time slots must be in the future.',
      };
    }
    if (start > horizonEnd + 60 * MINUTE_MS) {
      return {
        ok: false,
        state,
        message: `Blocked: Time slots must fall within the next ${APP_CONFIG.maxBookingHorizonDays} days.`,
      };
    }
  }

  // Prevent overlapping slots within the same offer
  const durationMs = input.durationMinutes * MINUTE_MS;
  for (let i = 1; i < uniqueStarts.length; i++) {
    if (uniqueStarts[i] < uniqueStarts[i - 1] + durationMs) {
      return {
        ok: false,
        state,
        message: 'Blocked: Time slots on the same offer cannot overlap each other.',
      };
    }
  }

  const offerId = `offer-${state.nextOfferSeq}`;
  let slotSeq = state.nextSlotSeq;
  const slots: TimeSlot[] = uniqueStarts.map((startTime) => ({
    id: `slot-${state.nextOfferSeq}-${slotSeq++}`,
    startTime,
    durationMinutes: input.durationMinutes,
  }));

  const newOffer: SkillOffer = {
    id: offerId,
    mentorId: input.mentorId,
    title,
    category: input.category,
    level: input.level,
    durationMinutes: input.durationMinutes,
    creditCost: input.creditCost,
    description:
      description ||
      `Focused ${input.durationMinutes}-minute ${input.level.toLowerCase()} session on ${title}.`,
    slots,
    createdAt: now,
  };

  return {
    ok: true,
    state: {
      ...state,
      offers: [newOffer, ...state.offers],
      nextOfferSeq: state.nextOfferSeq + 1,
      nextSlotSeq: slotSeq,
    },
    offerId,
    message: `Published "${title}" with ${slots.length} open time slot${slots.length === 1 ? '' : 's'}.`,
  };
}

/**
 * Optional Enhancement: Deterministic category recommendations based on past bookings.
 */
export function getRecommendedOffers(
  state: SkillSwapState,
  memberId: string,
  now = Date.now(),
  limit = 3
): SkillOffer[] {
  const pastCategories = new Map<string, number>();
  for (const b of state.bookings) {
    if (b.learnerId === memberId && b.status !== 'Cancelled') {
      pastCategories.set(b.category, (pastCategories.get(b.category) ?? 0) + 1);
    }
  }
  if (pastCategories.size === 0) return [];

  return state.offers
    .filter(
      (offer) =>
        offer.mentorId !== memberId &&
        pastCategories.has(offer.category) &&
        getOfferOpenSlots(state, offer, now).length > 0
    )
    .sort((a, b) => {
      const freqDiff =
        (pastCategories.get(b.category) ?? 0) -
        (pastCategories.get(a.category) ?? 0);
      if (freqDiff !== 0) return freqDiff;
      const ratingA = getOfferRatingStats(state, a.id).average ?? 0;
      const ratingB = getOfferRatingStats(state, b.id).average ?? 0;
      return ratingB - ratingA;
    })
    .slice(0, limit);
}

/**
 * Export ledger entries to CSV format cleanly with CSV injection protection.
 */
export function formatWalletCsv(
  state: SkillSwapState,
  memberId: string
): string {
  const wallet = getMemberWallet(state, memberId);
  const escapeCsv = (val: string | number) => {
    const str = String(val);
    const safe = /^[=+\-@]/.test(str) && typeof val === 'string' ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const headers = [
    'Entry ID',
    'Timestamp',
    'Type',
    'Booking ID',
    'Session',
    'Counterparty',
    'Amount (CR)',
    'Running Balance (CR)',
  ];

  const rows = wallet.entries.map((e) => [
    escapeCsv(e.id),
    escapeCsv(new Date(e.createdAt).toLocaleString()),
    escapeCsv(e.type.toUpperCase()),
    escapeCsv(e.bookingId),
    escapeCsv(e.sessionTitle),
    escapeCsv(e.counterpartyName),
    escapeCsv(e.amount > 0 ? `+${e.amount}` : `${e.amount}`),
    escapeCsv(e.runningBalance),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
