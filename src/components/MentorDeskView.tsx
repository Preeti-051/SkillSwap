import { useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import {
  getMemberName,
  getOfferOpenSlots,
  getOfferRatingStats,
} from '../domain/engine';
import {
  formatDateTime,
  formatRelativeCountdown,
  formatTimeRange,
  toLocalDateTimeInputValue,
} from '../domain/formatters';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  type CreateOfferInput,
  type DurationMinutes,
  type SkillCategory,
  type SkillLevel,
  type SkillSwapState,
} from '../domain/types';

interface MentorDeskViewProps {
  state: SkillSwapState;
  now: number;
  onCreateOffer: (input: CreateOfferInput) => { ok: boolean; message: string };
  onCompleteSession: (bookingId: string) => void;
}

export function MentorDeskView({
  state,
  now,
  onCreateOffer,
  onCompleteSession,
}: MentorDeskViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Programming');
  const [level, setLevel] = useState<SkillLevel>('Beginner');
  const [durationMinutes, setDurationMinutes] = useState<DurationMinutes>(30);
  const [creditCost, setCreditCost] = useState<number>(2);
  const [description, setDescription] = useState('');
  const [slotInput, setSlotInput] = useState(() =>
    toLocalDateTimeInputValue(Date.now() + 4 * 60 * 60 * 1000)
  );
  const [slotTimes, setSlotTimes] = useState<number[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const activeMember = state.members.find((m) => m.id === state.activeMemberId)!;

  const mentorOffers = state.offers
    .filter((o) => o.mentorId === activeMember.id)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt);

  // Mentor bookings sorted ascending by start time per spec
  const mentorBookings = state.bookings
    .filter((b) => b.mentorId === activeMember.id)
    .slice()
    .sort((a, b) => a.startTime - b.startTime);

  const handleAddSlot = () => {
    setFormError(null);
    if (!slotInput) {
      setFormError('Blocked: Choose a valid date and time before adding a slot.');
      return;
    }
    const parsed = new Date(slotInput).getTime();
    if (!Number.isFinite(parsed) || parsed <= Date.now()) {
      setFormError('Blocked: Slot time must be in the future.');
      return;
    }
    const maxHorizon = Date.now() + APP_CONFIG.maxBookingHorizonDays * 24 * 60 * 60 * 1000;
    if (parsed > maxHorizon) {
      setFormError(`Blocked: Slots must fall within the next ${APP_CONFIG.maxBookingHorizonDays} days.`);
      return;
    }
    if (slotTimes.includes(parsed)) {
      setFormError('Blocked: This exact slot time is already added.');
      return;
    }
    setSlotTimes((prev) => [...prev, parsed].sort((a, b) => a - b));
  };

  const handleAddQuickPreset = (hoursAhead: number) => {
    setFormError(null);
    const snapped = Math.floor((Date.now() + hoursAhead * 60 * 60 * 1000) / 60000) * 60000;
    if (!slotTimes.includes(snapped)) {
      setSlotTimes((prev) => [...prev, snapped].sort((a, b) => a - b));
    }
  };

  const handleSubmitOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCreateOffer({
      mentorId: activeMember.id,
      title,
      category,
      level,
      durationMinutes,
      creditCost,
      description,
      slotStartTimes: slotTimes,
    });

    if (res.ok) {
      setFormError(null);
      setTitle('');
      setDescription('');
      setSlotTimes([]);
    } else {
      setFormError(res.message);
    }
  };

  return (
    <section aria-label="Mentor Desk" className="mentor-workbench">
      {/* Left Pane: Create Offer Form */}
      <form className="form-card" onSubmit={handleSubmitOffer} noValidate>
        <div>
          <div className="eyebrow">Mentor Studio</div>
          <h2 className="display-serif" style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>
            Publish a Skill Offer
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Earn 1–5 credits per completed session taught as <strong>{activeMember.name}</strong>.
          </p>
        </div>

        <div className="field-group">
          <label htmlFor="offer-title" className="field-label">
            Skill Title
          </label>
          <input
            id="offer-title"
            type="text"
            className="input"
            placeholder="e.g. Docker Compose for Beginners"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="field-group">
            <label htmlFor="offer-category" className="field-label">
              Category
            </label>
            <select
              id="offer-category"
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value as SkillCategory)}
            >
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label htmlFor="offer-credits" className="field-label">
              Credit Cost (1–5)
            </label>
            <select
              id="offer-credits"
              className="select"
              value={creditCost}
              onChange={(e) => setCreditCost(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((c) => (
                <option key={c} value={c}>
                  {c} Credit{c === 1 ? '' : 's'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Level</span>
          <div className="segmented-row" role="group" aria-label="Skill level">
            {SKILL_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                className="seg-btn"
                aria-pressed={level === lvl}
                onClick={() => setLevel(lvl)}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Session Duration</span>
          <div className="segmented-row" role="group" aria-label="Session duration">
            {([30, 60] as DurationMinutes[]).map((dur) => (
              <button
                key={dur}
                type="button"
                className="seg-btn"
                aria-pressed={durationMinutes === dur}
                onClick={() => setDurationMinutes(dur)}
              >
                {dur} minutes
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="offer-description" className="field-label">
            Session Focus (Optional)
          </label>
          <textarea
            id="offer-description"
            className="textarea"
            placeholder="What will the learner walk away able to do?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* 7-Day Time Slot Composer */}
        <div className="field-group">
          <label htmlFor="offer-slot-input" className="field-label">
            Time Slots (Next 7 Days · At Least 1 Required)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="offer-slot-input"
              type="datetime-local"
              className="input"
              value={slotInput}
              onChange={(e) => setSlotInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleAddSlot}
              style={{ flexShrink: 0 }}
            >
              <CalendarPlus size={15} aria-hidden="true" />
              <span>Add Slot</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', alignSelf: 'center' }}>
              Quick add:
            </span>
            {[3, 24, 48].map((hrs) => (
              <button
                key={hrs}
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ minHeight: 28, padding: '2px 9px', fontSize: '0.74rem' }}
                onClick={() => handleAddQuickPreset(hrs)}
              >
                +{hrs}h
              </button>
            ))}
          </div>

          {slotTimes.length > 0 && (
            <div className="slot-chip-list" style={{ marginTop: 8 }}>
              {slotTimes.map((ts) => (
                <span key={ts} className="slot-chip">
                  <span>{formatDateTime(ts)}</span>
                  <button
                    type="button"
                    aria-label={`Remove slot ${formatDateTime(ts)}`}
                    onClick={() =>
                      setSlotTimes((prev) => prev.filter((item) => item !== ts))
                    }
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {formError && (
          <div className="feedback-banner error" role="alert" style={{ marginBottom: 0 }}>
            <div className="feedback-body">
              <AlertCircle size={17} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{formError}</span>
            </div>
          </div>
        )}

        <button type="submit" className="btn btn-coral">
          <Plus size={16} aria-hidden="true" />
          <span>Publish Skill Offer</span>
        </button>
      </form>

      {/* Right Pane: Bookings Queue + Active Offers */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div>
              <div className="eyebrow">Sorted Chronologically By Start Time</div>
              <h2 className="display-serif" style={{ margin: '2px 0 0', fontSize: '1.5rem' }}>
                Bookings On Your Offers ({mentorBookings.length})
              </h2>
            </div>
          </div>

          {mentorBookings.length === 0 ? (
            <div className="empty-state">
              <h3 className="offer-title">No learner bookings yet</h3>
              <p style={{ margin: 0, color: 'var(--ink-muted)' }}>
                Switch demo members in the top bar and book one of {activeMember.name}&apos;s offers to see it arrive here.
              </p>
            </div>
          ) : (
            <div className="session-stack">
              {mentorBookings.map((booking) => {
                const learnerName = getMemberName(state, booking.learnerId);
                const hasStarted = now >= booking.startTime;
                const canComplete = booking.status === 'Booked' && hasStarted;

                return (
                  <article key={booking.id} className="session-card">
                    <div className="session-top">
                      <div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                          <span className="tag vault mono">{booking.id}</span>
                          <span
                            className={`tag ${
                              booking.status === 'Completed'
                                ? 'teal'
                                : booking.status === 'Cancelled'
                                ? 'error'
                                : 'mist'
                            }`}
                          >
                            {booking.status}
                          </span>
                          <span className="tag mono">+{booking.creditCost} CR payout</span>
                        </div>
                        <h3 className="offer-title" style={{ margin: '0 0 2px' }}>
                          {booking.skillTitle}
                        </h3>
                        <p className="offer-mentor">
                          Learner: <strong>{learnerName}</strong>
                        </p>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                          {formatTimeRange(booking.startTime, booking.endTime)}
                        </div>
                        <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          <Clock size={12} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 4 }} />
                          {formatRelativeCountdown(booking.startTime, now)}
                        </div>
                      </div>
                    </div>

                    <div className="session-actions">
                      {booking.status === 'Completed' ? (
                        <span className="tag mist">
                          <CheckCircle2 size={13} aria-hidden="true" />
                          Completed · +{booking.creditCost} CR credited to wallet
                        </span>
                      ) : booking.status === 'Cancelled' ? (
                        <>
                          <span className="tag error">
                            Cancelled by learner · Cannot complete
                          </span>
                          <button
                            type="button"
                            className="btn btn-guarded btn-sm"
                            aria-disabled="true"
                            onClick={() => onCompleteSession(booking.id)}
                          >
                            <Lock size={13} aria-hidden="true" />
                            <span>Mark Completed</span>
                          </button>
                        </>
                      ) : canComplete ? (
                        <>
                          <span className="tag mist">
                            Start time reached — ready for settlement
                          </span>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onCompleteSession(booking.id)}
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>Mark Completed (+{booking.creditCost} CR)</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="tag warn">
                            Locked until scheduled start time
                          </span>
                          <button
                            type="button"
                            className="btn btn-guarded btn-sm"
                            aria-disabled="true"
                            onClick={() => onCompleteSession(booking.id)}
                          >
                            <Lock size={13} aria-hidden="true" />
                            <span>Mark Completed (Before Start)</span>
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Mentor's Published Offers */}
        <div className="panel-card">
          <div className="panel-header">
            <h3 className="offer-title" style={{ margin: 0 }}>
              Your Published Offers ({mentorOffers.length})
            </h3>
          </div>
          <div>
            {mentorOffers.map((offer) => {
              const open = getOfferOpenSlots(state, offer, now);
              const stats = getOfferRatingStats(state, offer.id);
              return (
                <div
                  key={offer.id}
                  style={{
                    padding: '15px 20px',
                    borderBottom: '1px solid var(--border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{offer.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      {offer.category} · {offer.level} · {offer.durationMinutes} min ·{' '}
                      {stats.average !== null
                        ? `★ ${stats.average.toFixed(1)} (${stats.count})`
                        : 'No ratings yet'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="tag mono">{offer.creditCost} CR</span>
                    <span className={`tag mono ${open.length === 0 ? 'error' : 'mist'}`}>
                      {open.length === 0 ? 'Fully Booked' : `${open.length} open`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
