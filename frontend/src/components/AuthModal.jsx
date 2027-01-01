import { useEffect, useState } from 'react';
import { X, Home, LocateFixed, Users } from 'lucide-react';
import { DEMO_RESIDENTS, NEIGHBOURHOOD_PRESETS } from '../lib/constants';
import { padosiApi } from '../lib/api';
import { detectExactPosition, reverseGeocodePlace } from '../lib/location';
import NeighbourhoodMap from './NeighbourhoodMap';

export default function AuthModal({ onClose, onSuccess, initialMode = 'login', currentCoords }) {
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [presetId, setPresetId] = useState(NEIGHBOURHOOD_PRESETS[0].id);
  const [apartmentLabel, setApartmentLabel] = useState(NEIGHBOURHOOD_PRESETS[0].apartmentDefault);
  const [neighbourhoodName, setNeighbourhoodName] = useState(NEIGHBOURHOOD_PRESETS[0].neighbourhoodName);
  const [defaultUpiId, setDefaultUpiId] = useState('');
  const [coords, setCoords] = useState({
    latitude: currentCoords?.lat ?? NEIGHBOURHOOD_PRESETS[0].latitude,
    longitude: currentCoords?.lng ?? NEIGHBOURHOOD_PRESETS[0].longitude,
  });

  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [googleHelpOpen, setGoogleHelpOpen] = useState(false);

  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    padosiApi
      .getGoogleConfig()
      .then((cfg) => {
        setGoogleConfigured(Boolean(cfg?.configured));
      })
      .catch(() => {});
  }, []);

  const handleGoogleContinue = () => {
    if (!googleConfigured) {
      setGoogleHelpOpen(true);
      return;
    }
    const params = new URLSearchParams({
      lat: String(coords.latitude),
      lng: String(coords.longitude),
    });
    window.location.assign(`/api/auth/google/start?${params.toString()}`);
  };

  const handlePresetChange = (id) => {
    setPresetId(id);
    const preset = NEIGHBOURHOOD_PRESETS.find((p) => p.id === id);
    if (preset) {
      setApartmentLabel(preset.apartmentDefault);
      setNeighbourhoodName(preset.neighbourhoodName);
      setCoords({ latitude: preset.latitude, longitude: preset.longitude });
    }
  };

  const handleUseExactGps = async () => {
    setLocating(true);
    setError('');
    try {
      const pos = await detectExactPosition();
      setCoords({ latitude: pos.latitude, longitude: pos.longitude });
      const place = await reverseGeocodePlace(pos.latitude, pos.longitude);
      if (place) {
        setNeighbourhoodName(place);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLocating(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await padosiApi.login({ email: demoEmail, password: 'padosi123' });
      onSuccess(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (mode === 'login') {
        const res = await padosiApi.login({ email, password });
        onSuccess(res);
      } else {
        const res = await padosiApi.register({
          fullName,
          email,
          password,
          apartmentLabel,
          neighbourhoodName,
          latitude: coords.latitude,
          longitude: coords.longitude,
          defaultUpiId: defaultUpiId.trim() || null,
        });
        onSuccess(res);
      }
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

        <div className="mb-4">
          <h2 className="font-display text-2xl font-bold text-stone-900">
            {mode === 'login' ? 'Welcome back, neighbour' : 'Join your building on Padosi'}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            {mode === 'login'
              ? 'Sign in with Google or email to join nearby orders and chat.'
              : 'Pin your exact spot so neighbours within 10–300 m can coordinate orders with you.'}
          </p>
        </div>

        {/* Real Google OAuth 2.0 Sign-In */}
        <div className="mb-4">
          <button
            type="button"
            onClick={handleGoogleContinue}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 shadow-xs transition hover:bg-amber-50/70"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.04c1.64 0 3.12.56 4.28 1.66l3.2-3.2C17.54 1.7 14.98.6 12 .6 7.46.6 3.55 3.21 1.66 7.02l3.73 2.9C6.28 7.21 8.91 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.74-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z"
              />
              <path
                fill="#FBBC05"
                d="M5.39 14.08A6.97 6.97 0 0 1 5 12c0-.72.13-1.42.39-2.08l-3.73-2.9A11.4 11.4 0 0 0 .4 12c0 1.84.44 3.58 1.26 5.08l3.73-3z"
              />
              <path
                fill="#34A853"
                d="M12 23.4c3.1 0 5.7-1.02 7.6-2.77l-3.7-2.87c-1.03.69-2.35 1.1-3.9 1.1-3.09 0-5.72-2.17-6.61-5.08l-3.73 3C3.55 20.79 7.46 23.4 12 23.4z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {googleHelpOpen && !googleConfigured && (
            <div className="mt-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-stone-800">
              <p className="font-bold">Google keys not added yet</p>
              <p className="mt-1 leading-relaxed">
                Add <code className="rounded bg-white px-1 py-0.5 font-semibold">GOOGLE_CLIENT_ID</code> and{' '}
                <code className="rounded bg-white px-1 py-0.5 font-semibold">GOOGLE_CLIENT_SECRET</code> inside{' '}
                <code className="rounded bg-white px-1 py-0.5 font-semibold">/home/levi/Project/padosi/.env</code>, set the redirect URI to{' '}
                <code className="rounded bg-white px-1 py-0.5 font-semibold">http://localhost:8080/api/auth/google/callback</code>, and restart the backend.
              </p>
            </div>
          )}
        </div>

        <div className="mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-stone-400">
          <div className="h-px flex-1 bg-stone-200" />
          <span>or use email</span>
          <div className="h-px flex-1 bg-stone-200" />
        </div>

        <div className="mb-4 flex rounded-2xl border border-amber-200/80 bg-amber-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${
              mode === 'login' ? 'bg-amber-400 text-stone-950 shadow-xs' : 'text-stone-600'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 rounded-xl py-2 text-sm font-semibold transition ${
              mode === 'register' ? 'bg-amber-400 text-stone-950 shadow-xs' : 'text-stone-600'
            }`}
          >
            Create account
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Your full name</label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Priya Nair"
                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-stone-700">Your exact spot</label>
                  <button
                    type="button"
                    onClick={handleUseExactGps}
                    disabled={locating}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800"
                  >
                    <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
                    {locating ? 'Finding you...' : 'Use exact GPS'}
                  </button>
                </div>

                <select
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="mb-2.5 w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium outline-none transition focus:border-amber-500"
                >
                  {NEIGHBOURHOOD_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.hint})
                    </option>
                  ))}
                </select>

                <NeighbourhoodMap
                  centerLat={coords.latitude}
                  centerLng={coords.longitude}
                  radiusMeters={100}
                  interactivePicker
                  compact
                  heightClass="h-44"
                  onPickCoordinates={(lat, lng) => setCoords({ latitude: lat, longitude: lng })}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Room / flat label
                  </label>
                  <div className="relative">
                    <Home className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={apartmentLabel}
                      onChange={(e) => setApartmentLabel(e.target.value)}
                      placeholder="Room 204 · RV Coliving PG"
                      className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Area / locality
                  </label>
                  <input
                    type="text"
                    required
                    value={neighbourhoodName}
                    onChange={(e) => setNeighbourhoodName(e.target.value)}
                    placeholder="Mailsandra, Bengaluru"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Your UPI ID or UPI number (optional, used when you host)
                </label>
                <input
                  type="text"
                  value={defaultUpiId}
                  onChange={(e) => setDefaultUpiId(e.target.value)}
                  placeholder="e.g. 9845012345@ybl or name@okaxis"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2 text-sm outline-none focus:border-amber-500"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-amber-400 py-3 text-sm font-bold text-stone-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign in'
              : 'Join neighbourhood'}
          </button>
        </form>

        <div className="mt-6 border-t border-stone-200 pt-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
            <Users className="h-3.5 w-3.5 text-amber-600" />
            <span>Quick sign-in · RV Coliving PG, Mailsandra</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEMO_RESIDENTS.map((resident) => (
              <button
                key={resident.email}
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemoLogin(resident.email)}
                className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2 text-left transition hover:border-amber-400 hover:bg-amber-100/60 disabled:opacity-60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-stone-900">{resident.name}</p>
                  <p className="truncate text-[11px] text-stone-500">{resident.apartment}</p>
                </div>
                <span className="ml-2 shrink-0 rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  {resident.badge}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
