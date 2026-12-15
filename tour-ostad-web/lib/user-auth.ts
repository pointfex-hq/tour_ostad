import { apiFetch } from '@/lib/api-client';
import { USER_STORE_KEYS } from '@/lib/user-store';

export async function logoutUser() {
  try {
    window.localStorage.removeItem(USER_STORE_KEYS.session);
    await apiFetch('/auth/logout', { method: 'POST' });
  } catch {
    // Continue to login if local cleanup or the logout request fails.
  }
  window.location.assign('/auth/login');
}
