import Constants from 'expo-constants';

import type { ChatMessage, JoinResponse, RoomStateEvent } from '@/navigation/types';

function getExpoHostName(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.hostUri ??
    Constants.manifest2?.extra?.expoGo?.developer?.hostUri ??
    null;

  if (!hostUri) {
    return null;
  }

  try {
    return new URL(hostUri.includes('://') ? hostUri : `exp://${hostUri}`).hostname;
  } catch {
    return hostUri.split(':')[0]?.split('/')[0] ?? null;
  }
}

function getApiUrl(): string {
  const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const isLocalhostValue =
    !configuredApiUrl ||
    configuredApiUrl === 'http://localhost:8000' ||
    configuredApiUrl === 'http://127.0.0.1:8000';

  if (!isLocalhostValue) {
    return configuredApiUrl.replace(/\/$/, '');
  }

  const hostName = getExpoHostName();
  if (hostName && hostName !== 'localhost' && hostName !== '127.0.0.1') {
    return `http://${hostName}:8000`;
  }

  return 'http://localhost:8000';
}

export const API_URL = getApiUrl();
export const WS_URL = API_URL.replace(/^http/, 'ws');

export async function joinRoom(payload: {
  name: string;
  room: string;
  language: 'vi' | 'en';
}): Promise<JoinResponse> {
  const response = await fetch(`${API_URL}/join`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.detail ?? 'Join failed');
  }

  return response.json();
}

export async function fetchRoomMessages(roomCode: string): Promise<ChatMessage[]> {
  const response = await fetch(`${API_URL}/rooms/${roomCode}/messages`);
  if (!response.ok) {
    return [];
  }

  const payload = (await response.json()) as { messages?: ChatMessage[] };
  return payload.messages ?? [];
}

export function buildSocketUrl(roomCode: string, params: { name: string; language: 'vi' | 'en' }): string {
  const query = new URLSearchParams({ name: params.name, language: params.language });
  return `${WS_URL}/ws/${roomCode}?${query.toString()}`;
}

export function parseSocketEvent(data: string): ChatMessage | RoomStateEvent | { type: 'error'; message: string } | null {
  try {
    return JSON.parse(data) as ChatMessage | RoomStateEvent | { type: 'error'; message: string };
  } catch {
    return null;
  }
}
