<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { Search, SlidersHorizontal, MapPin } from 'lucide-vue-next';
import api from '../api';
import { authState } from '../auth';
import ClubCard from '../components/ClubCard.vue';

const PAGE_SIZE = 9;
const clubs = ref([]);
const categories = ref([]);
const availableInterests = ref([]);
const recommendations = ref([]);
const loading = ref(true);
const loadingMore = ref(false);
const hasMore = ref(false);
const totalClubs = ref(0);
const error = ref('');
const recommendationError = ref('');
const filters = ref({ q: '', city: '', category: '', age: '', maxPrice: '', interest: '' });

let debounceTimer = null;
let activeController = null;
let latestRequestId = 0;

function requestParams(page) {
  return {
    ...Object.fromEntries(Object.entries(filters.value).filter(([, value]) => value !== '')),
    page,
    limit: PAGE_SIZE
  };
}

async function load({ append = false } = {}) {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }

  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  const requestId = ++latestRequestId;
  const requestedPage = append ? Math.floor(clubs.value.length / PAGE_SIZE) + 1 : 1;

  loadingMore.value = append;
  if (!append) {
    loading.value = true;
    hasMore.value = false;
  }
  error.value = '';

  try {
    const { data } = await api.get('/clubs', {
      params: requestParams(requestedPage),
      signal: controller.signal
    });
    if (requestId !== latestRequestId) return;

    // Accept the legacy array response during rolling deployments.
    const result = Array.isArray(data)
      ? { items: data, total: data.length, hasMore: false }
      : { items: data.items || [], total: Number(data.total || 0), hasMore: Boolean(data.hasMore) };

    clubs.value = append ? [...clubs.value, ...result.items] : result.items;
    totalClubs.value = result.total;
    hasMore.value = result.hasMore;
  } catch (e) {
    if (e.code === 'ERR_CANCELED' || requestId !== latestRequestId) return;
    error.value = e.response?.data?.message || 'Не удалось загрузить кружки';
  } finally {
    if (requestId === latestRequestId) {
      loading.value = false;
      loadingMore.value = false;
      activeController = null;
    }
  }
}

async function loadRecommendations() {
  if (authState.user?.role !== 'parent') {
    recommendations.value = [];
    return;
  }
  recommendationError.value = '';
  try {
    const { data } = await api.get('/clubs/recommendations');
    recommendations.value = data.recommendations || [];
  } catch (e) {
    recommendationError.value = e.response?.data?.message || 'Не удалось загрузить рекомендации';
  }
}

function scheduleLoad() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => load(), 300);
}

function reset() {
  const hadFilters = Object.values(filters.value).some(Boolean);
  filters.value = { q: '', city: '', category: '', age: '', maxPrice: '', interest: '' };
  if (!hadFilters) load();
}

watch(filters, scheduleLoad, { deep: true });

onMounted(async () => {
  await Promise.all([
    load(),
    api.get('/clubs/meta/categories').then(r => { categories.value = r.data; }).catch(() => {}),
    api.get('/clubs/meta/interests').then(r => { availableInterests.value = r.data; }).catch(() => {}),
    loadRecommendations()
  ]);
});

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
  activeController?.abort();
});
</script>

<template>
  <div class="page-shell catalog-layout">
    <section class="catalog-main">
      <div class="page-heading">
        <div>
          <p class="eyebrow">KIDSCONNECT · ВАШ ГОРОД</p>
          <h1>Найдите занятие по душе</h1>
          <p class="subheading">Кружки и секции, в которых дети раскрывают свои таланты</p>
        </div>
        <div class="heading-count"><strong>{{ totalClubs }}</strong><span>кружков найдено</span></div>
      </div>
      <div class="search-panel">
        <label class="search-box"><Search :size="19"/><input v-model="filters.q" placeholder="Название кружка, направление или адрес" aria-label="Поиск кружков" @keyup.enter="load"/></label>
        <button class="button" type="button" @click="load"><Search :size="16"/> Найти</button>
      </div>

      <section v-if="authState.user?.role === 'parent'" class="recommendations-section">
        <div class="section-toolbar">
          <div>
            <h2>Подобрано для ваших детей</h2>
            <span class="muted">Учитываем возраст и интересы, указанные в личном кабинете</span>
          </div>
        </div>
        <p v-if="recommendationError" class="error-text" role="alert">{{ recommendationError }}</p>
        <p v-else-if="!recommendations.length" class="muted recommendation-empty">Пока нет подходящих рекомендаций. Добавьте ребёнка и его интересы в личном кабинете, а также проверьте, что у кружков заполнены теги интересов.</p>
        <div v-else class="club-list recommendation-list">
          <article v-for="club in recommendations" :key="`${club.id}-${club.matchedChild.id}`" class="recommendation-card">
            <div class="recommendation-caption"><strong>Для {{ club.matchedChild.name }}</strong><span>{{ club.recommendationReason }}</span></div>
            <ClubCard :club="club"/>
          </article>
        </div>
      </section>

      <div class="section-toolbar"><h2>Все кружки</h2><span class="muted">Подберите удобное занятие для ребёнка</span></div>
      <div v-if="loading && !clubs.length" class="state-card" role="status">Загружаем кружки…</div>
      <div v-else-if="error" class="state-card error-text" role="alert">{{ error }}</div>
      <div v-else-if="!clubs.length" class="state-card">По вашему запросу ничего не найдено. Попробуйте изменить фильтры.</div>
      <div v-else class="club-list"><ClubCard v-for="club in clubs" :key="club.id" :club="club"/></div>
      <div v-if="hasMore && !loading" class="load-more-wrap">
        <button class="button button-secondary" type="button" :disabled="loadingMore" @click="load({ append: true })">
          {{ loadingMore ? 'Загружаем…' : 'Показать ещё' }}
        </button>
      </div>
    </section>

    <aside class="filter-sidebar" aria-label="Фильтры каталога">
      <div class="sidebar-title"><div><SlidersHorizontal :size="18"/> <strong>Фильтры</strong></div><button class="text-button" type="button" @click="reset">Сбросить</button></div>
      <div class="filter-group"><label>Местоположение</label><div class="field-icon"><MapPin :size="16"/><input v-model="filters.city" placeholder="Город или район" aria-label="Город или район"/></div></div>
      <div class="filter-group"><label>Направление</label><select v-model="filters.category"><option value="">Все направления</option><option v-for="c in categories" :key="c.id" :value="c.slug">{{ c.name }}</option></select></div>
      <div class="filter-group"><label>Интерес ребёнка</label><select v-model="filters.interest"><option value="">Любые интересы</option><option v-for="interest in availableInterests" :key="interest" :value="interest">{{ interest }}</option></select></div>
      <div class="filter-group"><label>Возраст ребёнка</label><select v-model="filters.age"><option value="">Любой возраст</option><option v-for="n in 17" :key="n" :value="n+1">{{ n+1 }} лет</option></select></div>
      <div class="filter-group"><label>Стоимость до (₽ / месяц)</label><input v-model="filters.maxPrice" type="number" min="0" placeholder="Например, 3000"/></div>
      <div class="sidebar-note"><strong>Не знаете, что выбрать?</strong><p>Укажите интересы ребёнка в личном кабинете — подходящие кружки появятся в персональных рекомендациях.</p></div>
    </aside>
  </div>
</template>
