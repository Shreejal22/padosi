function getPositionPromise(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function detectExactPosition() {
  if (!navigator.geolocation) {
    throw new Error('Browser location is unavailable on this device. Search your building or pin it on the map.');
  }

  try {
    const pos = await getPositionPromise({
      enableHighAccuracy: true,
      timeout: 6000,
      maximumAge: 0,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy || 0),
    };
  } catch (err) {
    if (err?.code === 1) {
      throw new Error('Location permission was denied. Allow location access in your browser or search/pin your spot on the map.');
    }
    try {
      const fallback = await getPositionPromise({
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 60000,
      });
      return {
        latitude: fallback.coords.latitude,
        longitude: fallback.coords.longitude,
        accuracy: Math.round(fallback.coords.accuracy || 0),
      };
    } catch {
      throw new Error('Could not detect GPS on this device. Use "Change" to search your address or tap your spot on the map.');
    }
  }
}

export async function reverseGeocodePlace(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const primary =
      addr.suburb ||
      addr.neighbourhood ||
      addr.residential ||
      addr.road ||
      addr.village ||
      addr.town;
    const city = addr.city || addr.state_district || addr.state;
    if (primary && city) return `${primary}, ${city}`;
    if (primary) return primary;
    if (data?.display_name) {
      return data.display_name.split(',').slice(0, 2).join(', ').trim();
    }
    return null;
  } catch {
    return null;
  }
}

export async function searchPlaces(query) {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=in&q=${encodeURIComponent(trimmed)}`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) {
    throw new Error('Could not search places right now.');
  }
  const items = await res.json();
  return items.map((item) => ({
    id: String(item.place_id),
    name: item.display_name.split(',').slice(0, 3).join(', '),
    fullName: item.display_name,
    latitude: Number(item.lat),
    longitude: Number(item.lon),
  }));
}
