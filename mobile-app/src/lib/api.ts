export const API_BASE = 'http://localhost:8000';

export interface AuthSession {
  access_token: string;
  user_id: string;
  username: string;
  full_name: string;
  role: 'KADER_DESA' | 'OPERATOR_TPS3R' | 'PENGEPUL' | 'ADMIN_DLH_KOPERASI';
  entity_ref_id: string | null;
}

export function getSession(): AuthSession | null {
  const raw = localStorage.getItem('tn_session');
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(session: AuthSession | null) {
  if (session) localStorage.setItem('tn_session', JSON.stringify(session));
  else localStorage.removeItem('tn_session');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof data?.detail === 'string'
        ? data.detail
        : data?.detail?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}
