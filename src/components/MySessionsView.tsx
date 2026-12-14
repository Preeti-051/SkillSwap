import { useState } from 'react';
import { Calendar, Clock, Lock, Star, XCircle } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import {
  calculateCancellationRefund,
  getMemberName,
} from '../domain/engine';
import {
  formatRelativeCountdown,
  formatTimeRange,
} from '../domain/formatters';
import type { SkillSwapState } from '../domain/types';

interface MySessionsViewProps {
  state: SkillSwapState;
  now: number;
  onCancelBooking: (bookingId: string) => void;
  onRateSession: (bookingId: string, rating: number) => void;
  onGoToMarketplace: () => void;
}

export function MySessionsView({
  state,
  now,
  onCancelBooking,
  onRateSession,
  onGoToMarketplace,
}: MySessionsViewProps) {
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [draftRatings, setDraftRatings] = useState<Record<string, number>>({});

  const memberBookings = state.bookings
    .filter((b) => b.learnerId === state.activeMemberId)
    .slice()
    .sort((a, b) => {
      if (a.status === 'Booked' && b.status !== 'Booked') return -1;
      if (a.status !== 'Booked' && b.status === 'Booked') return 1;
      return a.status === 'Booked'
        ? a.startTime - b.startTime
        : b.startTime - a.startTime;
    });

  const activeBookings = memberBookings.filter((b) => b.status === 'Booked');
  const historyBookings = memberBookings.filter((b) => b.status !== 'Booked');
  const activeCount = activeBookings.length;
  const isAtMax = activeCount >= APP_CONFIG.maxActiveBookings;

  return (
    <section aria-label="My Learner Sessions">
      {/* Booking Cap Meter */}
      <div className="cap-meter-card">
        <div>
          <div className="eyebrow">Learner Booking Capacity</div>
          <div style={{ fontWeight: 600, fontSize: '0.96rem', marginTop: 4 }}>
            {activeCount} of {APP_CONFIG.maxActiveBookings} active booking slots used
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {isAtMax
              ? 'Booking limit reached. Cancel or wait for completion before booking a fourth.'
              : 'Cancelling ≥2h before start refunds 100%; <2h refunds 50% rounded down.'}
          </div>
        </div>

        <div className="cap-slots" aria-label={`${activeCount} of 3 active bookings`}>
          {[0, 1, 2].map((idx) => (
            <span
              key={idx}
              className={`cap-pip ${
                idx < activeCount ? (isAtMax ? 'maxed' : 'filled') : ''
              }`}
            />
          ))}
        </div>
      </div>

      {memberBookings.length === 0 ? (
        <div className="empty-state">
          <h3 className="offer-title">No sessions booked yet</h3>
          <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
            Explore the marketplace to reserve a 30 or 60-minute peer skill session.
          </p>
          <button type="button" className="btn btn-coral" onClick={onGoToMarketplace}>
            Browse Skill Marketplace
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {/* Active Booked Sessions */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 className="display-serif" style={{ margin: 0, fontSize: '1.45rem' }}>
                Active Bookings ({activeBookings.length})
              </h2>
            </div>

            {activeBookings.length === 0 ? (
              <div className="empty-state" style={{ padding: '22px 18px' }}>
                <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
                  No upcoming active bookings. You have all {APP_CONFIG.maxActiveBookings} slots open.
                </p>
              </div>
            ) : (
              <div className="session-stack">
                {activeBookings.map((booking) => {
                  const mentorName = getMemberName(state, booking.mentorId);
                  const policy = calculateCancellationRefund(booking, now);
                  const confirming = confirmCancelId === booking.id;

                  return (
                    <article key={booking.id} className="session-card">
                      <div className="session-top">
                        <div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                            <span className="tag vault mono">{booking.id}</span>
                            <span className="tag mist">Booked</span>
                            <span className="tag mono">{booking.creditCost} CR paid</span>
                          </div>
                          <h3 className="offer-title" style={{ margin: '0 0 2px' }}>
                            {booking.skillTitle}
                          </h3>
                          <p className="offer-mentor">
                            Mentor: <strong>{mentorName}</strong>
                          </p>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: '0.86rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <Calendar size={14} aria-hidden="true" />
                            {formatTimeRange(booking.startTime, booking.endTime)}
                          </div>
                          <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                            <Clock size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 4 }} />
                            {formatRelativeCountdown(booking.startTime, now)}
                          </div>
                        </div>
                      </div>

                      <div className="session-actions">
                        {policy.allowed ? (
                          <span className={`tag ${policy.isFullRefund ? 'mist' : 'warn'}`}>
                            {policy.isFullRefund
                              ? `≥2h before start: Cancelling refunds 100% (${policy.refundAmount} CR)`
                              : `<2h window: Cancelling refunds 50% floor (${policy.refundAmount} of ${booking.creditCost} CR)`}
                          </span>
                        ) : (
                          <span className="tag error">
                            Session started — awaiting mentor completion
                          </span>
                        )}

                        {confirming && policy.allowed ? (
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                              Refund +{policy.refundAmount} CR &amp; free slot?
                            </span>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => {
                                setConfirmCancelId(null);
                                onCancelBooking(booking.id);
                              }}
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmCancelId(null)}
                            >
                              Keep Booking
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className={`btn btn-sm ${policy.allowed ? 'btn-danger-outline' : 'btn-guarded'}`}
                            aria-disabled={!policy.allowed}
                            onClick={() => {
                              if (!policy.allowed) {
                                onCancelBooking(booking.id);
                              } else {
                                setConfirmCancelId(booking.id);
                              }
                            }}
                          >
                            <XCircle size={14} aria-hidden="true" />
                            <span>Cancel Booking</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Completed & Cancelled History */}
          {historyBookings.length > 0 && (
            <div>
              <h2 className="display-serif" style={{ margin: '0 0 12px', fontSize: '1.45rem' }}>
                Past &amp; Completed Sessions ({historyBookings.length})
              </h2>
              <div className="session-stack">
                {historyBookings.map((booking) => {
                  const mentorName = getMemberName(state, booking.mentorId);
                  const isCompleted = booking.status === 'Completed';
                  const hasRating = typeof booking.rating === 'number';
                  const selectedStars = draftRatings[booking.id] ?? 5;

                  return (
                    <article key={booking.id} className="session-card">
                      <div className="session-top">
                        <div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                            <span className="tag mono">{booking.id}</span>
                            <span className={`tag ${isCompleted ? 'teal' : 'error'}`}>
                              {booking.status}
                            </span>
                            <span className="tag mono">{booking.creditCost} CR</span>
                          </div>
                          <h3 className="offer-title" style={{ margin: '0 0 2px' }}>
                            {booking.skillTitle}
                          </h3>
                          <p className="offer-mentor">
                            Mentor: <strong>{mentorName}</strong> ·{' '}
                            {formatTimeRange(booking.startTime, booking.endTime)}
                          </p>
                        </div>

                        <button
                          type="button"
                          className="btn btn-guarded btn-sm"
                          aria-disabled="true"
                          onClick={() => onCancelBooking(booking.id)}
                          title="Cannot cancel completed or cancelled session"
                        >
                          <Lock size={13} aria-hidden="true" />
                          <span>Cancel Locked</span>
                        </button>
                      </div>

                      {isCompleted ? (
                        <div className="session-actions">
                          {hasRating ? (
                            <>
                              <span className="tag mist">
                                Rated {booking.rating}/5 ★ (Locked)
                              </span>
                              <button
                                type="button"
                                className="btn btn-guarded btn-sm"
                                aria-disabled="true"
                                onClick={() => onRateSession(booking.id, selectedStars)}
                              >
                                <Lock size={13} aria-hidden="true" />
                                <span>Rate Again (Blocked)</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                  Rate this session:
                                </span>
                                <div className="star-picker" role="group" aria-label={`Rate ${booking.skillTitle}`}>
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      className={`star-btn ${star <= selectedStars ? 'active' : ''}`}
                                      aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                      aria-pressed={star <= selectedStars}
                                      onClick={() =>
                                        setDraftRatings((prev) => ({
                                          ...prev,
                                          [booking.id]: star,
                                        }))
                                      }
                                    >
                                      <Star
                                        size={15}
                                        fill={star <= selectedStars ? 'currentColor' : 'none'}
                                        aria-hidden="true"
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="btn btn-coral btn-sm"
                                onClick={() => onRateSession(booking.id, selectedStars)}
                              >
                                Submit {selectedStars}/5 Rating
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="session-actions">
                          <span className="tag warn mono">
                            Refunded {booking.refundAmount ?? 0} of {booking.creditCost} CR · Slot reopened
                          </span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
