export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? 'http://127.0.0.1:8001';

type QueryValue = string | number | undefined;

async function parsePayload(response: Response) {
  return response.json().catch(() => ({}));
}

function requestError(payload: Record<string, unknown>, status: number) {
  return new Error(
    String(payload.detail || payload.error || payload.message || `Request failed with ${status}`),
  );
}

export async function getJson<T>(path: string, params?: Record<string, QueryValue>) {
  const url = new URL(`${API_BASE_URL}${path}`);

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    credentials: 'include',
  });
  const payload = await parsePayload(response);

  if (!response.ok) {
    throw requestError(payload, response.status);
  }

  return payload as T;
}

export async function postJson<T>(path: string, body?: Record<string, unknown>) {
  return bodyJson<T>('POST', path, body);
}

export async function patchJson<T>(path: string, body?: Record<string, unknown>) {
  return bodyJson<T>('PATCH', path, body);
}

export async function deleteJson<T>(path: string) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  const payload = await parsePayload(response);

  if (!response.ok) {
    throw requestError(payload, response.status);
  }

  return payload as T;
}

async function bodyJson<T>(method: 'PATCH' | 'POST', path: string, body?: Record<string, unknown>) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await parsePayload(response);

  if (!response.ok) {
    throw requestError(payload, response.status);
  }

  return payload as T;
}
