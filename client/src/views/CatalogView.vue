<script setup>
import { ref, onMounted, watch } from 'vue';
import { Search, SlidersHorizontal, MapPin, X } from 'lucide-vue-next';
import api from '../api';
import ClubCard from '../components/ClubCard.vue';
const clubs = ref([]), categories = ref([]), loading = ref(true), error = ref('');
const filters = ref({ q:'', city:'', category:'', age:'', maxPrice:'' });
let timer;
async function load(){
  loading.value=true; error.value='';
  try { const {data}=await api.get('/clubs',{params:Object.fromEntries(Object.entries(filters.value).filter(([,v])=>v!==''))}); clubs.value=data; }
  catch(e){ error.value=e.response?.data?.message || 'Не удалось загрузить кружки'; }
  finally { loading.value=false; }
}
function reset(){ filters.value={q:'',city:'',category:'',age:'',maxPrice:''}; load(); }
watch(filters,()=>{ clearTimeout(timer); timer=setTimeout(load,300); },{deep:true});
onMounted(async()=>{ await Promise.all([load(),api.get('/clubs/meta/categories').then(r=>categories.value=r.data).catch(()=>{})]); });
</script>
<template>
  <div class="page-shell catalog-layout">
    <section class="catalog-main">
      <div class="page-heading">
        <div><p class="eyebrow">KIDSCONNECT · ВАШ ГОРОД</p><h1>Найдите занятие по душе</h1><p class="subheading">Кружки и секции, в которых дети раскрывают свои таланты</p></div>
        <div class="heading-count"><strong>{{ clubs.length }}</strong><span>кружков найдено</span></div>
      </div>
      <div class="search-panel">
        <label class="search-box"><Search :size="19"/><input v-model="filters.q" placeholder="Название кружка, направление или адрес"/></label>
        <button class="button" @click="load"><Search :size="16"/> Найти</button>
      </div>
      <div class="section-toolbar"><h2>Все кружки</h2><span class="muted">Подберите удобное занятие для ребёнка</span></div>
      <div v-if="loading" class="state-card">Загружаем кружки…</div>
      <div v-else-if="error" class="state-card error-text">{{ error }}</div>
      <div v-else-if="!clubs.length" class="state-card">По вашему запросу ничего не найдено. Попробуйте изменить фильтры.</div>
      <div v-else class="club-list"><ClubCard v-for="club in clubs" :key="club.id" :club="club"/></div>
    </section>
    <aside class="filter-sidebar">
      <div class="sidebar-title"><div><SlidersHorizontal :size="18"/> <strong>Фильтры</strong></div><button class="text-button" @click="reset">Сбросить</button></div>
      <div class="filter-group"><label>Местоположение</label><div class="field-icon"><MapPin :size="16"/><input v-model="filters.city" placeholder="Город или район"/></div></div>
      <div class="filter-group"><label>Направление</label><select v-model="filters.category"><option value="">Все направления</option><option v-for="c in categories" :key="c.id" :value="c.slug">{{ c.name }}</option></select></div>
      <div class="filter-group"><label>Возраст ребёнка</label><select v-model="filters.age"><option value="">Любой возраст</option><option v-for="n in 17" :key="n" :value="n+1">{{ n+1 }} лет</option></select></div>
      <div class="filter-group"><label>Стоимость до (₽ / месяц)</label><input v-model="filters.maxPrice" type="number" min="0" placeholder="Например, 3000"/></div>
      <div class="sidebar-note"><strong>Не знаете, что выбрать?</strong><p>Начните с интересов ребёнка — мы поможем найти подходящее направление.</p></div>
    </aside>
  </div>
</template>
