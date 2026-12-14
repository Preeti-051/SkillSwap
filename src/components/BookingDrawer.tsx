import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Star,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import {
  findOverlappingActiveSession,
  getActiveLearnerBookings,
  getMemberName,
  getMemberWallet,
  getOfferRatingStats,
  isSlotBooked,
} from '../domain/engine';
import { formatDateTime, formatTimeOnly } from '../domain/formatters';
import type { SkillOffer, SkillSwapState } from '../domain/types';
import type { ActiveTab } from './AppHeader';

interface BookingDrawerProps {
  offer: SkillOffer | null;
  state: SkillSwapState;
  now: number;
  onClose: () => void;
  onConfirmBooking: (offerId: string, slotId: string) => {
    ok: boolean;
    message: string;
    bookingId?: string;
  };
  onGoToTab: (tab: ActiveTab) => void;
}

export function BookingDrawer({
  offer,
  state,
  now,
  onClose,
  onConfirmBooking,
  onGoToTab,
}: BookingDrawerProps) {
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null);

  useEffect(() => {
    if (!offer) return;
    const firstFutureAvailable = offer.slots
      .slice()
      .sort((a, b) => a.startTime - b.startTime)
      .find((s) => s.startTime > now && !isSlotBooked(state, s.id));
    setSelectedSlotId(firstFutureAvailable?.id ?? offer.slots[0]?.id ?? '');
    setDrawerError(null);
    setConfirmedBookingId(null);
  }, [offer?.id, state.activeMemberId]);

  useEffect(() => {
    if (!offer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [offer, onClose]);

  if (!offer) return null;

  const activeMemberId = state.activeMemberId;
  const wallet = getMemberWallet(state, activeMemberId);
  const activeCount = getActiveLearnerBookings(state, activeMemberId).length;
  const mentorName = getMemberName(state, offer.mentorId);
  const ratingStats = getOfferRatingStats(state, offer.id);
  const isOwnOffer = offer.mentorId === activeMemberId;
  const sortedSlots = offer.slots
    .slice()
    .sort((a, b) => a.startTime - b.startTime);

  const handleConfirm = () => {
    if (!selectedSlotId) {
      setDrawerError('Blocked: Please select a time slot first.');
      return;
    }
    const result = onConfirmBooking(offer.id, selectedSlotId);
    if (result.ok) {
      setDrawerError(null);
      setConfirmedBookingId(result.bookingId ?? 'Confirmed');
    } else {
      setDrawerError(result.message);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="tag mist">{offer.category}</span>
              <span className="tag">{offer.level}</span>
              <span className="tag mono">{offer.durationMinutes} min</span>
            </div>
            <h2 id="booking-drawer-title" className="offer-title" style={{ fontSize: '1.45rem' }}>
              {offer.title}
            </h2>
            <p className="offer-mentor">
              Mentor: <strong>{mentorName}</strong> ·{' '}
              {ratingStats.average !== null
                ? `★ ${ratingStats.average.toFixed(1)} (${ratingStats.count})`
                : 'New offer'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close booking drawer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body">
          {confirmedBookingId ? (
            <div
              style={{
                background: 'var(--accent-soft)',
                border: '1px solid rgba(10, 33, 64, 0.14)',
                borderRadius: 'var(--radius-md)',
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-on-soft)', fontWeight: 700 }}>
                <CheckCircle2 size={20} aria-hidden="true" />
                <span>Session Booked &amp; Escrow Recorded</span>
              </div>
              <div>
                <div className="field-label">Unique Booking ID</div>
                <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                  {confirmedBookingId}
                </div>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                <strong>{offer.creditCost} CR</strong> deducted immediately from your wallet and held in escrow until <strong>{mentorName}</strong> completes the session.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-coral"
                  onClick={() => {
                    onClose();
                    onGoToTab('sessions');
                  }}
                >
                  <span>View in My Sessions</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-glass"
                  onClick={() => {
                    onClose();
                    onGoToTab('wallet');
                  }}
                >
                  Inspect Ledger
                </button>
              </div>
            </div>
          ) : (
            <>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                {offer.description}
              </p>

              {/* Pre-flight Balance & Cap Summary */}
              <div
                style={{
                  background: 'var(--accent-soft)',
                  border: '1px solid rgba(10, 33, 64, 0.12)',
                  borderRadius: 'var(--radius-md)',
                  padding: '14px 16px',
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 12,
                }}
              >
                <div>
                  <div className="field-label">Credit Impact</div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-on-soft)' }}>
                    {wallet.balance} CR → {wallet.balance - offer.creditCost} CR
                  </div>
                </div>
                <div>
                  <div className="field-label">Active Bookings Cap</div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--accent-on-soft)' }}>
                    {activeCount}/{APP_CONFIG.maxActiveBookings} used
                  </div>
                </div>
              </div>

              {isOwnOffer && (
                <div className="feedback-banner warning" style={{ marginBottom: 0 }}>
                  <div className="feedback-body">
                    <Lock size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      This is your own offer. Self-booking is blocked, though you may inspect slots or test the rule message below.
                    </span>
                  </div>
                </div>
              )}

              <div>
                <div className="field-label" style={{ marginBottom: 8 }}>
                  Choose a 7-Day Time Slot ({sortedSlots.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {sortedSlots.map((slot) => {
                    const past = slot.startTime <= now;
                    const taken = isSlotBooked(state, slot.id);
                    const slotEnd = slot.startTime + slot.durationMinutes * 60000;
                    const overlap = !past && !taken
                      ? findOverlappingActiveSession(state, activeMemberId, slot.startTime, slotEnd)
                      : undefined;
                    const flagged = past || taken || Boolean(overlap);
                    const selected = selectedSlotId === slot.id;

                    return (
                      <button
                        key={slot.id}
                        type="button"
                        className={`slot-option ${selected ? 'selected' : ''} ${flagged ? 'flagged' : ''}`}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setDrawerError(null);
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontWeight: 600, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Calendar size={14} aria-hidden="true" />
                            {formatDateTime(slot.startTime)}
                          </span>
                          <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Clock size={12} aria-hidden="true" />
                            Ends {formatTimeOnly(slotEnd)} · 1 learner max
                          </span>
                        </div>

                        {past ? (
                          <span className="tag error">Past Slot</span>
                        ) : taken ? (
                          <span className="tag error">Taken</span>
                        ) : overlap ? (
                          <span className="tag warn">Time Clash</span>
                        ) : (
                          <span className="tag mist">Open</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {drawerError && (
                <div className="feedback-banner error" role="alert" style={{ marginBottom: 0 }}>
                  <div className="feedback-body">
                    <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{drawerError}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="drawer-footer">
          {confirmedBookingId ? (
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Back to Marketplace
            </button>
          ) : (
            <>
              <button
                type="button"
                className={`btn ${isOwnOffer || wallet.balance < offer.creditCost || activeCount >= APP_CONFIG.maxActiveBookings ? 'btn-guarded' : 'btn-coral'}`}
                onClick={handleConfirm}
              >
                <Star size={15} aria-hidden="true" />
                <span>
                  Confirm Booking (-{offer.creditCost} CR)
                </span>
              </button>
              <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
                2-hour rule applies: full refund ≥2h before start, 50% rounded down &lt;2h.
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
