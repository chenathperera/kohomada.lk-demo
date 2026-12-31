type Answer<T> = { data: T; error?: undefined; field?: undefined } | { data?: undefined; error: string; field?: string };

/** Sends an admin request. Gives back the answer, or a message to show and the form field it is about. */
export async function send<T>(url: string, init: RequestInit): Promise<Answer<T>> {
  try {
    const response = await fetch(url, init);
    const body = await response.json().catch(() => null);
    if (response.ok) return { data: body as T };
    if (response.status === 401) return { error: 'Your session has ended. Sign in again in a new tab, then try again here.' };
    return { error: body?.error?.message ?? 'Something went wrong. Please try again.', field: body?.error?.fields?.[0] };
  } catch {
    return { error: 'Could not reach the server. Please try again.' };
  }
}
