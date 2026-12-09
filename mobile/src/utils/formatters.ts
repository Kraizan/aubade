export function formatDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec ?? 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function formatAgo(iso?: string | null): string {
  if (!iso) return 'Tap or hold to send';
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function formatExpiresIn(expiresAt?: string, createdAt?: string): string {
  const exp = expiresAt
    ? new Date(expiresAt).getTime()
    : createdAt
      ? new Date(createdAt).getTime() + 86400000
      : Date.now() + 86400000;
  const hrs = Math.max(1, Math.ceil((exp - Date.now()) / 3600000));
  return `${hrs}h left`;
}
