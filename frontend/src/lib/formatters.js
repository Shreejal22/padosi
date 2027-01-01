export function formatRupees(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? `₹${rounded}` : `₹${rounded.toFixed(2)}`;
}

export function formatDistance(meters) {
  if (meters === null || meters === undefined) return '';
  if (meters < 25) return 'Right in your building';
  return `${Math.round(meters)} m away`;
}

export function formatTimeLeft(expiresAt, status) {
  if (status === 'DELIVERED') return 'Completed';
  if (status === 'ORDERED') return 'On the way';
  if (status === 'LOCKED') return 'Ready to order';
  if (status === 'CANCELLED') return 'Cancelled';
  if (status === 'EXPIRED') return 'Ended';

  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Closing soon';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Under 1 min left';
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m left` : `${hrs}h left`;
}

export function formatTimeAgo(timestamp) {
  if (!timestamp) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function distanceMetersBetween(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function relativePositionOnCircle(centerLat, centerLng, targetLat, targetLng, maxRadiusMeters) {
  const dLatMeters = (targetLat - centerLat) * 111320;
  const dLngMeters = (targetLng - centerLng) * 111320 * Math.cos((centerLat * Math.PI) / 180);
  const dist = Math.hypot(dLatMeters, dLngMeters);
  if (dist < 1) {
    return { xPct: 50, yPct: 50, dist: 0 };
  }
  const capped = Math.min(dist, maxRadiusMeters * 0.92);
  const scale = (capped / maxRadiusMeters) * 42; // 42% of box radius leaves breathing room
  const angle = Math.atan2(dLatMeters, dLngMeters);
  return {
    xPct: 50 + Math.cos(angle) * scale,
    yPct: 50 - Math.sin(angle) * scale,
    dist: Math.round(dist),
  };
}

export function formatSplitReceipt(poll) {
  const lines = [
    `Padosi Group Order — ${poll.platformDisplayName}`,
    `${poll.title} (Pickup: ${poll.pickupSpot})`,
    `Basket total: ${formatRupees(poll.feeBreakdown.totalCartAmount)} | Shared fees: ${formatRupees(poll.feeBreakdown.totalPoolFees)}`,
    '',
  ];
  for (const p of poll.participants) {
    const statusTag = p.settled ? ' [Paid]' : '';
    lines.push(
      `• ${p.fullName} (${p.dropNote || p.apartmentLabel}): Items ${formatRupees(p.cartSubtotal)} + Fee ${formatRupees(p.feeShare)} = ${formatRupees(p.netTotal)}${statusTag}`
    );
  }
  lines.push('');
  lines.push(`Total fees saved together: ${formatRupees(poll.feeBreakdown.totalEstimatedSavings)}`);
  return lines.join('\n');
}
