export type SkillCategory =
  | 'Programming'
  | 'Design'
  | 'Languages'
  | 'Music'
  | 'Data & Math'
  | 'Communication';

export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  'Programming',
  'Design',
  'Languages',
  'Music',
  'Data & Math',
  'Communication',
] as const;

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export const SKILL_LEVELS: readonly SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
] as const;

export type DurationMinutes = 30 | 60;

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';

export type LedgerEntryType = 'booking' | 'refund' | 'earning';

export interface Member {
  id: string;
  name: string;
  initials: string;
  roleNote: string;
  startingCredits: number;
}

export interface TimeSlot {
  id: string;
  startTime: number;
  durationMinutes: DurationMinutes;
}

export interface SkillOffer {
  id: string;
  mentorId: string;
  title: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: DurationMinutes;
  creditCost: number;
  description: string;
  slots: TimeSlot[];
  createdAt: number;
}

export interface Booking {
  id: string;
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  skillTitle: string;
  category: SkillCategory;
  startTime: number;
  endTime: number;
  durationMinutes: DurationMinutes;
  creditCost: number;
  status: BookingStatus;
  createdAt: number;
  completedAt?: number;
  cancelledAt?: number;
  refundAmount?: number;
  rating?: number;
  ratedAt?: number;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  type: LedgerEntryType;
  amount: number;
  bookingId: string;
  offerId: string;
  sessionTitle: string;
  counterpartyName: string;
  createdAt: number;
}

export interface SkillSwapState {
  version: number;
  activeMemberId: string;
  members: Member[];
  offers: SkillOffer[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  nextBookingSeq: number;
  nextOfferSeq: number;
  nextSlotSeq: number;
  nextLedgerSeq: number;
  seededAt: number;
}

export interface ActionResult {
  ok: boolean;
  state: SkillSwapState;
  message: string;
  bookingId?: string;
  offerId?: string;
  refundAmount?: number;
}

export interface MemberWalletSummary {
  startingCredits: number;
  balance: number;
  escrowHeld: number;
  totalBookedSpent: number;
  totalRefunded: number;
  totalEarned: number;
  ledgerSum: number;
  reconciled: boolean;
  entries: Array<LedgerEntry & { runningBalance: number }>;
}

export interface PlatformAuditSummary {
  totalIssuedCredits: number;
  totalMemberBalances: number;
  totalActiveEscrow: number;
  forfeitedLateCancelFees: number;
  conserved: boolean;
}

export interface CreateOfferInput {
  mentorId: string;
  title: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: DurationMinutes;
  creditCost: number;
  description: string;
  slotStartTimes: number[];
}
