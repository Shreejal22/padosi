import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { PLATFORM_STYLES } from '../lib/constants';
import { formatRupees } from '../lib/formatters';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCircleHolePoints(lat, lng, radiusMeters, steps = 72) {
  const earthRadius = 6371000;
  const latRad = (lat * Math.PI) / 180;
  const points = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i * 2 * Math.PI) / steps;
    const dLat = (radiusMeters * Math.sin(angle)) / earthRadius;
    const dLng = (radiusMeters * Math.cos(angle)) / (earthRadius * Math.cos(latRad));
    points.push([lat + (dLat * 180) / Math.PI, lng + (dLng * 180) / Math.PI]);
  }
  return points;
}

const WORLD_OUTER_RING = [
  [-85, -180],
  [-85, 180],
  [85, 180],
  [85, -180],
];

export default function NeighbourhoodMap({
  centerLat,
  centerLng,
  radiusMeters,
  polls = [],
  onSelectPoll,
  onUseExactLocation,
  locating = false,
  locationError = '',
  interactivePicker = false,
  onPickCoordinates,
  heightClass = 'h-72',
  compact = false,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const maskLayerRef = useRef(null);
  const circleRef = useRef(null);
  const userMarkerRef = useRef(null);
  const pollMarkersRef = useRef([]);
  const onSelectPollRef = useRef(onSelectPoll);
  const onPickRef = useRef(onPickCoordinates);
  onSelectPollRef.current = onSelectPoll;
  onPickRef.current = onPickCoordinates;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 17,
      zoomControl: true,
      attributionControl: true,
      maxBoundsViscosity: 1.0,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 20,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      maskLayerRef.current = null;
      circleRef.current = null;
      userMarkerRef.current = null;
      pollMarkersRef.current = [];
    };
  }, []);

  // Handle interactive map click for exact pin placement
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !interactivePicker) return;

    const handleClick = (e) => {
      onPickRef.current?.(e.latlng.lat, e.latlng.lng);
    };
    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [interactivePicker]);

  // Update center marker, strict range mask, bounds, and zoom whenever coords or radius change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const centerLatLng = L.latLng(centerLat, centerLng);

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
    }

    const youIcon = L.divIcon({
      className: 'padosi-map-pin',
      html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#1c1917;border:3px solid #facc15;color:#fde047;font-size:10px;font-weight:800;box-shadow:0 4px 14px rgba(0,0,0,0.32);transform:translate(-50%,-50%);">You</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    const userMarker = L.marker(centerLatLng, {
      icon: youIcon,
      draggable: interactivePicker,
      zIndexOffset: 600,
    }).addTo(map);

    if (interactivePicker) {
      userMarker.on('dragend', () => {
        const pos = userMarker.getLatLng();
        onPickRef.current?.(pos.lat, pos.lng);
      });
    } else {
      userMarker.bindTooltip('Your exact location', { direction: 'top', offset: [0, -16] });
    }
    userMarkerRef.current = userMarker;

    if (maskLayerRef.current) {
      maskLayerRef.current.remove();
      maskLayerRef.current = null;
    }
    if (circleRef.current) {
      circleRef.current.remove();
      circleRef.current = null;
    }

    // IMPORTANT: clear previous maxBounds BEFORE recentering/fitting to new coordinates
    map.setMaxBounds(null);
    map.setMinZoom(2);

    if (radiusMeters > 0) {
      if (!interactivePicker) {
        const holePoints = buildCircleHolePoints(centerLat, centerLng, radiusMeters);
        const maskPolygon = L.polygon([WORLD_OUTER_RING, holePoints], {
          stroke: false,
          fillColor: '#FFFDF5',
          fillOpacity: 0.97,
          interactive: false,
        }).addTo(map);
        maskLayerRef.current = maskPolygon;
      }

      const circle = L.circle(centerLatLng, {
        radius: radiusMeters,
        color: '#d97706',
        weight: 2.5,
        dashArray: '6, 5',
        fillColor: '#facc15',
        fillOpacity: interactivePicker ? 0.14 : 0.08,
        interactive: false,
      }).addTo(map);
      circleRef.current = circle;

      const bounds = circle.getBounds();
      const targetZoom =
        radiusMeters <= 25 ? 19 : radiusMeters <= 80 ? 18 : radiusMeters <= 220 ? 17 : 16;

      map.fitBounds(bounds, {
        padding: [20, 20],
        maxZoom: targetZoom,
        animate: false,
      });

      if (!interactivePicker) {
        map.setMinZoom(Math.max(14, targetZoom - 1));
        map.setMaxBounds(bounds.pad(0.06));
      } else {
        map.setMinZoom(10);
      }
    } else {
      map.setView(centerLatLng, 17, { animate: false });
    }
  }, [centerLat, centerLng, radiusMeters, interactivePicker]);

  // Render nearby group order pins so they pop clearly on the map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    pollMarkersRef.current.forEach((m) => m.remove());
    pollMarkersRef.current = [];

    if (interactivePicker) return;

    polls.forEach((poll, idx) => {
      const style = PLATFORM_STYLES[poll.platform] || PLATFORM_STYLES.BLINKIT;
      const met = poll.feeBreakdown?.thresholdReached;

      const overlapCount = polls
        .slice(0, idx)
        .filter(
          (other) =>
            Math.abs(other.latitude - poll.latitude) < 0.00004 &&
            Math.abs(other.longitude - poll.longitude) < 0.00004
        ).length;

      const angle = overlapCount * 2.1;
      const offsetLat = overlapCount > 0 ? Math.sin(angle) * 0.00008 : 0;
      const offsetLng = overlapCount > 0 ? Math.cos(angle) * 0.00008 : 0;

      const bg = met ? '#facc15' : '#1c1917';
      const fg = met ? '#1c1917' : '#fef08a';
      const border = met ? '#1c1917' : '#facc15';
      const badgeBg = met ? '#1c1917' : '#facc15';
      const badgeFg = met ? '#fde047' : '#1c1917';

      const pinIcon = L.divIcon({
        className: 'padosi-map-pin',
        html: `<div class="padosi-pin-pop" style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap;padding:5px 9px;border-radius:9999px;background:${bg};color:${fg};border:2px solid ${border};font-size:11px;font-weight:800;box-shadow:0 6px 16px rgba(28,25,23,0.28);transform:translate(-50%,-50%);cursor:pointer;transition:transform 150ms ease;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:9999px;background:${badgeBg};color:${badgeFg};font-size:9px;font-weight:900;">${escapeHtml(style.short)}</span>
          <span>${escapeHtml(formatRupees(poll.feeBreakdown?.totalCartAmount))}</span>
          <span style="font-size:10px;opacity:0.85;">· ${poll.participantCount}p</span>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([poll.latitude + offsetLat, poll.longitude + offsetLng], {
        icon: pinIcon,
        zIndexOffset: met ? 450 : 350,
      }).addTo(map);

      marker.bindTooltip(
        `${escapeHtml(poll.title)} · Collect from ${escapeHtml(poll.pickupSpot)}`,
        { direction: 'top', offset: [0, -16] }
      );

      marker.on('click', () => {
        onSelectPollRef.current?.(poll.id);
      });

      pollMarkersRef.current.push(marker);
    });
  }, [polls, interactivePicker]);

  return (
    <div className="rounded-3xl border border-amber-200/90 bg-white p-4 shadow-xs">
      {!compact && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              {interactivePicker ? 'Pin your exact spot on the map' : 'Your neighbourhood circle'}
            </h3>
            <p className="text-xs text-stone-500">
              {interactivePicker
                ? 'Tap anywhere or drag the pin to set your exact spot'
                : `Pin: ${centerLat.toFixed(5)}, ${centerLng.toFixed(5)} · Range: ${radiusMeters} m`}
            </p>
          </div>
          {onUseExactLocation && (
            <button
              type="button"
              onClick={onUseExactLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1.5 text-xs font-bold text-stone-900 transition hover:bg-amber-200 disabled:opacity-60"
            >
              <LocateFixed className={`h-3.5 w-3.5 text-amber-800 ${locating ? 'animate-spin' : ''}`} />
              {locating ? 'Locating...' : 'Use exact GPS'}
            </button>
          )}
        </div>
      )}

      {locationError && (
        <div className="mb-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          {locationError}
        </div>
      )}

      <div className={`relative w-full overflow-hidden rounded-2xl border border-amber-200 ${heightClass}`}>
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {!interactivePicker && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-amber-400 bg-stone-900" />
              Taking requests
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-stone-900 bg-yellow-400" />
              Free delivery unlocked
            </span>
          </div>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-stone-900">
            Range locked: {radiusMeters} m
          </span>
        </div>
      )}
    </div>
  );
}
