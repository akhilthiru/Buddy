/**
 * Shared presence UI and formatting helpers.
 * Kept self-contained without inline TypeScript syntax inside function bodies so `.toString()`
 * can be safely embedded into the browser client script as a single source of truth.
 */

export function renderStatusDot(isOnline: any, extraClass?: any): string {
  const stateCls = isOnline ? 'is-online' : 'is-offline';
  const cls = extraClass ? ('status-dot ' + stateCls + ' ' + extraClass) : ('status-dot ' + stateCls);
  const label = isOnline ? 'Online' : 'Offline';
  return '<span class="' + cls + '" aria-label="' + label + '"></span>';
}

export function formatLastOnline(isOnline: any, lastSeenAt?: any, nowMs?: any): string {
  if (isOnline) return '';
  if (!lastSeenAt) return '';
  const ts = typeof lastSeenAt === 'number' ? lastSeenAt : new Date(lastSeenAt).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return '';
  const refMs = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  const diffMs = Math.max(0, refMs - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + ' min ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + ' hr ago';
  const days = Math.floor(hrs / 24);
  return days + (days === 1 ? ' day ago' : ' days ago');
}

