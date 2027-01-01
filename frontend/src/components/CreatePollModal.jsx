import { useState } from 'react';
import { X, ShoppingBag, QrCode, Upload } from 'lucide-react';
import { padosiApi } from '../lib/api';
import { PLATFORM_STYLES } from '../lib/constants';
import { formatRupees } from '../lib/formatters';

export default function CreatePollModal({ platforms, user, onClose, onCreated }) {
  const defaultPlatform = platforms[0]?.platform || 'BLINKIT';
  const [platform, setPlatform] = useState(defaultPlatform);
  const [title, setTitle] = useState('');
  const [pickupSpot, setPickupSpot] = useState(user?.apartmentLabel || 'Room 204 · RV Coliving PG');
  const [radiusMeters, setRadiusMeters] = useState(250);
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [feeSplitStrategy, setFeeSplitStrategy] = useState('PROPORTIONAL');
  const [hostUpiId, setHostUpiId] = useState(user?.defaultUpiId || '');
  const [hostUpiName, setHostUpiName] = useState(user?.fullName || '');
  const [hostQrImageUrl, setHostQrImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const selectedMeta = platforms.find((p) => p.platform === platform);

  const handleQrUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 90000) {
      setError('Please choose a QR image smaller than 90 KB, or just enter your UPI ID to auto-generate a QR.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHostQrImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const created = await padosiApi.createPoll({
        title,
        platform,
        pickupSpot,
        radiusMeters,
        durationMinutes,
        feeSplitStrategy,
        hostUpiId: hostUpiId.trim() || null,
        hostUpiName: hostUpiName.trim() || null,
        hostQrImageUrl: hostQrImageUrl.trim() || null,
      });
      onCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-stone-400 transition hover:bg-amber-50 hover:text-stone-700"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-300 text-stone-950">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-stone-900">Start a group order</h2>
            <p className="text-xs text-stone-500">
              Neighbours request items for you to add, then pay via UPI &amp; collect from your room/flat.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">Which store?</label>
            <div className="grid grid-cols-2 gap-2">
              {platforms.map((p) => {
                const style = PLATFORM_STYLES[p.platform] || PLATFORM_STYLES.BLINKIT;
                const active = platform === p.platform;
                return (
                  <button
                    key={p.platform}
                    type="button"
                    onClick={() => setPlatform(p.platform)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-500 bg-amber-100/70 ring-1 ring-amber-500'
                        : 'border-stone-200 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                      <span className="text-sm font-bold text-stone-900">{p.displayName}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Free delivery at {formatRupees(p.defaultMinThreshold)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedMeta && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-stone-800">
              Once the shared basket hits{' '}
              <span className="font-bold">{formatRupees(selectedMeta.defaultMinThreshold)}</span>, the{' '}
              {formatRupees(selectedMeta.defaultBaseDeliveryFee)} delivery fee and{' '}
              {formatRupees(selectedMeta.defaultSmallCartFee)} small basket fee drop to ₹0—only the{' '}
              {formatRupees(selectedMeta.defaultPlatformFee)} handling fee is shared.
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Give your order a friendly title
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Late Night Chai, Milk & Maggi"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Where will neighbours walk over to collect from you?
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={pickupSpot}
              onChange={(e) => setPickupSpot(e.target.value)}
              placeholder="e.g. Room 204 · RV Coliving PG"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Neighbourhood circle</label>
              <select
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500"
              >
                <option value={10}>Within 10 m (Same floor / next door)</option>
                <option value={25}>Within 25 m</option>
                <option value={50}>Within 50 m (Same building)</option>
                <option value={150}>Within 150 m</option>
                <option value={200}>Within 200 m</option>
                <option value={250}>Within 250 m</option>
                <option value={300}>Within 300 m</option>
                <option value={500}>Within 500 m</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">Order window</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-amber-500"
              >
                <option value={15}>15 minutes</option>
                <option value={25}>25 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>1 hour</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              How should fees be shared?
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFeeSplitStrategy('PROPORTIONAL')}
                className={`rounded-xl border p-2.5 text-left transition ${
                  feeSplitStrategy === 'PROPORTIONAL'
                    ? 'border-amber-500 bg-amber-100/70 text-stone-950'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                <p className="text-xs font-bold">By basket size</p>
                <p className="mt-0.5 text-[11px] opacity-80">Smaller baskets pay a smaller share</p>
              </button>
              <button
                type="button"
                onClick={() => setFeeSplitStrategy('EQUAL')}
                className={`rounded-xl border p-2.5 text-left transition ${
                  feeSplitStrategy === 'EQUAL'
                    ? 'border-amber-500 bg-amber-100/70 text-stone-950'
                    : 'border-stone-200 text-stone-600'
                }`}
              >
                <p className="text-xs font-bold">Split equally</p>
                <p className="mt-0.5 text-[11px] opacity-80">Everyone pays the exact same fee</p>
              </button>
            </div>
          </div>

          {/* Host UPI / QR Payment details */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
              <QrCode className="h-4 w-4 text-amber-700" />
              <span>Your UPI details (so neighbours can pay you)</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={hostUpiId}
                onChange={(e) => setHostUpiId(e.target.value)}
                placeholder="UPI ID / number (e.g. 9845012345@ybl)"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500"
              />
              <input
                type="text"
                value={hostUpiName}
                onChange={(e) => setHostUpiName(e.target.value)}
                placeholder="Account name"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-stone-800 hover:bg-amber-50">
                <Upload className="h-3.5 w-3.5 text-amber-700" />
                <span>{hostQrImageUrl ? 'Custom QR uploaded' : 'Optional: upload QR image'}</span>
                <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
              </label>
              <span className="text-[11px] text-stone-500">
                Or leave blank — a live UPI QR auto-generates from your UPI ID
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-amber-400 py-3 text-sm font-bold text-stone-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-60"
          >
            {submitting ? 'Starting group order...' : 'Start group order'}
          </button>
        </form>
      </div>
    </div>
  );
}
