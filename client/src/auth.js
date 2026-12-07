import { reactive } from 'vue';
export const authState = reactive({ user: JSON.parse(localStorage.getItem('kc_user') || 'null') });
export function setSession(data) {
  localStorage.setItem('kc_token', data.token);
  localStorage.setItem('kc_user', JSON.stringify(data.user));
  authState.user = data.user;
}
export function clearSession() {
  localStorage.removeItem('kc_token'); localStorage.removeItem('kc_user'); authState.user = null;
}
