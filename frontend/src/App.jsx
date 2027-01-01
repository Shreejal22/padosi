import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LocateFixed,
  MessageCircle,
  Plus,
  RefreshCw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import Navbar from './components/Navbar';
import AuthModal from './components/AuthModal';
import LocationModal from './components/LocationModal';
import NeighbourhoodMap from './components/NeighbourhoodMap';
import CommunityChatPanel from './components/CommunityChatPanel';
import PollCard from './components/PollCard';
import CreatePollModal from './components/CreatePollModal';
import PollRoomModal from './components/PollRoomModal';
import ImpactView from './components/ImpactView';
import { getStoredToken, padosiApi, storeToken } from './lib/api';
import { NEIGHBOURHOOD_PRESETS, PLATFORM_STYLES, RADIUS_OPTIONS } from './lib/constants';
import { distanceMetersBetween, formatRupees } from './lib/formatters';
import { detectExactPosition, reverseGeocodePlace } from './lib/location';
import { createLiveUpdatesClient } from './lib/realtime';

const SAVED_LOC_KEY = 'padosi_saved_location';

function loadInitialGuestLocation() {
  try {
    const raw = localStorage.getItem(SAVED_LOC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.latitude === 'number' && typeof parsed?.longitude === 'number') {
        return parsed;
      }
    }
  } catch {
    // Fallback to RV Coliving PG, Mailsandra
  }
  return NEIGHBOURHOOD_PRESETS[0];
}

export default function App() {
  const [user, setUser] = useState(null);
  const [guestLocation, setGuestLocation] = useState(loadInitialGuestLocation);
  const [activeTab, setActiveTab] = useState('nearby');
  const [radiusMeters, setRadiusMeters] = useState(300);
  const [platformFilter, setPlatformFilter] = useState('ALL');
  const [includePast, setIncludePast] = useState(false);

  const [platforms, setPlatforms] = useState([]);
  const [nearbyPolls, setNearbyPolls] = useState([]);
  const [myPolls, setMyPolls] = useState([]);
  const [communityMessages, setCommunityMessages] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loadingPolls, setLoadingPolls] = useState(true);
  const [loadingChat, setLoadingChat] = useState(true);
  const [loadingMetrics, setLoadingMetrics] = useState(false);
  const [seedingNearby, setSeedingNearby] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [locatingExact, setLocatingExact] = useState(false);
  const [mapLocationError, setMapLocationError] = useState('');

  const [selectedPollId, setSelectedPollId] = useState(null);
  const [selectedPollDetail, setSelectedPollDetail] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [isLive, setIsLive] = useState(false);
  const [toast, setToast] = useState(null);
  const [, setTick] = useState(0);

  const activeCoords = useMemo(
    () => ({
      lat: user ? user.latitude : guestLocation.latitude,
      lng: user ? user.longitude : guestLocation.longitude,
    }),
    [user, guestLocation]
  );

  const coordsRef = useRef(activeCoords);
  const radiusRef = useRef(radiusMeters);
  const userRef = useRef(user);
  const selectedPollIdRef = useRef(selectedPollId);
  coordsRef.current = activeCoords;
  radiusRef.current = radiusMeters;
  userRef.current = user;
  selectedPollIdRef.current = selectedPollId;

  const showToastMessage = useCallback((text) => {
    setToast({ id: Date.now(), text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Refresh countdown labels smoothly
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(interval);
  }, []);

  const persistGuestLocation = useCallback((loc) => {
    setGuestLocation(loc);
    try {
      localStorage.setItem(SAVED_LOC_KEY, JSON.stringify(loc));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const attachViewerDistance = useCallback((poll) => {
    if (!poll) return poll;
    const { lat, lng } = coordsRef.current;
    const dist =
      poll.distanceMeters != null
        ? poll.distanceMeters
        : distanceMetersBetween(lat, lng, poll.latitude, poll.longitude);
    return { ...poll, distanceMeters: dist };
  }, []);

  const loadNearbyPolls = useCallback(async () => {
    setLoadingPolls(true);
    setLoadError('');
    try {
      const data = await padosiApi.getNearbyPolls({
        lat: coordsRef.current.lat,
        lng: coordsRef.current.lng,
        radiusMeters: radiusRef.current,
        includeAllStatuses: includePast,
      });
      setNearbyPolls(data);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoadingPolls(false);
    }
  }, [includePast]);

  const loadCommunityMessages = useCallback(async () => {
    setLoadingChat(true);
    try {
      const data = await padosiApi.getCommunityMessages({
        lat: coordsRef.current.lat,
        lng: coordsRef.current.lng,
        radiusMeters: radiusRef.current,
      });
      setCommunityMessages(data);
    } catch {
      // Ignore silent chat refresh error
    } finally {
      setLoadingChat(false);
    }
  }, []);

  const loadMyPolls = useCallback(async () => {
    if (!userRef.current) {
      setMyPolls([]);
      return;
    }
    try {
      const data = await padosiApi.getMyPolls();
      setMyPolls(data);
    } catch {
      // Ignore silent background refresh error
    }
  }, []);

  const loadMetrics = useCallback(async () => {
    setLoadingMetrics(true);
    try {
      const data = await padosiApi.getMetrics();
      setMetrics(data);
    } catch {
      // Ignore silent metrics refresh error
    } finally {
      setLoadingMetrics(false);
    }
  }, []);

  // Bootstrap Google OAuth redirect token, session, platforms, metrics, and exact GPS
  useEffect(() => {
    const hash = window.location.hash || '';
    if (hash.includes('googleToken=')) {
      const params = new URLSearchParams(hash.slice(1));
      const gToken = params.get('googleToken');
      if (gToken) {
        storeToken(gToken);
      }
      window.history.replaceState(null, '', window.location.pathname);
    }

    const searchParams = new URLSearchParams(window.location.search);
    const authError = searchParams.get('authError');
    if (authError) {
      setLoadError(authError);
      window.history.replaceState(null, '', window.location.pathname);
    }

    padosiApi.getPlatforms().then(setPlatforms).catch(() => {});
    loadMetrics();

    const hasToken = Boolean(getStoredToken());
    if (hasToken) {
      padosiApi
        .me()
        .then((profile) => {
          setUser(profile);
          if (hash.includes('googleToken=')) {
            showToastMessage(`Signed in with Google as ${profile.fullName}`);
          }
        })
        .catch(() => storeToken(null));
    } else if (!localStorage.getItem(SAVED_LOC_KEY)) {
      detectExactPosition()
        .then(async (pos) => {
          const place = await reverseGeocodePlace(pos.latitude, pos.longitude);
          persistGuestLocation({
            id: 'gps',
            label: place ? `Exact GPS · ${place}` : 'Your exact GPS location',
            neighbourhoodName: place || 'Your neighbourhood',
            latitude: pos.latitude,
            longitude: pos.longitude,
          });
        })
        .catch(() => {
          // Keep RV Coliving PG Mailsandra default if browser cannot resolve GPS automatically
        });
    }
  }, [loadMetrics, persistGuestLocation, showToastMessage]);

  // Reload nearby polls and community chat when coordinates, radius, or includePast changes
  useEffect(() => {
    loadNearbyPolls();
    loadCommunityMessages();
    if (selectedPollIdRef.current) {
      padosiApi
        .getPoll(selectedPollIdRef.current, activeCoords.lat, activeCoords.lng)
        .then(setSelectedPollDetail)
        .catch(() => {});
    }
  }, [activeCoords.lat, activeCoords.lng, radiusMeters, includePast, loadNearbyPolls, loadCommunityMessages]);

  // Load user's orders when user signs in/changes
  useEffect(() => {
    loadMyPolls();
  }, [user, loadMyPolls]);

  // Live updates over WebSocket
  useEffect(() => {
    const client = createLiveUpdatesClient({
      onConnectionChange: setIsLive,
      onPollEvent: (event) => {
        if (!event?.poll) return;
        const incoming = attachViewerDistance(event.poll);
        const withinViewerRange =
          incoming.distanceMeters <= Math.min(radiusRef.current, incoming.radiusMeters);

        setNearbyPolls((prev) => {
          const exists = prev.some((p) => p.id === incoming.id);
          const isRadarActive = ['OPEN', 'THRESHOLD_MET', 'LOCKED', 'ORDERED'].includes(incoming.status);
          if (!withinViewerRange || (!includePast && !isRadarActive)) {
            return prev.filter((p) => p.id !== incoming.id);
          }
          if (exists) {
            return prev.map((p) => (p.id === incoming.id ? incoming : p));
          }
          return [incoming, ...prev];
        });

        setCommunityMessages((prev) =>
          prev.map((m) => (m.linkedPoll?.id === incoming.id ? { ...m, linkedPoll: incoming } : m))
        );

        if (userRef.current) {
          const involvesMe = incoming.participants.some((p) => p.userId === userRef.current.id);
          setMyPolls((prev) => {
            if (!involvesMe) return prev.filter((p) => p.id !== incoming.id);
            const exists = prev.some((p) => p.id === incoming.id);
            return exists
              ? prev.map((p) => (p.id === incoming.id ? incoming : p))
              : [incoming, ...prev];
          });
        }

        if (selectedPollIdRef.current === incoming.id) {
          setSelectedPollDetail(incoming);
        }

        if (event.summary) {
          showToastMessage(event.summary);
        }

        loadMetrics();
      },
      onCommunityMessage: (incomingMsg) => {
        if (!incomingMsg) return;
        const { lat, lng } = coordsRef.current;
        const dist = distanceMetersBetween(lat, lng, incomingMsg.latitude, incomingMsg.longitude);
        if (dist > radiusRef.current) {
          return;
        }
        const enriched = {
          ...incomingMsg,
          distanceMeters: dist,
          linkedPoll: incomingMsg.linkedPoll ? attachViewerDistance(incomingMsg.linkedPoll) : null,
        };
        setCommunityMessages((prev) => {
          if (prev.some((m) => m.id === enriched.id)) return prev;
          return [...prev, enriched];
        });
        if (!userRef.current || incomingMsg.userId !== userRef.current.id) {
          showToastMessage(`${incomingMsg.authorName}: ${incomingMsg.message}`);
        }
      },
    });

    return () => {
      client.deactivate();
    };
  }, [user?.id, includePast, attachViewerDistance, loadMetrics, showToastMessage]);

  const handleUseExactLocation = async () => {
    setLocatingExact(true);
    setMapLocationError('');
    try {
      const pos = await detectExactPosition();
      const place = await reverseGeocodePlace(pos.latitude, pos.longitude);
      const areaName = place || userRef.current?.neighbourhoodName || 'Your neighbourhood';

      if (userRef.current) {
        const updated = await padosiApi.updateLocation({
          apartmentLabel: userRef.current.apartmentLabel,
          neighbourhoodName: areaName,
          latitude: pos.latitude,
          longitude: pos.longitude,
        });
        setUser(updated);
      }
      persistGuestLocation({
        id: 'gps',
        label: place ? `Exact GPS · ${place}` : 'Your exact GPS location',
        neighbourhoodName: areaName,
        latitude: pos.latitude,
        longitude: pos.longitude,
      });
      showToastMessage(
        place ? `Pinned to your exact GPS in ${place}` : 'Updated map to your exact GPS location'
      );
    } catch (err) {
      setMapLocationError(err.message);
    } finally {
      setLocatingExact(false);
    }
  };

  const handleSeedNearCurrentSpot = async () => {
    setSeedingNearby(true);
    try {
      await padosiApi.seedNearbyPolls({
        latitude: activeCoords.lat,
        longitude: activeCoords.lng,
      });
      await loadNearbyPolls();
      await loadMetrics();
      showToastMessage('Added sample neighbour orders right inside your circle!');
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setSeedingNearby(false);
    }
  };

  const handleOpenPoll = async (pollId) => {
    setSelectedPollId(pollId);
    const localMatch =
      nearbyPolls.find((p) => p.id === pollId) ||
      myPolls.find((p) => p.id === pollId) ||
      communityMessages.find((m) => m.linkedPoll?.id === pollId)?.linkedPoll;
    if (localMatch) {
      setSelectedPollDetail(localMatch);
    }
    try {
      const fresh = await padosiApi.getPoll(pollId, activeCoords.lat, activeCoords.lng);
      setSelectedPollDetail(fresh);
    } catch {
      // Keep local snapshot if fetch fails
    }
  };

  const handlePollUpdated = (updatedPoll) => {
    const withDist = attachViewerDistance(updatedPoll);
    setSelectedPollDetail(withDist);
    setNearbyPolls((prev) => {
      const exists = prev.some((p) => p.id === withDist.id);
      return exists ? prev.map((p) => (p.id === withDist.id ? withDist : p)) : [withDist, ...prev];
    });
    setCommunityMessages((prev) =>
      prev.map((m) => (m.linkedPoll?.id === withDist.id ? { ...m, linkedPoll: withDist } : m))
    );
    if (user) {
      loadMyPolls();
    }
    loadMetrics();
  };

  const handleCommunityMessagePosted = (createdMsg) => {
    const enriched = {
      ...createdMsg,
      distanceMeters: 0,
      linkedPoll: createdMsg.linkedPoll ? attachViewerDistance(createdMsg.linkedPoll) : null,
    };
    setCommunityMessages((prev) =>
      prev.some((m) => m.id === enriched.id) ? prev : [...prev, enriched]
    );
    if (enriched.linkedPoll) {
      handlePollUpdated(enriched.linkedPoll);
    }
    showToastMessage(
      enriched.linkedPoll
        ? 'Shared your message & started a live group order!'
        : 'Message sent to neighbours nearby'
    );
  };

  const handleAuthSuccess = (authRes) => {
    storeToken(authRes.token);
    setUser(authRes.user);
    setShowAuthModal(false);
    showToastMessage(`Signed in as ${authRes.user.fullName}`);
  };

  const handleLogout = () => {
    storeToken(null);
    setUser(null);
    setMyPolls([]);
    if (activeTab === 'mine') {
      setActiveTab('nearby');
    }
    showToastMessage('Signed out');
  };

  const filteredNearbyPolls = useMemo(() => {
    if (platformFilter === 'ALL') return nearbyPolls;
    return nearbyPolls.filter((p) => p.platform === platformFilter);
  }, [nearbyPolls, platformFilter]);

  const activeCirclePolls = useMemo(
    () => nearbyPolls.filter((p) => ['OPEN', 'THRESHOLD_MET', 'LOCKED', 'ORDERED'].includes(p.status)),
    [nearbyPolls]
  );

  return (
    <div className="min-h-screen bg-[#FFFDF5] text-[#1C1917]">
      <Navbar
        user={user}
        activeLocation={guestLocation}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isLive={isLive}
        onOpenAuth={() => setShowAuthModal(true)}
        onOpenLocation={() => setShowLocationModal(true)}
        onLogout={handleLogout}
        myOrdersCount={myPolls.filter((p) => ['OPEN', 'THRESHOLD_MET', 'LOCKED', 'ORDERED'].includes(p.status)).length}
        communityCount={communityMessages.length}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 max-w-sm rounded-2xl border border-amber-400/40 bg-stone-900 px-4 py-3 text-xs font-medium text-white shadow-xl">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero / Welcome Banner */}
        {activeTab === 'nearby' && (
          <section className="mb-7 rounded-3xl border border-amber-200/90 bg-gradient-to-br from-white via-[#FFFDF5] to-amber-100/70 p-6 shadow-xs sm:p-7">
            <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-bold text-stone-900">
                  <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                  <span>10 m next-door to 500 m circles · Tell host what to order &amp; pay via UPI</span>
                </div>
                <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
                  Order groceries together with neighbours right around you
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  See only orders inside your selected circle, ask the host to add your products, pay them using their UPI QR or number, and walk over to collect from their room or flat.
                </p>

                {metrics && (
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-stone-700">
                    <span className="rounded-full border border-amber-200 bg-white px-3 py-1">
                      <strong className="text-amber-800">{metrics.thresholdConversionRatePct}%</strong> of orders
                      reached free delivery
                    </span>
                    <span className="rounded-full border border-amber-200 bg-white px-3 py-1">
                      <strong className="text-amber-800">{formatRupees(metrics.totalEstimatedFeesSaved)}</strong>{' '}
                      saved by neighbours
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!user) setShowAuthModal(true);
                    else setShowCreateModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 text-sm font-bold text-stone-950 shadow-sm transition hover:bg-amber-300"
                >
                  <Plus className="h-4 w-4" />
                  Start a group order
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-white px-4 py-3 text-sm font-semibold text-stone-900 transition hover:bg-amber-50"
                >
                  <MessageCircle className="h-4 w-4 text-amber-700" />
                  Community chat
                </button>
                <button
                  type="button"
                  onClick={handleUseExactLocation}
                  disabled={locatingExact}
                  className="inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-100/80 px-4 py-3 text-sm font-bold text-stone-900 transition hover:bg-amber-200 disabled:opacity-60"
                >
                  <LocateFixed className={`h-4 w-4 text-amber-800 ${locatingExact ? 'animate-spin' : ''}`} />
                  {locatingExact ? 'Locating...' : 'Use exact GPS'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* TAB 1: NEARBY ORDERS */}
        {activeTab === 'nearby' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left sidebar: Real interactive map + strict range slider & filters */}
            <aside className="space-y-5 lg:col-span-5">
              <NeighbourhoodMap
                centerLat={activeCoords.lat}
                centerLng={activeCoords.lng}
                radiusMeters={radiusMeters}
                polls={activeCirclePolls}
                onSelectPoll={handleOpenPoll}
                onUseExactLocation={handleUseExactLocation}
                locating={locatingExact}
                locationError={mapLocationError}
                heightClass="h-80"
              />

              <div className="space-y-4 rounded-3xl border border-amber-200/90 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                    <SlidersHorizontal className="h-4 w-4 text-amber-700" />
                    <span>Filter nearby orders</span>
                  </div>
                  <button
                    type="button"
                    onClick={loadNearbyPolls}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingPolls ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-600">Visible range around you</span>
                    <span className="font-bold text-amber-800">{radiusMeters} m</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={500}
                    step={10}
                    value={radiusMeters}
                    onChange={(e) => setRadiusMeters(Number(e.target.value))}
                    className="mb-2.5 w-full accent-amber-500"
                  />
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {RADIUS_OPTIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRadiusMeters(r)}
                        className={`rounded-xl py-1.5 text-xs font-bold transition ${
                          radiusMeters === r
                            ? 'bg-amber-400 text-stone-950'
                            : 'border border-amber-200 bg-amber-50/40 text-stone-700 hover:bg-amber-100'
                        }`}
                      >
                        {r} m
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-stone-600">Store</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPlatformFilter('ALL')}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        platformFilter === 'ALL'
                          ? 'bg-stone-900 text-amber-300'
                          : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-amber-50'
                      }`}
                    >
                      All stores
                    </button>
                    {Object.entries(PLATFORM_STYLES).map(([key, style]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPlatformFilter(key)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          platformFilter === key
                            ? 'bg-stone-900 text-amber-300'
                            : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-amber-50'
                        }`}
                      >
                        {style.name}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between border-t border-stone-100 pt-3 text-xs font-medium text-stone-700">
                  <span>Show completed &amp; past orders</span>
                  <input
                    type="checkbox"
                    checked={includePast}
                    onChange={(e) => setIncludePast(e.target.checked)}
                    className="h-4 w-4 rounded accent-amber-500"
                  />
                </label>
              </div>
            </aside>

            {/* Right grid: Order cards */}
            <section className="lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-xl font-bold text-stone-900">
                    Active group orders nearby
                  </h2>
                  <p className="text-xs text-stone-500">
                    Showing orders within {radiusMeters} m of{' '}
                    {user ? user.apartmentLabel : guestLocation.label}
                  </p>
                </div>
                <span className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-bold text-stone-800">
                  {filteredNearbyPolls.length}{' '}
                  {filteredNearbyPolls.length === 1 ? 'order' : 'orders'}
                </span>
              </div>

              {loadError && (
                <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                  {loadError}
                </div>
              )}

              {loadingPolls && filteredNearbyPolls.length === 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-56 animate-pulse rounded-3xl border border-amber-200 bg-white/70 p-5"
                    />
                  ))}
                </div>
              ) : filteredNearbyPolls.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredNearbyPolls.map((poll) => (
                    <PollCard
                      key={poll.id}
                      poll={poll}
                      currentUserId={user?.id}
                      onSelect={handleOpenPoll}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-dashed border-amber-300 bg-white p-10 text-center">
                  <ShoppingBag className="mx-auto h-10 w-10 text-amber-400" />
                  <h3 className="mt-3 font-display text-lg font-bold text-stone-900">
                    No open group orders within {radiusMeters} m
                  </h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-stone-500">
                    Load sample neighbour orders around your exact spot, jump to RV Coliving PG Mailsandra, or start your own order.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      disabled={seedingNearby}
                      onClick={handleSeedNearCurrentSpot}
                      className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-60"
                    >
                      {seedingNearby ? 'Adding...' : 'Show sample orders here'}
                    </button>
                    <button
                      type="button"
                      onClick={() => (user ? setShowCreateModal(true) : setShowAuthModal(true))}
                      className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-stone-800"
                    >
                      Start a group order
                    </button>
                    {radiusMeters < 300 && (
                      <button
                        type="button"
                        onClick={() => setRadiusMeters(300)}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-amber-100"
                      >
                        Widen to 300 m
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: COMMUNITY CHAT */}
        {activeTab === 'chat' && (
          <CommunityChatPanel
            messages={communityMessages}
            loading={loadingChat}
            radiusMeters={radiusMeters}
            user={user}
            platforms={platforms}
            onMessagePosted={handleCommunityMessagePosted}
            onOpenPoll={handleOpenPoll}
            onRequireAuth={() => setShowAuthModal(true)}
          />
        )}

        {/* TAB 3: MY ORDERS */}
        {activeTab === 'mine' && (
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-stone-900">My group orders</h1>
                <p className="text-sm text-stone-600">
                  Orders you started or joined across your neighbourhood
                </p>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-300"
                >
                  <Plus className="h-4 w-4" />
                  Start a group order
                </button>
              )}
            </div>

            {!user ? (
              <div className="rounded-3xl border border-amber-200 bg-white p-10 text-center shadow-xs">
                <Users className="mx-auto h-10 w-10 text-amber-600" />
                <h2 className="mt-3 font-display text-xl font-bold text-stone-900">
                  Sign in to see your group orders
                </h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
                  Track your requested items, host UPI QR payments, and delivery fee savings in one place.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="mt-5 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-300"
                >
                  Sign in with Google or email
                </button>
              </div>
            ) : myPolls.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {myPolls.map((poll) => (
                  <PollCard
                    key={poll.id}
                    poll={poll}
                    currentUserId={user.id}
                    onSelect={handleOpenPoll}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-dashed border-amber-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-stone-700">
                  You have not joined any group orders yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('nearby')}
                  className="mt-4 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950"
                >
                  Browse nearby orders
                </button>
              </div>
            )}
          </section>
        )}

        {/* TAB 4: COMMUNITY SAVINGS / IMPACT */}
        {activeTab === 'impact' && <ImpactView metrics={metrics} loading={loadingMetrics} />}
      </main>

      {showAuthModal && (
        <AuthModal
          currentCoords={activeCoords}
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {showLocationModal && (
        <LocationModal
          user={user}
          activeLocation={guestLocation}
          radiusMeters={radiusMeters}
          onClose={() => setShowLocationModal(false)}
          onGuestLocationChange={(loc) => {
            persistGuestLocation(loc);
            showToastMessage(`Showing orders near ${loc.label}`);
          }}
          onUserUpdated={(updated) => {
            setUser(updated);
            showToastMessage(`Updated your location to ${updated.apartmentLabel}`);
          }}
        />
      )}

      {showCreateModal && (
        <CreatePollModal
          platforms={platforms}
          user={user}
          onClose={() => setShowCreateModal(false)}
          onCreated={(created) => {
            setShowCreateModal(false);
            handlePollUpdated(created);
            setSelectedPollId(created.id);
            setSelectedPollDetail(created);
            showToastMessage('Your group order is live for nearby neighbours!');
          }}
        />
      )}

      {selectedPollId && selectedPollDetail && (
        <PollRoomModal
          poll={selectedPollDetail}
          user={user}
          onClose={() => {
            setSelectedPollId(null);
            setSelectedPollDetail(null);
          }}
          onPollUpdated={handlePollUpdated}
          onRequireAuth={() => setShowAuthModal(true)}
        />
      )}
    </div>
  );
}
