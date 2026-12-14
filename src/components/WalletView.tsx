import { CheckCircle2, Download, ShieldCheck, TrendingUp, Lock } from 'lucide-react';
import {
  formatWalletCsv,
  getMemberWallet,
  getPlatformAudit,
} from '../domain/engine';
import { formatDateTime } from '../domain/formatters';
import type { SkillSwapState } from '../domain/types';

interface WalletViewProps {
  state: SkillSwapState;
  onGoToMarketplace: () => void;
}

export function WalletView({ state, onGoToMarketplace }: WalletViewProps) {
  const activeMember = state.members.find((m) => m.id === state.activeMemberId)!;
  const wallet = getMemberWallet(state, activeMember.id);
  const platformAudit = getPlatformAudit(state);

  const handleExportCsv = () => {
    const csv = formatWalletCsv(state, activeMember.id);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillswap-ledger-${activeMember.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Credit Wallet and Ledger">
      {/* Bento Grid: Iridescent Vault + Stacked Escrow & Conservation Tiles */}
      <div className="wallet-bento">
        <div className="vault-hero">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span className="tag" style={{ background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }}>
                {activeMember.name} · Vault
              </span>
              <span className="tag mist">
                <CheckCircle2 size={12} aria-hidden="true" />
                {wallet.reconciled ? 'Ledger Reconciled' : 'Check Drift'}
              </span>
            </div>

            <div className="vault-figure">
              <span>{wallet.balance}</span>
              <span className="mono vault-credit-label">
                CREDITS AVAILABLE
              </span>
            </div>
          </div>

          <div
            style={{
              paddingTop: 18,
              borderTop: '1px solid rgba(255,255,255,0.14)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div className="mono vault-equation">
              {wallet.startingCredits} Start + ({wallet.ledgerSum >= 0 ? `+${wallet.ledgerSum}` : wallet.ledgerSum} Ledger) = {wallet.balance} CR
            </div>
            <button
              type="button"
              className="btn btn-vault-ghost btn-sm"
              onClick={handleExportCsv}
            >
              <Download size={14} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="bento-side-stack">
          <div className="bento-glass-stat">
            <div>
              <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lock size={13} aria-hidden="true" /> Held in Escrow
              </div>
              <div className="display-serif" style={{ fontSize: '2rem', fontWeight: 500, marginTop: 4 }}>
                {wallet.escrowHeld} CR
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Releases to mentors after session start
              </div>
            </div>
            <span className="tag coral mono">ACTIVE ESCROW</span>
          </div>

          <div className="bento-glass-stat">
            <div>
              <div className="field-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={13} aria-hidden="true" /> Mentor Earnings &amp; Pool Audit
              </div>
              <div className="display-serif" style={{ fontSize: '2rem', fontWeight: 500, marginTop: 4 }}>
                +{wallet.totalEarned} CR
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                {wallet.totalRefunded} CR refunded · Global {platformAudit.totalIssuedCredits} CR pool{' '}
                {platformAudit.conserved ? '100% conserved ✓' : 'check'}
              </div>
            </div>
            <span className="tag mist mono">
              <ShieldCheck size={13} aria-hidden="true" /> AUDITED
            </span>
          </div>
        </div>
      </div>

      {/* Glass Ledger Table */}
      <div className="panel-card">
        <div className="panel-header">
          <div>
            <h3 className="offer-title" style={{ margin: 0 }}>
              Complete Transaction Ledger
            </h3>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              Immutable chronological record of every booking, refund, and mentor earning.
            </div>
          </div>
          <span className="tag mono">{wallet.entries.length} entries</span>
        </div>

        {wallet.entries.length === 0 ? (
          <div className="empty-state" style={{ border: 'none', borderRadius: 0 }}>
            <h4 className="offer-title">No ledger movements yet</h4>
            <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
              {activeMember.name} still holds all {wallet.startingCredits} starting credits.
            </p>
            <button type="button" className="btn btn-coral" onClick={onGoToMarketplace}>
              Browse Marketplace
            </button>
          </div>
        ) : (
          <>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Type</th>
                  <th>Session &amp; Booking ID</th>
                  <th>Counterparty</th>
                  <th className="num">Amount</th>
                  <th className="num">Running Balance</th>
                </tr>
              </thead>
              <tbody>
                {wallet.entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      {formatDateTime(entry.createdAt)}
                    </td>
                    <td>
                      <span
                        className={`tag ${
                          entry.type === 'booking'
                            ? 'error'
                            : entry.type === 'refund'
                            ? 'warn'
                            : 'mist'
                        }`}
                        style={{ textTransform: 'uppercase', fontSize: '0.7rem' }}
                      >
                        {entry.type}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{entry.sessionTitle}</div>
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                        {entry.bookingId} · {entry.id}
                      </div>
                    </td>
                    <td>{entry.counterpartyName}</td>
                    <td
                      className={`num mono ${
                        entry.amount >= 0 ? 'amount-pos' : 'amount-neg'
                      }`}
                    >
                      {entry.amount > 0 ? `+${entry.amount}` : entry.amount} CR
                    </td>
                    <td className="num mono" style={{ fontWeight: 700 }}>
                      {entry.runningBalance} CR
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ledger-mobile-list">
              {wallet.entries.map((entry) => (
                <div key={entry.id} className="ledger-mobile-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span
                      className={`tag ${
                        entry.type === 'booking'
                          ? 'error'
                          : entry.type === 'refund'
                          ? 'warn'
                          : 'mist'
                      }`}
                      style={{ textTransform: 'uppercase', fontSize: '0.68rem' }}
                    >
                      {entry.type}
                    </span>
                    <span className={`mono ${entry.amount >= 0 ? 'amount-pos' : 'amount-neg'}`}>
                      {entry.amount > 0 ? `+${entry.amount}` : entry.amount} CR
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    {entry.sessionTitle}
                  </div>
                  <div
                    className="mono"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.75rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <span>
                      {entry.bookingId} · {entry.counterpartyName}
                    </span>
                    <span>Bal: {entry.runningBalance} CR</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
