import { reactive } from 'vue';

function readStoredUser() {
  try {
    const value = localStorage.getItem('kc_user');
    return value ? JSON.parse(value) : null;
  } catch {
    localStorage.removeItem('kc_user');
    localStorage.removeItem('kc_token');
    return null;
  }
}

export const authState = reactive({ user: readStoredUser() });

export function setSession(data) {
  if (!data?.token || !data?.user) throw new Error('Некорректный ответ авторизации');
  localStorage.setItem('kc_token', data.token);
  localStorage.setItem('kc_user', JSON.stringify(data.user));
  authState.user = data.user;
}

export function clearSession() {
  localStorage.removeItem('kc_token');
  localStorage.removeItem('kc_user');
  authState.user = null;
}
