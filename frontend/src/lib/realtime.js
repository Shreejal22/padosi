import { Client } from '@stomp/stompjs';
import { getStoredToken } from './api';

function buildWsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function createLiveUpdatesClient({ onPollEvent, onCommunityMessage, onConnectionChange }) {
  const token = getStoredToken();
  const client = new Client({
    brokerURL: buildWsUrl(),
    connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    reconnectDelay: 4000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    onConnect: () => {
      onConnectionChange?.(true);
      client.subscribe('/topic/polls/nearby', (frame) => {
        try {
          const event = JSON.parse(frame.body);
          onPollEvent?.(event);
        } catch {
          // Ignore malformed event
        }
      });
      client.subscribe('/topic/community', (frame) => {
        try {
          const msg = JSON.parse(frame.body);
          onCommunityMessage?.(msg);
        } catch {
          // Ignore malformed event
        }
      });
    },
    onDisconnect: () => {
      onConnectionChange?.(false);
    },
    onWebSocketClose: () => {
      onConnectionChange?.(false);
    },
    onStompError: () => {
      onConnectionChange?.(false);
    },
  });

  client.activate();
  return client;
}
