<script setup>
import { MapPin, Users, Clock, ArrowUpRight } from 'lucide-vue-next';
defineProps({ club:Object });
</script>
<template>
  <article class="club-card">
    <div class="club-photo">
      <img v-if="club.image" :src="club.image" :alt="club.title || 'Фотография кружка'" loading="lazy" decoding="async" fetchpriority="low" width="145" height="136"/>
      <div v-else class="photo-placeholder"><Users :size="38"/><span>{{ club.Category?.name || club.category?.name || 'Занятия для детей' }}</span></div>
    </div>
    <div class="club-info">
      <div class="club-title-row"><span class="category-label">{{ club.Category?.name || club.category?.name }}</span><span class="status-label">Набор открыт</span></div>
      <RouterLink :to="`/clubs/${club.id}`" class="club-title">{{ club.title }}</RouterLink>
      <p class="club-description">{{ club.description }}</p>
      <div class="club-meta">
        <span><Users :size="14"/> {{ club.ageFrom }}–{{ club.ageTo }} лет</span>
        <span><MapPin :size="14"/> {{ club.address }}</span>
        <span><Clock :size="14"/> Расписание уточняется</span>
      </div>
      <div class="club-bottom">
        <strong class="price">{{ Number(club.price).toLocaleString('ru-RU') }} ₽ <small>/ месяц</small></strong>
        <RouterLink :to="`/clubs/${club.id}`" class="button button-small">Подробнее <ArrowUpRight :size="15"/></RouterLink>
      </div>
    </div>
  </article>
</template>
