export const APP_CONFIG = {
  appName: 'SkillSwap',
  tagline: 'Teach one hour. Learn one hour. Keep every credit honest.',
  /** Student Roll Number displayed prominently in the top header & landing page */
  rollNumber: '2601040015',
  storageKey: 'skillswap_ledger_v2',
  schemaVersion: 2,
  startingCredits: 10,
  maxActiveBookings: 3,
  minCreditCost: 1,
  maxCreditCost: 5,
  cancellationFullRefundWindowMs: 2 * 60 * 60 * 1000,
  maxBookingHorizonDays: 7,
} as const;
