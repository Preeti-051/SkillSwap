export function formatDateTime(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(epochMs));
}

export function formatTimeOnly(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(epochMs));
}

export function formatTimeRange(startMs: number, endMs: number): string {
  return `${formatDateTime(startMs)} – ${formatTimeOnly(endMs)}`;
}

export function formatRelativeCountdown(targetMs: number, now = Date.now()): string {
  const diffMs = targetMs - now;
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;

  const span =
    hours > 0
      ? mins > 0
        ? `${hours}h ${mins}m`
        : `${hours}h`
      : `${mins}m`;

  if (diffMs >= 0) {
    return `Starts in ${span}`;
  }
  return `Started ${span} ago`;
}

export function toLocalDateTimeInputValue(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const min = pad(date.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}
