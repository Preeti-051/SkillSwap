import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CalendarCheck,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import type { Member } from '../domain/types';

export type ActiveTab = 'marketplace' | 'wallet' | 'sessions' | 'mentor';

interface AppHeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  members: Member[];
  activeMember: Member;
  activeBalance: number;
  activeBookingsCount: number;
  completableMentorCount: number;
  balancePulse: boolean;
  onSwitchMember: (memberId: string) => void;
  onResetDemo: () => void;
}

export function AppHeader({
  activeTab,
  onSelectTab,
  members,
  activeMember,
  activeBalance,
  activeBookingsCount,
  completableMentorCount,
  balancePulse,
  onSwitchMember,
  onResetDemo,
}: AppHeaderProps) {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    badge?: string | number;
    icon: typeof BookOpen;
  }> = [
    {
      id: 'marketplace',
      label: 'Marketplace',
      mobileLabel: 'Explore',
      icon: BookOpen,
    },
    {
      id: 'wallet',
      label: 'Wallet',
      mobileLabel: 'Wallet',
      badge: `${activeBalance} CR`,
      icon: Wallet,
    },
    {
      id: 'sessions',
      label: 'My Sessions',
      mobileLabel: 'Sessions',
      badge: `${activeBookingsCount}/${APP_CONFIG.maxActiveBookings}`,
      icon: CalendarCheck,
    },
    {
      id: 'mentor',
      label: 'Mentor Desk',
      mobileLabel: 'Mentor',
      badge: completableMentorCount > 0 ? completableMentorCount : undefined,
      icon: Briefcase,
    },
  ];

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-cluster">
            <h1 className="brand-title">
              {APP_CONFIG.appName}
              <span className="brand-dot">.</span>
            </h1>
            <span className="roll-meta" aria-label="Student Roll Number">
              Roll No. {APP_CONFIG.rollNumber}
            </span>
          </div>

          {/* Borderless Kinetic navLabButton Links (Léo Parpeix Style) */}
          <nav className="nav-lab-links" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className="navLabButton"
                aria-current={activeTab === item.id ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="nav-sub-count">{item.badge}</span>
                )}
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
            ))}
          </nav>

          <div className="member-controls">
            <div className="member-switcher-box">
              <span className="member-avatar" aria-hidden="true">
                {activeMember.initials}
              </span>
              <label
                htmlFor="member-switcher"
                style={{
                  position: 'absolute',
                  width: 1,
                  height: 1,
                  overflow: 'hidden',
                  clip: 'rect(0 0 0 0)',
                }}
              >
                Switch demo member
              </label>
              <select
                id="member-switcher"
                className="member-select"
                value={activeMember.id}
                onChange={(e) => onSwitchMember(e.target.value)}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <span
                className={`member-balance-inline ${balancePulse ? 'pulse' : ''}`}
                title="Available Credits"
              >
                {activeBalance} CR
              </span>
            </div>

            <button
              type="button"
              className="menuButton"
              onClick={onResetDemo}
              title="Reset Demo Data"
              aria-label="Reset Demo Data"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span className="menuButton__curtain" aria-hidden="true">
                <RotateCcw size={15} />
              </span>
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className="mobile-tab"
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
