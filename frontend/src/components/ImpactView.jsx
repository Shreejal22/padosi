import { CheckCircle2, Clock, PiggyBank, ShoppingBag, Sparkles } from 'lucide-react';
import { PLATFORM_STYLES } from '../lib/constants';
import { formatRupees } from '../lib/formatters';

export default function ImpactView({ metrics, loading }) {
  if (loading && !metrics) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-white p-10 text-center text-sm text-stone-500">
        Loading neighbourhood savings...
      </div>
    );
  }

  if (!metrics) {
    return null;
  }

  const avgMinutes =
    metrics.avgTimeToThresholdSeconds != null
      ? `${Math.max(1, Math.round(metrics.avgTimeToThresholdSeconds / 60))} mins`
      : '—';

  return (
    <div className="space-y-6">
      {/* Primary Goal Hero */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-3xl border border-amber-300 bg-gradient-to-br from-amber-400 via-yellow-400 to-amber-300 p-7 text-stone-950 shadow-sm lg:col-span-7">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-900/10 px-3 py-1 text-xs font-bold text-stone-950">
              <Sparkles className="h-3.5 w-3.5" />
              Neighbourhood Goal Tracker
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {metrics.thresholdConversionRatePct}% of group orders reached the free-delivery minimum
            </h2>
            <p className="mt-2 max-w-xl text-sm text-stone-900/85">
              Out of {metrics.totalPollsStarted} group orders started by neighbours,{' '}
              {metrics.pollsReachedThreshold} cleared the minimum basket together to unlock waived delivery and
              small-cart fees.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-white/60 p-3.5">
              <p className="text-xs font-medium text-stone-700">Orders unlocked</p>
              <p className="mt-1 text-2xl font-bold text-stone-950">
                {metrics.pollsReachedThreshold} / {metrics.totalPollsStarted}
              </p>
            </div>
            <div className="rounded-2xl bg-white/60 p-3.5">
              <p className="text-xs font-medium text-stone-700">Finished orders unlocked</p>
              <p className="mt-1 text-2xl font-bold text-stone-950">{metrics.resolvedConversionRatePct}%</p>
            </div>
            <div className="col-span-2 rounded-2xl bg-white/60 p-3.5 sm:col-span-1">
              <p className="text-xs font-medium text-stone-700">Avg. time to goal</p>
              <p className="mt-1 text-2xl font-bold text-stone-950">{avgMinutes}</p>
            </div>
          </div>
        </div>

        {/* Supporting Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <div className="flex items-center gap-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-xs">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
              <PiggyBank className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-500">Total delivery fees saved together</p>
              <p className="mt-0.5 font-display text-2xl font-bold text-stone-900">
                {formatRupees(metrics.totalEstimatedFeesSaved)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-xs">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-yellow-100 text-amber-900">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-500">Total groceries pooled by neighbours</p>
              <p className="mt-0.5 font-display text-2xl font-bold text-stone-900">
                {formatRupees(metrics.totalPooledGmv)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-3xl border border-amber-200 bg-white p-5 shadow-xs sm:col-span-2 lg:col-span-1">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-stone-900 text-amber-300">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-500">Live group orders open right now</p>
              <p className="mt-0.5 font-display text-2xl font-bold text-stone-900">
                {metrics.activePollsCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Store Breakdown */}
      <div className="rounded-3xl border border-amber-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-stone-900">Goal success by grocery store</h3>
            <p className="text-xs text-stone-500">
              How often neighbours reach the minimum basket on each quick-delivery app
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.platformBreakdown.map((stat) => {
            const style = PLATFORM_STYLES[stat.platform] || PLATFORM_STYLES.BLINKIT;
            return (
              <div
                key={stat.platform}
                className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-900">
                    <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                    {stat.platformDisplayName}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-amber-600" />
                </div>

                <p className="mt-3 text-2xl font-bold text-stone-900">{stat.conversionRatePct}%</p>
                <p className="text-xs text-stone-500">
                  {stat.thresholdReachedPolls} of {stat.startedPolls} orders hit goal
                </p>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-amber-100">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(stat.startedPolls > 0 ? 6 : 0, stat.conversionRatePct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
