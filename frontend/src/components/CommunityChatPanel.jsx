import { useState } from 'react';
import { MapPin, MessageSquarePlus, Send, ShoppingBag, Sparkles, Users } from 'lucide-react';
import { padosiApi } from '../lib/api';
import { PLATFORM_STYLES } from '../lib/constants';
import { formatDistance, formatRupees, formatTimeAgo } from '../lib/formatters';

export default function CommunityChatPanel({
  messages,
  loading,
  radiusMeters,
  user,
  platforms,
  onMessagePosted,
  onOpenPoll,
  onRequireAuth,
}) {
  const [text, setText] = useState('');
  const [attachOrder, setAttachOrder] = useState(false);
  const [platform, setPlatform] = useState(platforms[0]?.platform || 'BLINKIT');
  const [title, setTitle] = useState('');
  const [pickupSpot, setPickupSpot] = useState(user?.apartmentLabel || '');
  const [hostUpiId, setHostUpiId] = useState(user?.defaultUpiId || '');
  const [orderRadius, setOrderRadius] = useState(Math.min(300, Math.max(10, radiusMeters)));
  const [feeSplitStrategy, setFeeSplitStrategy] = useState('PROPORTIONAL');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleToggleAttach = () => {
    const next = !attachOrder;
    setAttachOrder(next);
    if (next && !pickupSpot && user?.apartmentLabel) {
      setPickupSpot(user.apartmentLabel);
    }
    if (next && !hostUpiId && user?.defaultUpiId) {
      setHostUpiId(user.defaultUpiId);
    }
    if (next) {
      setOrderRadius(Math.min(500, Math.max(10, radiusMeters)));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!text.trim()) return;
    if (attachOrder && (title.trim().length < 3 || !pickupSpot.trim())) {
      setError('Give your order a short title and tell neighbours which room/flat to collect from.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        message: text.trim(),
        ...(attachOrder
          ? {
              newPoll: {
                title: title.trim(),
                platform,
                pickupSpot: pickupSpot.trim(),
                radiusMeters: Number(orderRadius) || 250,
                feeSplitStrategy,
                durationMinutes: 25,
                hostUpiId: hostUpiId.trim() || null,
                hostUpiName: user.fullName,
              },
            }
          : {}),
      };
      const created = await padosiApi.postCommunityMessage(payload);
      setText('');
      setTitle('');
      setAttachOrder(false);
      onMessagePosted(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Live chat feed */}
      <div className="flex flex-col rounded-3xl border border-amber-200/90 bg-white shadow-xs lg:col-span-8">
        <div className="border-b border-amber-100 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-stone-900">
                Neighbourhood Order Chat
              </h2>
              <p className="text-xs text-stone-500">
                Tell neighbours within {radiusMeters} m when you are ordering so they can request items and collect from your room/flat.
              </p>
            </div>
            <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-stone-900">
              Within {radiusMeters} m
            </span>
          </div>
        </div>

        <div className="max-h-[520px] flex-1 space-y-3 overflow-y-auto p-5 sm:p-6">
          {loading && messages.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-amber-50" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/40 p-8 text-center">
              <Users className="mx-auto h-8 w-8 text-amber-400" />
              <p className="mt-2 text-sm font-semibold text-stone-700">
                No messages within {radiusMeters} m yet
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Say hello or let neighbours know if you are about to place a quick grocery order!
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = user && msg.userId === user.id;
              const linked = msg.linkedPoll;
              const style = linked ? PLATFORM_STYLES[linked.platform] || PLATFORM_STYLES.BLINKIT : null;

              return (
                <div
                  key={msg.id}
                  className={`rounded-2xl border p-4 transition ${
                    isMe
                      ? 'border-amber-300 bg-amber-50/70'
                      : 'border-stone-200/80 bg-[#FFFDF5]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-stone-900">{msg.authorName}</span>
                      <span className="rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700">
                        {msg.apartmentLabel}
                      </span>
                      {msg.distanceMeters != null && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                          <MapPin className="h-3 w-3 text-amber-600" />
                          {formatDistance(msg.distanceMeters)}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-stone-400">{formatTimeAgo(msg.createdAt)}</span>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-stone-800">{msg.message}</p>

                  {linked && (
                    <div className="mt-3 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-white p-3.5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${style.badgeBg}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                            {linked.platformDisplayName}
                          </span>
                          <span className="truncate text-xs font-bold text-stone-900">{linked.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          Collect from <strong className="text-stone-800">{linked.pickupSpot}</strong> ·{' '}
                          {formatRupees(linked.feeBreakdown.totalCartAmount)} of{' '}
                          {formatRupees(linked.feeBreakdown.minOrderThreshold)} · {linked.participantCount}{' '}
                          {linked.participantCount === 1 ? 'person' : 'people'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenPoll(linked.id)}
                        className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300"
                      >
                        Join &amp; request items
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Composer to post message or announce an order */}
      <div className="lg:col-span-4">
        <div className="sticky top-24 rounded-3xl border border-amber-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-4 w-4 text-amber-700" />
            <h3 className="text-sm font-bold text-stone-900">Message your neighbourhood</h3>
          </div>
          <p className="mt-1 text-xs text-stone-500">
            Going to place an order? Post here so anyone nearby can ask you to add their items and walk over to collect.
          </p>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <textarea
              rows={3}
              maxLength={400}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. Ordering on Blinkit in 15 mins from Room 204! Tell me what to add if you want to split delivery fees."
              className="w-full rounded-2xl border border-stone-200 p-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/50 px-3.5 py-2.5 text-xs font-semibold text-stone-900">
              <span className="inline-flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-amber-700" />
                Attach a live group order
              </span>
              <input
                type="checkbox"
                checked={attachOrder}
                onChange={handleToggleAttach}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {attachOrder && (
              <div className="space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/60 p-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">Store</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold outline-none"
                  >
                    {platforms.map((p) => (
                      <option key={p.platform} value={p.platform}>
                        {p.displayName} (free delivery at {formatRupees(p.defaultMinThreshold)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">Order title</label>
                  <input
                    type="text"
                    required={attachOrder}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Quick Snacks & Milk"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                    Where neighbours collect from you
                  </label>
                  <input
                    type="text"
                    required={attachOrder}
                    value={pickupSpot}
                    onChange={(e) => setPickupSpot(e.target.value)}
                    placeholder="e.g. Room 204 · RV Coliving PG"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                    Your UPI ID or phone number
                  </label>
                  <input
                    type="text"
                    value={hostUpiId}
                    onChange={(e) => setHostUpiId(e.target.value)}
                    placeholder="e.g. 9845012345@ybl"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                      Radius ({orderRadius} m)
                    </label>
                    <select
                      value={orderRadius}
                      onChange={(e) => setOrderRadius(Number(e.target.value))}
                      className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none"
                    >
                      <option value={10}>10 m (Next door)</option>
                      <option value={50}>50 m (Same PG/building)</option>
                      <option value={150}>150 m</option>
                      <option value={250}>250 m</option>
                      <option value={300}>300 m</option>
                      <option value={500}>500 m</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-stone-700">Fee split</label>
                    <select
                      value={feeSplitStrategy}
                      onChange={(e) => setFeeSplitStrategy(e.target.value)}
                      className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs outline-none"
                    >
                      <option value="PROPORTIONAL">By basket size</option>
                      <option value="EQUAL">Split equally</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {user
                ? submitting
                  ? 'Posting...'
                  : attachOrder
                  ? 'Post & start group order'
                  : 'Send to neighbours'
                : 'Sign in to post'}
            </button>
          </form>

          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-stone-800">
            <p className="inline-flex items-center gap-1 font-bold">
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              How group ordering works
            </p>
            <p className="mt-1 leading-relaxed">
              Neighbours tell the host what products to add, the host adds them to their app cart, neighbours pay the host via UPI QR, and everyone collects from the host&apos;s room!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
