const TOKEN_KEY = 'padosi_resident_session';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function storeToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new Error('Could not reach Padosi right now. Please try again in a moment.');
  }

  if (res.status === 401) {
    if (token && !path.includes('/auth/login') && !path.includes('/auth/google')) {
      storeToken(null);
    }
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const fieldError = data?.errors ? Object.values(data.errors)[0] : null;
    const message = fieldError || data?.message || 'Something went wrong. Please try again.';
    throw new Error(message);
  }

  return data;
}

export const padosiApi = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  googleLogin: (payload) => request('/api/auth/google', { method: 'POST', body: JSON.stringify(payload) }),
  getGoogleConfig: () => request('/api/auth/google-config'),
  me: () => request('/api/auth/me'),
  updateLocation: (payload) => request('/api/auth/location', { method: 'PUT', body: JSON.stringify(payload) }),

  getPlatforms: () => request('/api/polls/platforms'),
  getNearbyPolls: ({ lat, lng, radiusMeters = 300, includeAllStatuses = false }) => {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radiusMeters: String(radiusMeters),
      includeAllStatuses: String(includeAllStatuses),
    });
    return request(`/api/polls/nearby?${params.toString()}`);
  },
  seedNearbyPolls: ({ latitude, longitude }) =>
    request('/api/polls/seed-nearby', {
      method: 'POST',
      body: JSON.stringify({ latitude, longitude }),
    }),
  getMyPolls: () => request('/api/polls/mine'),
  getPoll: (pollId, lat, lng) => {
    const params = lat != null && lng != null ? `?lat=${lat}&lng=${lng}` : '';
    return request(`/api/polls/${pollId}${params}`);
  },
  createPoll: (payload) => request('/api/polls', { method: 'POST', body: JSON.stringify(payload) }),
  joinPoll: (pollId, dropNote) =>
    request(`/api/polls/${pollId}/join`, {
      method: 'POST',
      body: JSON.stringify({ dropNote: dropNote || '' }),
    }),
  leavePoll: (pollId) => request(`/api/polls/${pollId}/leave`, { method: 'POST' }),
  updateStatus: (pollId, status) =>
    request(`/api/polls/${pollId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  updateSplitStrategy: (pollId, feeSplitStrategy) =>
    request(`/api/polls/${pollId}/strategy`, {
      method: 'PATCH',
      body: JSON.stringify({ feeSplitStrategy }),
    }),
  updateDropNote: (pollId, dropNote) =>
    request(`/api/polls/${pollId}/drop-note`, {
      method: 'PATCH',
      body: JSON.stringify({ dropNote }),
    }),
  updatePaymentDetails: (pollId, payload) =>
    request(`/api/polls/${pollId}/payment-details`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleSettlement: (pollId, participantId, settled) =>
    request(`/api/polls/${pollId}/participants/${participantId}/settlement`, {
      method: 'PATCH',
      body: JSON.stringify({ settled }),
    }),
  addNote: (pollId, message) =>
    request(`/api/polls/${pollId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  addCartItem: (pollId, payload) =>
    request(`/api/polls/${pollId}/cart/items`, { method: 'POST', body: JSON.stringify(payload) }),
  updateCartItem: (pollId, itemId, payload) =>
    request(`/api/polls/${pollId}/cart/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  updateHostItemStatus: (pollId, itemId, hostStatus) =>
    request(`/api/polls/${pollId}/cart/items/${itemId}/host-status`, {
      method: 'PATCH',
      body: JSON.stringify({ hostStatus }),
    }),
  removeCartItem: (pollId, itemId) =>
    request(`/api/polls/${pollId}/cart/items/${itemId}`, { method: 'DELETE' }),

  getCommunityMessages: ({ lat, lng, radiusMeters = 300 }) => {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radiusMeters: String(radiusMeters),
    });
    return request(`/api/community/messages?${params.toString()}`);
  },
  postCommunityMessage: (payload) =>
    request('/api/community/messages', { method: 'POST', body: JSON.stringify(payload) }),

  getMetrics: () => request('/api/metrics'),
};
