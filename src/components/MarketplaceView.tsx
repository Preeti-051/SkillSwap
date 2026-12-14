import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Lock,
  Play,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import atelierHeroImg from '../assets/atelier-hero.jpg';
import { APP_CONFIG } from '../config/appConfig';
import {
  getActiveLearnerBookings,
  getMemberById,
  getMemberName,
  getMemberWallet,
  getOfferOpenSlots,
  getOfferRatingStats,
  getRecommendedOffers,
} from '../domain/engine';
import { formatDateTime } from '../domain/formatters';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  type SkillOffer,
  type SkillSwapState,
} from '../domain/types';
import type { ActiveTab } from './AppHeader';

type SortOption = 'rating_desc' | 'cost_asc' | 'cost_desc';

interface MarketplaceViewProps {
  state: SkillSwapState;
  now: number;
  onSelectOffer: (offer: SkillOffer) => void;
  onBlockedClick: (message: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export function MarketplaceView({
  state,
  now,
  onSelectOffer,
  onBlockedClick,
  onNavigateTab,
}: MarketplaceViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('rating_desc');
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });

  const activeMember = state.members.find((m) => m.id === state.activeMemberId)!;
  const wallet = getMemberWallet(state, activeMember.id);
  const activeCount = getActiveLearnerBookings(state, activeMember.id).length;

  const recommended = useMemo(
    () => getRecommendedOffers(state, activeMember.id, now, 3),
    [state, activeMember.id, now]
  );

  // Featured carousel offers (bookable offers from peers)
  const spotlightOffers = useMemo(() => {
    const candidates = state.offers.filter(
      (o) =>
        o.mentorId !== activeMember.id &&
        getOfferOpenSlots(state, o, now).length > 0
    );
    return (candidates.length > 0 ? candidates : state.offers).slice(0, 4);
  }, [state, activeMember.id, now]);

  const currentSpotlight =
    spotlightOffers[spotlightIdx % Math.max(1, spotlightOffers.length)] ??
    state.offers[0];

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.offers
      .filter((offer) => {
        const mentorName = getMemberName(state, offer.mentorId).toLowerCase();
        const matchesSearch =
          q === '' ||
          offer.title.toLowerCase().includes(q) ||
          mentorName.includes(q);
        const matchesCategory =
          categoryFilter === 'ALL' || offer.category === categoryFilter;
        const matchesLevel =
          levelFilter === 'ALL' || offer.level === levelFilter;
        return matchesSearch && matchesCategory && matchesLevel;
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === 'cost_asc') {
          return a.creditCost - b.creditCost || a.title.localeCompare(b.title);
        }
        if (sortBy === 'cost_desc') {
          return b.creditCost - a.creditCost || a.title.localeCompare(b.title);
        }
        const avgA = getOfferRatingStats(state, a.id).average ?? -1;
        const avgB = getOfferRatingStats(state, b.id).average ?? -1;
        return avgB - avgA || a.creditCost - b.creditCost;
      });
  }, [state, search, categoryFilter, levelFilter, sortBy]);

  const hasActiveFilters =
    search !== '' || categoryFilter !== 'ALL' || levelFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('ALL');
    setLevelFilter('ALL');
    setSortBy('rating_desc');
  };

  const handleHeroMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointerOffset({ x: nx * 16, y: ny * 12 });
  };

  // Duplicate arrays for seamless Mobbin marquee tracks
  const marqueeRowOne = useMemo(() => {
    const half = state.offers.slice(0, 7);
    return [...half, ...half];
  }, [state.offers]);

  const marqueeRowTwo = useMemo(() => {
    const half = state.offers.slice(7);
    return [...half, ...half];
  }, [state.offers]);

  const spotlightOpenSlots = getOfferOpenSlots(state, currentSpotlight, now);
  const spotlightMentor = getMemberById(state, currentSpotlight.mentorId);
  const spotlightRating = getOfferRatingStats(state, currentSpotlight.id);

  return (
    <div aria-label="Skill Marketplace">
      {/* 1. Léo Parpeix Architectural Atelier Diorama Hero */}
      <section
        className="atelier-stage"
        onMouseMove={handleHeroMove}
        onMouseLeave={() => setPointerOffset({ x: 0, y: 0 })}
      >
        <div className="atelier-frame">
          <img
            src={atelierHeroImg}
            alt=""
            className="atelier-bg-img"
            aria-hidden="true"
            style={{
              transform: `scale(1.035) translate3d(${pointerOffset.x * -0.55}px, ${pointerOffset.y * -0.55}px, 0)`,
            }}
          />
          <div className="atelier-scrim" aria-hidden="true" />

          {/* Corner Swiss Editorial Metadata */}
          <div className="atelier-top-grid">
            <div className="atelier-corner-meta">
              <div>PEER TIME-BANK ATELIER</div>
              <div>Roll No. {APP_CONFIG.rollNumber}</div>
            </div>
            <div className="atelier-corner-meta" style={{ textAlign: 'right' }}>
              <div>{activeMember.name}</div>
              <div>
                {wallet.balance} CR · {activeCount}/{APP_CONFIG.maxActiveBookings} BOOKED
              </div>
            </div>
          </div>

          {/* Center Plaster Wall Focal Typography */}
          <div className="atelier-center">
            <h2 className="editorial-headline">
              Teach one hour.
              <br />
              <em>Learn one hour.</em>
            </h2>

            <p className="editorial-sub">
              Trade skills with peers in a fair, clash-free studio—where every booking locks escrow and every credit reconciles.
            </p>

            <div className="hero-cta-row">
              <a
                href="#catalog"
                className="btn btn-coral"
                style={{ textDecoration: 'none' }}
              >
                <span>Explore {state.offers.length} Sessions</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>

              <button
                type="button"
                className="navLabButton"
                onClick={() => onNavigateTab('mentor')}
              >
                <span>Publish an Offer</span>
                <span className="navLabButton__arrowWrapper" aria-hidden="true">
                  <span className="navLabButton__arrows">
                    <ArrowUpRight
                      size={11}
                      className="navLabButton__arrow navLabButton__arrow--default"
                    />
                    <ArrowUpRight
                      size={11}
                      className="navLabButton__arrow navLabButton__arrow--hover"
                    />
                  </span>
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Pedestal Hotspots + Guide Bubble */}
          <div className="atelier-bottom-bar">
            <button
              type="button"
              className="pedestal-callout"
              onClick={() => onNavigateTab('wallet')}
            >
              <div className="atelier-corner-meta">Left Pedestal · Escrow</div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: 2 }}>
                {wallet.balance} CR Available · Reconciled ✓
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                {wallet.escrowHeld} CR held in active bookings
              </div>
            </button>

            <div className="atelier-guide-bubble">
              <span className="guide-daisy" aria-hidden="true">
                <Sparkles size={12} />
              </span>
              <span>
                Switch demo members top-right to test both learner &amp; mentor sides.
              </span>
            </div>

            <button
              type="button"
              className="pedestal-callout"
              onClick={() => onNavigateTab('sessions')}
            >
              <div className="atelier-corner-meta">Right Pedestal · 2h Rule</div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: 2 }}>
                {activeCount} / {APP_CONFIG.maxActiveBookings} Active Sessions
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                100% refund ≥2h · 50% floor &lt;2h
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Seior "Rooted Rose" Editorial Spotlight Carousel */}
      <section className="spotlight-section" aria-label="Featured Skill Spotlight">
        <div className="spotlight-card">
          <div>
            <span className="tag coral">
              <Sparkles size={12} aria-hidden="true" /> Featured Peer Spotlight
            </span>
            <h2 className="spotlight-title">{currentSpotlight.title}</h2>
            <p className="spotlight-desc">
              {currentSpotlight.description}
            </p>

            <div className="carousel-controls">
              <button
                type="button"
                className="carousel-arrow"
                aria-label="Previous featured offer"
                onClick={() =>
                  setSpotlightIdx(
                    (prev) =>
                      (prev - 1 + spotlightOffers.length) % spotlightOffers.length
                  )
                }
              >
                <ArrowLeft size={16} aria-hidden="true" />
              </button>
              <span className="mono" style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                {spotlightIdx + 1} / {spotlightOffers.length}
              </span>
              <button
                type="button"
                className="carousel-arrow"
                aria-label="Next featured offer"
                onClick={() =>
                  setSpotlightIdx((prev) => (prev + 1) % spotlightOffers.length)
                }
              >
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div key={currentSpotlight.id} className="spotlight-preview-frame">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="offer-mentor-badge">
                <span className="mini-avatar">{spotlightMentor?.initials}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                    {spotlightMentor?.name}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                    {currentSpotlight.category} · {currentSpotlight.level}
                  </div>
                </div>
              </div>
              <span className="tag vault mono">{currentSpotlight.creditCost} CR</span>
            </div>

            <div className="next-slot-pill">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <Calendar size={14} aria-hidden="true" />
                {spotlightOpenSlots.length > 0
                  ? `Next open: ${formatDateTime(spotlightOpenSlots[0].startTime)}`
                  : 'Currently Fully Booked'}
              </span>
              <span className="mono" style={{ fontSize: '0.74rem' }}>
                {currentSpotlight.durationMinutes} min
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, fontSize: '0.86rem' }}>
                <Star size={15} fill="currentColor" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                {spotlightRating.average !== null
                  ? `${spotlightRating.average.toFixed(1)} (${spotlightRating.count} review${spotlightRating.count === 1 ? '' : 's'})`
                  : 'New peer offer'}
              </span>

              <button
                type="button"
                className="btn btn-coral btn-sm"
                onClick={() => onSelectOffer(currentSpotlight)}
              >
                <span>Inspect &amp; Book</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Reelmark v2 Warm Sage-Ivory Stage Below Carousel */}
      <div className="reelmark-stage">
        <div className="reelmark-intro">
          <span className="reelmark-pill">
            Zero-money peer exchange · 1–5 Time Credits
          </span>

          <div style={{ position: 'relative' }}>
            <svg
              className="doodle-slashes"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M7 19L12 5M14 19L19 5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>

            <h2 className="reelmark-headline">
              Captivating peer reels
              <br />
              for <em>snackable</em> learning
            </h2>

            <div className="doodle-note" aria-hidden="true">
              <span>Click any reel</span>
              <svg width="42" height="28" viewBox="0 0 42 28" fill="none">
                <path
                  d="M4 6C22 4 34 10 34 22M34 22L28 17M34 22L39 16"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <p className="reelmark-sub">
            Preview trending 30 and 60-minute sessions across {SKILL_CATEGORIES.length} disciplines. Every booking protects both sides with real-time escrow.
          </p>
        </div>

        {/* Reelmark Perspective Curved 5-Card Arc */}
        <div className="reel-arc-container" aria-label="Featured Skill Reels">
          <div className="reel-arc-grid">
            {state.offers.slice(0, 5).map((offer, idx) => {
              const mentorName = getMemberName(state, offer.mentorId);
              const openCount = getOfferOpenSlots(state, offer, now).length;
              const stats = getOfferRatingStats(state, offer.id);
              const isOwn = offer.mentorId === activeMember.id;

              return (
                <button
                  key={`reel-${offer.id}`}
                  type="button"
                  className={`reel-card tone-${idx}`}
                  onClick={() =>
                    isOwn
                      ? onBlockedClick('Blocked: You cannot book your own skill offer.')
                      : openCount === 0
                      ? onBlockedClick(`Blocked: "${offer.title}" is Fully Booked.`)
                      : onSelectOffer(offer)
                  }
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: idx === 2 ? '#B5D7F6' : '#236DB7',
                      }}
                    >
                      {offer.category}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: idx === 2 ? '#FFFFFF' : '#0A2140',
                      }}
                    >
                      {offer.creditCost} CR
                    </span>
                  </div>

                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '1.25rem',
                        fontWeight: 600,
                        lineHeight: 1.2,
                        color: idx === 2 ? '#FFFFFF' : '#0A2140',
                        marginBottom: 6,
                      }}
                    >
                      {offer.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: idx === 2 ? '#C9D5FF' : '#264770' }}>
                      {mentorName} · {offer.durationMinutes}m
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: idx === 2 ? '#FDE68A' : '#236DB7',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Star size={13} fill={stats.average !== null ? 'currentColor' : 'none'} aria-hidden="true" />
                      {stats.average !== null ? stats.average.toFixed(1) : 'New'}
                    </span>
                    <span className="reel-play-badge" aria-hidden="true">
                      <Play size={13} fill="currentColor" style={{ marginLeft: 1 }} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous Dual-Track Botanical Ticker */}
        <section className="marquee-band" aria-label="Live skill streams">
          <div className="marquee-track left">
            {marqueeRowOne.map((offer, i) => {
              const openCount = getOfferOpenSlots(state, offer, now).length;
              return (
                <button
                  key={`r1-${offer.id}-${i}`}
                  type="button"
                  className="marquee-chip-card"
                  onClick={() =>
                    offer.mentorId === activeMember.id
                      ? onBlockedClick('Blocked: You cannot book your own skill offer.')
                      : openCount === 0
                      ? onBlockedClick(`Blocked: "${offer.title}" is Fully Booked.`)
                      : onSelectOffer(offer)
                  }
                >
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0A2140' }}>
                      {offer.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#264770' }}>
                      {offer.category} · {getMemberName(state, offer.mentorId)}
                    </div>
                  </div>
                  <span className="tag mono" style={{ background: '#E4F0FB', color: '#0A2140', borderColor: 'transparent' }}>
                    {offer.creditCost} CR
                  </span>
                </button>
              );
            })}
          </div>

          <div className="marquee-track right">
            {marqueeRowTwo.map((offer, i) => {
              const openCount = getOfferOpenSlots(state, offer, now).length;
              return (
                <button
                  key={`r2-${offer.id}-${i}`}
                  type="button"
                  className="marquee-chip-card"
                  onClick={() =>
                    offer.mentorId === activeMember.id
                      ? onBlockedClick('Blocked: You cannot book your own skill offer.')
                      : openCount === 0
                      ? onBlockedClick(`Blocked: "${offer.title}" is Fully Booked.`)
                      : onSelectOffer(offer)
                  }
                >
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0A2140' }}>
                      {offer.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#264770' }}>
                      {offer.level} · {offer.durationMinutes} min
                    </div>
                  </div>
                  <span
                    className={`tag ${openCount === 0 ? 'error' : ''} mono`}
                    style={
                      openCount === 0
                        ? undefined
                        : { background: '#E4F0FB', color: '#236DB7', borderColor: 'transparent' }
                    }
                  >
                    {openCount === 0 ? 'Full' : `${openCount} open`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Minimal Gallery Filter & Catalog */}
        <section id="catalog" className="catalog-section">
          <div className="page-intro" style={{ marginBottom: 24 }}>
            <div>
              <h2 className="page-title">
                Peer <em>Skill</em> Sessions
              </h2>
            </div>
            {recommended.length > 0 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#264770' }}>
                  For you:
                </span>
                {recommended.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ borderColor: 'rgba(35, 109, 183, 0.2)', color: '#0A2140' }}
                    onClick={() => onSelectOffer(rec)}
                  >
                    <Sparkles size={13} style={{ color: '#236DB7' }} aria-hidden="true" />
                    <span>{rec.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Sleek Single-Pill Filter Bar + Quiet Category Rail */}
          <div className="minimal-filter-wrap">
            <div className="minimal-search-pill" role="search">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <Search size={15} aria-hidden="true" style={{ color: '#4C698E', flexShrink: 0 }} />
                <label htmlFor="market-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  Search skill or mentor
                </label>
                <input
                  id="market-search"
                  type="search"
                  className="pill-input"
                  placeholder="Search skill or mentor..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <span className="pill-divider" aria-hidden="true" />

              <div>
                <label htmlFor="filter-level" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  Filter by level
                </label>
                <select
                  id="filter-level"
                  className="pill-select"
                  value={levelFilter}
                  onChange={(e) => setLevelFilter(e.target.value)}
                >
                  <option value="ALL">All Levels</option>
                  {SKILL_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <span className="pill-divider" aria-hidden="true" />

              <div>
                <label htmlFor="sort-offers" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                  Sort offers
                </label>
                <select
                  id="sort-offers"
                  className="pill-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option value="rating_desc">Top Rated</option>
                  <option value="cost_asc">Credits: Low → High</option>
                  <option value="cost_desc">Credits: High → Low</option>
                </select>
              </div>

              {hasActiveFilters ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
                  Clear
                </button>
              ) : (
                <span className="mono" style={{ fontSize: '0.74rem', color: '#4C698E', paddingRight: 10 }}>
                  {filteredOffers.length}/{state.offers.length}
                </span>
              )}
            </div>

            <div className="category-pill-rail" role="group" aria-label="Category filter">
              <button
                type="button"
                className={`cat-tab ${categoryFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('ALL')}
              >
                All
              </button>
              {SKILL_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`cat-tab ${categoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredOffers.length === 0 ? (
            <div className="empty-state">
              <h3 className="offer-title">No matching skill offers</h3>
              <p style={{ margin: 0, color: '#264770', maxWidth: '46ch' }}>
                No offers matched your combined filters. Reset to browse all {state.offers.length} live sessions.
              </p>
              <button type="button" className="btn btn-stillmind-light" onClick={resetFilters}>
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="offers-grid">
              {filteredOffers.map((offer, idx) => {
                const mentor = getMemberById(state, offer.mentorId);
                const openSlots = getOfferOpenSlots(state, offer, now);
                const isFullyBooked = openSlots.length === 0;
                const isOwnOffer = offer.mentorId === activeMember.id;
                const ratingStats = getOfferRatingStats(state, offer.id);
                const themeIdx = idx % 6;

                return (
                  <article
                    key={offer.id}
                    className={`glass-offer-card stillmind-${themeIdx} ${isFullyBooked ? 'fully-booked' : ''}`}
                    style={{ animationDelay: `${Math.min(idx, 8) * 40}ms` }}
                  >
                    <div className="card-micro-top">
                      <span>
                        {offer.category} · {offer.level} · {offer.durationMinutes}m
                      </span>
                      <span
                        className="card-star-light"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}
                      >
                        <Star
                          size={13}
                          aria-hidden="true"
                          fill={ratingStats.average !== null ? 'currentColor' : 'none'}
                        />
                        {ratingStats.average !== null
                          ? `${ratingStats.average.toFixed(1)}`
                          : 'New'}
                      </span>
                    </div>

                    <div>
                      <h3 className="offer-title">{offer.title}</h3>
                      <p className="offer-mentor-line">
                        by {mentor?.name ?? 'Unknown'}
                        {isOwnOffer && (
                          <span style={{ fontWeight: 700, color: '#236DB7' }}>
                            {' '}· Your offer
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="offer-footer">
                      <span
                        className="card-slots-open"
                        style={{
                          color: isFullyBooked ? '#B8293D' : '#175494',
                        }}
                      >
                        {!isFullyBooked && <span className="slot-live-dot" aria-hidden="true" />}
                        {isFullyBooked
                          ? 'Fully Booked'
                          : `${openSlots.length} open slot${openSlots.length === 1 ? '' : 's'}`}
                      </span>

                      {isFullyBooked ? (
                        <button
                          type="button"
                          className="btn btn-guarded btn-sm"
                          aria-disabled="true"
                          onClick={() =>
                            onBlockedClick(
                              `Blocked: "${offer.title}" is Fully Booked and has no open future time slots.`
                            )
                          }
                        >
                          <Lock size={12} aria-hidden="true" />
                          <span>Fully Booked</span>
                        </button>
                      ) : isOwnOffer ? (
                        <button
                          type="button"
                          className="btn btn-guarded btn-sm"
                          aria-disabled="true"
                          onClick={() =>
                            onBlockedClick(
                              'Blocked: You cannot book your own skill offer.'
                            )
                          }
                        >
                          <Lock size={12} aria-hidden="true" />
                          <span>Own Offer</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-stillmind-light btn-sm"
                          onClick={() => onSelectOffer(offer)}
                        >
                          <span className="mono">{offer.creditCost} CR</span>
                          <span>· Book</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
