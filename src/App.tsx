import { useEffect, useState } from 'react';
import { ArrowUpRight, RotateCcw, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from './config/appConfig';
import { AppHeader, type ActiveTab } from './components/AppHeader';
import { BookingDrawer } from './components/BookingDrawer';
import { FeedbackBanner, type FeedbackState } from './components/FeedbackBanner';
import { MarketplaceView } from './components/MarketplaceView';
import { MentorDeskView } from './components/MentorDeskView';
import { MySessionsView } from './components/MySessionsView';
import { WalletView } from './components/WalletView';
import {
  bookSession,
  cancelBooking,
  completeSession,
  createOffer,
  getActiveLearnerBookings,
  getMemberWallet,
  getPlatformAudit,
  rateCompletedSession,
} from './domain/engine';
import {
  loadPersistedState,
  resetPersistedState,
  savePersistedState,
} from './domain/storage';
import type { CreateOfferInput, SkillOffer, SkillSwapState } from './domain/types';

export function App() {
  const [state, setState] = useState<SkillSwapState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('marketplace');
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [balancePulse, setBalancePulse] = useState(false);

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const triggerBalancePulse = () => {
    setBalancePulse(true);
    window.setTimeout(() => setBalancePulse(false), 650);
  };

  const activeMember =
    state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0];
  const activeWallet = getMemberWallet(state, activeMember.id);
  const platformAudit = getPlatformAudit(state);
  const activeBookingsCount = getActiveLearnerBookings(state, activeMember.id).length;

  const completableMentorCount = state.bookings.filter(
    (b) =>
      b.mentorId === activeMember.id &&
      b.status === 'Booked' &&
      now >= b.startTime
  ).length;

  const selectedOffer: SkillOffer | null =
    selectedOfferId
      ? state.offers.find((o) => o.id === selectedOfferId) ?? null
      : null;

  const handleSwitchMember = (memberId: string) => {
    setState((prev) => ({
      ...prev,
      activeMemberId: memberId,
    }));
    setSelectedOfferId(null);
    setFeedback(null);
    setNow(Date.now());
  };

  const handleResetDemo = () => {
    const currentNow = Date.now();
    const fresh = resetPersistedState(currentNow);
    setState(fresh);
    setNow(currentNow);
    setSelectedOfferId(null);
    setActiveTab('marketplace');
    setFeedback({
      kind: 'success',
      message: 'Demo data restored cleanly with fresh time-anchored slots.',
    });
  };

  const handleConfirmBooking = (offerId: string, slotId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = bookSession(
      state,
      { learnerId: activeMember.id, offerId, slotId },
      currentNow
    );
    if (res.ok) {
      setState(res.state);
      triggerBalancePulse();
      setFeedback({
        kind: 'success',
        message: res.message,
        actionTab: 'sessions',
        actionLabel: 'View My Sessions',
      });
    } else {
      const lowCreditHint = res.message.toLowerCase().includes('not enough credits');
      setFeedback({
        kind: 'error',
        message: res.message,
        actionTab: lowCreditHint ? 'mentor' : undefined,
        actionLabel: lowCreditHint ? 'Teach to Earn Credits' : undefined,
      });
    }
    return { ok: res.ok, message: res.message, bookingId: res.bookingId };
  };

  const handleCancelBooking = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = cancelBooking(
      state,
      { bookingId, memberId: activeMember.id },
      currentNow
    );
    if (res.ok) {
      setState(res.state);
      triggerBalancePulse();
      setFeedback({
        kind: 'success',
        message: res.message,
        actionTab: 'wallet',
        actionLabel: 'Check Wallet Ledger',
      });
    } else {
      setFeedback({ kind: 'error', message: res.message });
    }
  };

  const handleRateSession = (bookingId: string, rating: number) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = rateCompletedSession(
      state,
      { bookingId, learnerId: activeMember.id, rating },
      currentNow
    );
    if (res.ok) {
      setState(res.state);
      setFeedback({ kind: 'success', message: res.message });
    } else {
      setFeedback({ kind: 'error', message: res.message });
    }
  };

  const handleCreateOffer = (input: CreateOfferInput) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = createOffer(state, input, currentNow);
    if (res.ok) {
      setState(res.state);
      setFeedback({
        kind: 'success',
        message: res.message,
        actionTab: 'marketplace',
        actionLabel: 'View in Marketplace',
      });
    } else {
      setFeedback({ kind: 'error', message: res.message });
    }
    return { ok: res.ok, message: res.message };
  };

  const handleCompleteSession = (bookingId: string) => {
    const currentNow = Date.now();
    setNow(currentNow);
    const res = completeSession(
      state,
      { bookingId, mentorId: activeMember.id },
      currentNow
    );
    if (res.ok) {
      setState(res.state);
      triggerBalancePulse();
      setFeedback({
        kind: 'success',
        message: res.message,
        actionTab: 'wallet',
        actionLabel: 'Inspect Earned Credit',
      });
    } else {
      setFeedback({ kind: 'error', message: res.message });
    }
  };

  return (
    <div className="theme-root" data-theme={activeTab}>
      <div className="ambient-mesh" aria-hidden="true" />
      <div className="ambient-grain" aria-hidden="true" />

      <div className="page-shell">
        <AppHeader
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setFeedback(null);
            setNow(Date.now());
          }}
          members={state.members}
          activeMember={activeMember}
          activeBalance={activeWallet.balance}
          activeBookingsCount={activeBookingsCount}
          completableMentorCount={completableMentorCount}
          balancePulse={balancePulse}
          onSwitchMember={handleSwitchMember}
          onResetDemo={handleResetDemo}
        />

        {feedback && (
          <div className="feedback-wrap">
            <FeedbackBanner
              feedback={feedback}
              onDismiss={() => setFeedback(null)}
              onNavigate={(tab) => {
                setActiveTab(tab);
                setFeedback(null);
              }}
            />
          </div>
        )}

        <main style={{ flex: 1 }}>
          {activeTab === 'marketplace' && (
            <MarketplaceView
              state={state}
              now={now}
              onSelectOffer={(offer) => {
                setSelectedOfferId(offer.id);
                setFeedback(null);
              }}
              onBlockedClick={(msg) => setFeedback({ kind: 'error', message: msg })}
              onNavigateTab={(tab) => {
                setActiveTab(tab);
                setFeedback(null);
              }}
            />
          )}

          {activeTab === 'wallet' && (
            <div className="section-container">
              <div className="page-intro">
                <div>
                  <span className="tag coral" style={{ marginBottom: 10 }}>
                    Ledger &amp; Escrow Accounting
                  </span>
                  <h2 className="page-title">
                    Every credit <em>accounted</em> for
                  </h2>
                </div>
              </div>
              <WalletView
                state={state}
                onGoToMarketplace={() => setActiveTab('marketplace')}
              />
            </div>
          )}

          {activeTab === 'sessions' && (
            <div className="section-container">
              <div className="page-intro">
                <div>
                  <span className="tag coral" style={{ marginBottom: 10 }}>
                    Learner Commitments
                  </span>
                  <h2 className="page-title">
                    Manage bookings &amp; <em>2-hour</em> refunds
                  </h2>
                </div>
              </div>
              <MySessionsView
                state={state}
                now={now}
                onCancelBooking={handleCancelBooking}
                onRateSession={handleRateSession}
                onGoToMarketplace={() => setActiveTab('marketplace')}
              />
            </div>
          )}

          {activeTab === 'mentor' && (
            <div className="section-container">
              <div className="page-intro">
                <div>
                  <span className="tag coral" style={{ marginBottom: 10 }}>
                    Mentor Studio
                  </span>
                  <h2 className="page-title">
                    Publish offers &amp; <em>settle</em> sessions
                  </h2>
                </div>
              </div>
              <MentorDeskView
                state={state}
                now={now}
                onCreateOffer={handleCreateOffer}
                onCompleteSession={handleCompleteSession}
              />
            </div>
          )}
        </main>

        <footer className="app-footer">
          <div className="app-footer-grid">
            <div>
              <div className="display-serif" style={{ fontSize: '1.65rem', fontStyle: 'italic', fontWeight: 600, color: '#FFFFFF', marginBottom: 8 }}>
                {APP_CONFIG.appName}<span style={{ color: '#B5D7F6' }}>.</span>
              </div>
              <p style={{ margin: '0 0 16px', maxWidth: '38ch', color: 'rgba(255,255,255,0.8)', lineHeight: 1.55 }}>
                {APP_CONFIG.tagline} Peer-to-peer time banking built for honest campus exchange.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="mono" style={{ padding: '4px 11px', borderRadius: 999, background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', fontSize: '0.74rem' }}>
                  Roll No. {APP_CONFIG.rollNumber}
                </span>
                <span className="mono" style={{ padding: '4px 11px', borderRadius: 999, background: 'rgba(165, 229, 213, 0.18)', color: '#A5E5D5', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <ShieldCheck size={13} aria-hidden="true" />
                  {platformAudit.totalIssuedCredits} CR Pool {platformAudit.conserved ? 'Conserved ✓' : ''}
                </span>
              </div>
            </div>

            <div>
              <h3 className="footer-heading">Workspace Views</h3>
              <div className="footer-nav-list">
                {(
                  [
                    ['marketplace', 'Skill Marketplace'],
                    ['wallet', 'Credit Wallet & Ledger'],
                    ['sessions', 'My Sessions & 2h Refunds'],
                    ['mentor', 'Mentor Desk Studio'],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    className="footer-link"
                    onClick={() => {
                      setActiveTab(tab);
                      setFeedback(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <span>{label}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="footer-heading">Platform Rules</h3>
              <ul style={{ margin: '0 0 16px', paddingLeft: 18, color: 'rgba(255,255,255,0.82)', display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.84rem' }}>
                <li>10 starting credits per new member</li>
                <li>Max 3 active learner bookings at once</li>
                <li>≥2h cancel: 100% refund · &lt;2h: 50% floor</li>
                <li>Credits reach mentors only post-start</li>
              </ul>
              <button
                type="button"
                className="btn btn-vault-ghost btn-sm"
                onClick={handleResetDemo}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Reset Demo State</span>
              </button>
            </div>
          </div>

          <div className="footer-bottom">
            <span>SkillSwap Peer Time-Bank · LocalStorage Persisted · Zero Sign-In</span>
            <span className="mono">Active Demo Member: {activeMember.name} ({activeWallet.balance} CR)</span>
          </div>
        </footer>

        <BookingDrawer
          offer={selectedOffer}
          state={state}
          now={now}
          onClose={() => setSelectedOfferId(null)}
          onConfirmBooking={handleConfirmBooking}
          onGoToTab={(tab) => setActiveTab(tab)}
        />
      </div>
    </div>
  );
}
export default App;
