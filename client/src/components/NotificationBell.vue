<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Bell, CheckCheck, X } from 'lucide-vue-next';
import api from '../api';
import { authState } from '../auth';

const router = useRouter();
const opened = ref(false);
const notifications = ref([]);
const unreadCount = ref(0);
const loading = ref(false);
let pollTimer = null;

async function load() {
  if (!authState.user) { notifications.value = []; unreadCount.value = 0; return; }
  if (document.visibilityState === 'hidden' || loading.value) return;
  loading.value = true;
  try {
    const { data } = await api.get('/notifications');
    notifications.value = data.notifications || [];
    unreadCount.value = Number(data.unreadCount || 0);
  } catch { /* Notification panel should not block the rest of the application. */ }
  finally { loading.value = false; }
}
async function markAllRead() {
  try { await api.patch('/notifications/read-all'); await load(); }
  catch { /* The next refresh will show the current server state. */ }
}
async function openNotification(item) {
  if (!item.isRead) {
    try { await api.patch(`/notifications/${item.id}/read`); item.isRead = true; unreadCount.value = Math.max(0, unreadCount.value - 1); }
    catch { /* Leave the message visible if marking it read fails. */ }
  }
  opened.value = false;
  if (item.link) router.push(item.link);
}
watch(() => authState.user?.id, (id) => {
  if (id) load();
  else { notifications.value = []; unreadCount.value = 0; opened.value = false; }
}, { immediate: true });
function handleVisibilityChange() {
  if (document.visibilityState === 'visible') load();
}

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibilityChange);
  pollTimer = window.setInterval(load, 30000);
});
onBeforeUnmount(() => {
  if (pollTimer) window.clearInterval(pollTimer);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
});
</script>

<template>
  <div v-if="authState.user" class="notification-wrap">
    <button class="notification-toggle" type="button" title="Уведомления" aria-label="Уведомления" :aria-expanded="opened" @click="opened=!opened;opened&&load()">
      <Bell :size="18"/><span v-if="unreadCount" class="notification-count">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
    </button>
    <div v-if="opened" class="notification-dropdown">
      <div class="notification-heading"><strong>Уведомления</strong><div><button v-if="unreadCount" class="text-button" @click="markAllRead"><CheckCheck :size="14"/> Прочитать все</button><button class="icon-btn" title="Закрыть" @click="opened=false"><X :size="15"/></button></div></div>
      <div v-if="loading&&!notifications.length" class="notification-empty">Загружаем уведомления…</div>
      <div v-else-if="!notifications.length" class="notification-empty">Пока нет уведомлений</div>
      <button v-for="item in notifications" :key="item.id" class="notification-item" :class="{unread:!item.isRead}" @click="openNotification(item)">
        <span class="notification-dot"></span><span class="notification-copy"><strong>{{ item.title }}</strong><small>{{ item.message }}</small><time>{{ new Date(item.createdAt).toLocaleString('ru-RU') }}</time></span>
      </button>
    </div>
  </div>
</template>
