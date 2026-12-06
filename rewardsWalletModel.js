export function getMembershipLabel(value) {
  return { standard: 'Standard', vip: 'VIP', exclusive: 'Exclusive' }[String(value || '').toLowerCase()] || 'Standard';
}

export function formatRewardsCardNumber(value) {
  const match = String(value || '').match(/^ISLE-(\d{16})$/);
  return match ? `ISLE ${match[1].match(/.{4}/g).join(' ')}` : '—';
}

export function getRewardProgress(offers, balance) {
  const available = Math.max(0, Number(balance) || 0);
  const sorted = (offers || []).filter((offer) => Number(offer.points_cost) > 0)
    .slice().sort((a, b) => a.points_cost - b.points_cost);
  const next = sorted.find((offer) => offer.points_cost > available) || sorted[0];
  if (!next) return null;
  const target = Number(next.points_cost);
  return { offer: next, current: available, target, remaining: Math.max(0, target - available), percent: Math.min(100, available / target * 100) };
}

export function getTierProgress(membership, earned) {
  const target = Number(membership?.next_tier_points);
  if (!membership?.next_tier || !Number.isFinite(target) || target <= 0) return null;
  const current = Math.max(0, Number(earned) || 0);
  return { label: getMembershipLabel(membership.next_tier), current, target, remaining: Math.max(0, target - current), percent: Math.min(100, current / target * 100) };
}

export function safeOperatorLogo(value) {
  if (typeof value !== 'string') return '';
  if (/^\/(?!\/)/.test(value)) return value;
  try { return new URL(value).protocol === 'https:' ? value : ''; } catch { return ''; }
}
