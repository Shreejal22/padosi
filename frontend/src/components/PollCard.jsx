import { Clock, MapPin, Users, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { PLATFORM_STYLES, STATUS_META } from '../lib/constants';
import { formatDistance, formatRupees, formatTimeLeft } from '../lib/formatters';

export default function PollCard({ poll, currentUserId, onSelect }) {
  const platformStyle = PLATFORM_STYLES[poll.platform] || PLATFORM_STYLES.BLINKIT;
  const statusMeta = STATUS_META[poll.status] || STATUS_META.OPEN;
  const breakdown = poll.feeBreakdown;
  const isMember = currentUserId && poll.participants.some((p) => p.userId === currentUserId);
  const myParticipant = currentUserId && poll.participants.find((p) => p.userId === currentUserId);
  const timeLabel = formatTimeLeft(poll.expiresAt, poll.status);

  return (
    <div
      onClick={() => onSelect(poll.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(poll.id);
        }
      }}
      className="group flex cursor-pointer flex-col justify-between rounded-3xl border border-amber-200/80 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${platformStyle.badgeBg}`}
            >
              <span className={`h-2 w-2 rounded-full ${platformStyle.dot}`} />
              {poll.platformDisplayName}
            </span>
            {isMember && (
              <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                Joined
              </span>
            )}
          </div>

          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.pill}`}>
            {statusMeta.label}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold tracking-tight text-stone-900 group-hover:text-amber-800">
          {poll.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-amber-600" />
            {poll.distanceMeters != null ? formatDistance(poll.distanceMeters) : poll.neighbourhoodName}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            {timeLabel}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-stone-500" />
            {poll.participantCount} {poll.participantCount === 1 ? 'neighbour' : 'neighbours'}
          </span>
        </div>

        <p className="mt-2 text-xs text-stone-600">
          Collect from <span className="font-semibold text-stone-800">{poll.pickupSpot}</span> · Hosted by{' '}
          <span className="font-semibold text-stone-800">{poll.creatorName.split(' ')[0]}</span>
        </p>

        {/* Basket goal meter */}
        <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50/50 p-3.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-bold text-stone-900">
              {formatRupees(breakdown.totalCartAmount)}{' '}
              <span className="font-normal text-stone-500">
                of {formatRupees(breakdown.minOrderThreshold)} goal
              </span>
            </span>
            <span
              className={`font-bold ${
                breakdown.thresholdReached ? 'text-amber-800' : 'text-amber-700'
              }`}
            >
              {breakdown.thresholdReached
                ? 'Free delivery unlocked!'
                : `${formatRupees(breakdown.amountRemainingToThreshold)} to go`}
            </span>
          </div>

          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                breakdown.thresholdReached ? 'bg-amber-500' : 'bg-yellow-400'
              }`}
              style={{ width: `${Math.min(100, Math.max(4, breakdown.thresholdProgressPct))}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3.5">
        <div className="text-xs">
          {myParticipant && myParticipant.cartSubtotal > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />
              You save {formatRupees(myParticipant.estimatedSavings)} in fees
            </span>
          ) : breakdown.totalEstimatedSavings > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {formatRupees(breakdown.totalEstimatedSavings)} saved by neighbours
            </span>
          ) : (
            <span className="text-stone-500">
              Shared fees: {formatRupees(breakdown.totalPoolFees)} total
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-900 transition group-hover:translate-x-0.5">
          {isMember ? 'Open basket' : 'Join & request'}
          <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
        </span>
      </div>
    </div>
  );
}
