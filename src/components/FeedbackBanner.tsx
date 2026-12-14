import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { ActiveTab } from './AppHeader';

export interface FeedbackState {
  kind: 'success' | 'error' | 'warning';
  message: string;
  actionTab?: ActiveTab;
  actionLabel?: string;
}

interface FeedbackBannerProps {
  feedback: FeedbackState | null;
  onDismiss: () => void;
  onNavigate?: (tab: ActiveTab) => void;
}

export function FeedbackBanner({
  feedback,
  onDismiss,
  onNavigate,
}: FeedbackBannerProps) {
  if (!feedback) return null;

  const isError = feedback.kind === 'error';

  return (
    <div
      className={`feedback-banner ${feedback.kind}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div className="feedback-body">
        {isError ? (
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        ) : (
          <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <span>{feedback.message}</span>
      </div>

      <div className="feedback-actions">
        {feedback.actionTab && feedback.actionLabel && onNavigate && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onNavigate(feedback.actionTab!)}
          >
            {feedback.actionLabel}
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
