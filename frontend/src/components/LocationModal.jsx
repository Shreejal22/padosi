import { useState } from 'react';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { NEIGHBOURHOOD_PRESETS } from '../lib/constants';
import { padosiApi } from '../lib/api';
import { detectExactPosition, reverseGeocodePlace, searchPlaces } from '../lib/location';
import NeighbourhoodMap from './NeighbourhoodMap';

export default function LocationModal({
  user,
  activeLocation,
  radiusMeters = 250,
  onClose,
  onGuestLocationChange,
  onUserUpdated,
}) {
  const initialLat = user?.latitude ?? activeLocation.latitude;
  const initialLng = user?.longitude ?? activeLocation.longitude;

  const [coords, setCoords] = useState({ latitude: initialLat, longitude: initialLng });
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [neighbourhoodName, setNeighbourhoodName] = useState(
    user?.neighbourhoodName || activeLocation.neighbourhoodName || 'Mailsandra, Bengaluru'
  );
  const [apartmentLabel, setApartmentLabel] = useState(
    user?.apartmentLabel || activeLocation.label || NEIGHBOURHOOD_PRESETS[0].apartmentDefault
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [usingExactGps, setUsingExactGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const handleSelectPreset = (preset) => {
    setSelectedPresetId(preset.id);
    setUsingExactGps(false);
    setCoords({ latitude: preset.latitude, longitude: preset.longitude });
    setNeighbourhoodName(preset.neighbourhoodName);
    setApartmentLabel(preset.apartmentDefault);
    setSearchResults([]);
  };

  const handleUseExactGps = async () => {
    setLocating(true);
    setError('');
    try {
      const pos = await detectExactPosition();
      setCoords({ latitude: pos.latitude, longitude: pos.longitude });
      setSelectedPresetId('');
      setUsingExactGps(true);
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

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setError('');
    try {
      const results = await searchPlaces(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setError('No matching street or building found. Try a nearby landmark or drag the pin on the map.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handlePickSearchResult = (item) => {
    setCoords({ latitude: item.latitude, longitude: item.longitude });
    setNeighbourhoodName(item.name);
    setSelectedPresetId('');
    setUsingExactGps(true);
    setSearchResults([]);
  };

  const handleSave = async (e) => {
    e.preventDefault();

    if (!user) {
      onGuestLocationChange({
        id: selectedPresetId || 'custom',
        label: apartmentLabel.trim() || 'Your exact pinned spot',
        neighbourhoodName: neighbourhoodName.trim() || 'Mailsandra, Bengaluru',
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      onClose();
      return;
    }

    setSaving(true);
    setError('');
    try {
      const updated = await padosiApi.updateLocation({
        apartmentLabel: apartmentLabel.trim() || 'My Flat',
        neighbourhoodName: neighbourhoodName.trim() || 'Mailsandra, Bengaluru',
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      onUserUpdated(updated);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[93vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-amber-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-stone-400 transition hover:bg-amber-50 hover:text-stone-700"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="font-display text-xl font-bold text-stone-900">Set your exact spot</h2>
        <p className="mt-1 text-xs text-stone-600">
          Use exact GPS, search your street/PG, or drag the pin right onto your building.
        </p>

        {error && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search PG, apartment, or street (e.g. Mailsandra, Bengaluru)"
              className="w-full rounded-xl border border-stone-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-amber-500"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-stone-800 disabled:opacity-60"
          >
            {searching ? 'Searching...' : 'Find'}
          </button>
        </form>

        {searchResults.length > 0 && (
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-2xl border border-amber-200 bg-amber-50/60 p-2">
            {searchResults.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePickSearchResult(item)}
                className="flex w-full items-start gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs hover:bg-amber-100"
              >
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span className="text-stone-800">{item.fullName}</span>
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleUseExactGps}
              disabled={locating}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60"
            >
              <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
              {locating ? 'Finding your exact spot...' : 'Use my exact GPS location'}
            </button>
            <span className="text-[11px] font-medium text-stone-500">
              {usingExactGps
                ? `Pin: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
                : 'Or drag/tap pin on map'}
            </span>
          </div>

          <NeighbourhoodMap
            centerLat={coords.latitude}
            centerLng={coords.longitude}
            radiusMeters={radiusMeters}
            interactivePicker
            compact
            heightClass="h-56"
            onPickCoordinates={(lat, lng) => {
              setCoords({ latitude: lat, longitude: lng });
              setSelectedPresetId('');
              setUsingExactGps(true);
            }}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Room / flat label (for neighbours)
              </label>
              <input
                type="text"
                required
                value={apartmentLabel}
                onChange={(e) => setApartmentLabel(e.target.value)}
                placeholder="e.g. Room 204 · RV Coliving PG"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Area / locality name
              </label>
              <input
                type="text"
                required
                value={neighbourhoodName}
                onChange={(e) => setNeighbourhoodName(e.target.value)}
                placeholder="e.g. Mailsandra, Bengaluru"
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-400">
              Quick Mailsandra shortcuts
            </p>
            <div className="flex flex-wrap gap-1.5">
              {NEIGHBOURHOOD_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'border-amber-500 bg-amber-100 text-stone-950'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-amber-50'
                    }`}
                  >
                    <MapPin className="h-3 w-3 text-amber-600" />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save exact location'}
          </button>
        </form>
      </div>
    </div>
  );
}
