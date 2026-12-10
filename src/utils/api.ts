import type { TrainCategory, UserRole, UserSession } from '../types/railway';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function loginRole(params: {
  name: string;
  role: UserRole;
  assignedStation: string;
}): Promise<UserSession> {
  const session = await apiFetch<UserSession>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAuthToken(session.token);
  return session;
}

export function formatMinutesIST(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function categoryLabel(cat: TrainCategory): string {
  switch (cat) {
    case 'VandeBharat_Rajdhani':
      return 'Rajdhani / VB';
    case 'Mail_Express':
      return 'Mail / Express';
    case 'Passenger_MEMU':
      return 'Passenger / MEMU';
    case 'Freight':
      return 'Freight';
  }
}

export function categoryShort(cat: TrainCategory): string {
  switch (cat) {
    case 'VandeBharat_Rajdhani':
      return 'VB/RAJ';
    case 'Mail_Express':
      return 'EXP';
    case 'Passenger_MEMU':
      return 'MEMU';
    case 'Freight':
      return 'FRT';
  }
}
