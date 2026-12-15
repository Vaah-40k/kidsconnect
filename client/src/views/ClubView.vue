<script setup>
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, MapPin, Users, Clock, CalendarDays, CheckCircle2 } from 'lucide-vue-next';
import api from '../api';
import { authState } from '../auth';
const route=useRoute(), router=useRouter(), club=ref(null), children=ref([]), selectedChild=ref(''), selectedGroup=ref(''), note=ref(''), message=ref(''), error=ref('');
const hasCoordinates=computed(()=>club.value?.latitude!==null&&club.value?.latitude!==undefined&&club.value?.latitude!==''&&club.value?.longitude!==null&&club.value?.longitude!==undefined&&club.value?.longitude!==''&&Number.isFinite(Number(club.value.latitude))&&Number.isFinite(Number(club.value.longitude)));
const mapFrameUrl=computed(()=>{if(!hasCoordinates.value)return '';const lat=Number(club.value.latitude),lon=Number(club.value.longitude),pad=0.006;return `https://www.openstreetmap.org/export/embed.html?bbox=${lon-pad}%2C${lat-pad}%2C${lon+pad}%2C${lat+pad}&layer=mapnik&marker=${lat}%2C${lon}`;});
const mapLink=computed(()=>hasCoordinates.value?`https://www.openstreetmap.org/?mlat=${club.value.latitude}&mlon=${club.value.longitude}#map=16/${club.value.latitude}/${club.value.longitude}`:'#');
onMounted(async()=>{
  try { club.value=(await api.get(`/clubs/${route.params.id}`)).data; }
  catch(e){ error.value='Не удалось загрузить информацию о кружке'; }
  if(authState.user) api.get('/children').then(r=>children.value=r.data).catch(()=>{});
});
function scrollToForm(){ document.getElementById('enroll-form')?.scrollIntoView({behavior:'smooth'}); }
async function enroll(){
  message.value=''; error.value='';
  if(!authState.user) return router.push('/login');
  if(!children.value.length){ error.value='Сначала добавьте ребёнка в личном кабинете'; return; }
  try {
    await api.post('/enrollments',{childId:Number(selectedChild.value),clubId:club.value.id,groupId:selectedGroup.value?Number(selectedGroup.value):null,note:note.value});
    message.value='Заявка отправлена! Она появится в личном кабинете.';
  } catch(e){ error.value=e.response?.data?.message || 'Не удалось отправить заявку'; }
}
</script>
<template>
  <div class="page-shell detail-page" v-if="club">
    <button class="back-link" @click="router.push('/')"><ArrowLeft :size="16"/> Назад к кружкам</button>
    <div class="detail-topline"><div><p class="eyebrow">{{ club.Category?.name || club.category?.name }} · {{ club.city }}</p><h1>{{ club.title }}</h1></div><span class="status-label">Набор открыт</span></div>
    <section class="detail-hero">
      <div class="detail-image"><img v-if="club.image" :src="club.image" :alt="club.title"/><div v-else class="photo-placeholder large"><Users :size="54"/><span>{{ club.Category?.name || club.category?.name }}</span></div></div>
      <div class="detail-summary"><span class="category-label">Набор открыт</span><h2>{{ club.title }}</h2><p>{{ club.description }}</p><div class="summary-line"><MapPin :size="16"/> {{ club.address }}, {{ club.city }}</div><div class="summary-line"><Users :size="16"/> Возраст: {{ club.ageFrom }}–{{ club.ageTo }} лет</div><div class="summary-line"><CheckCircle2 :size="16"/> {{ club.level || 'Подходит начинающим' }}</div><div class="detail-price">{{ Number(club.price).toLocaleString('ru-RU') }} ₽ <small>/ месяц</small></div><button class="button" @click="scrollToForm">Записаться</button></div>
    </section>
    <div class="detail-grid">
      <section class="content-panel"><h3>ГРУППЫ</h3><div v-for="g in club.Groups" :key="g.id" class="group-line"><div><strong>{{ g.title }}</strong><p>{{ g.ageLabel }} · до {{ g.capacity }} детей</p></div><span>{{ (g.weekdays||[]).join(', ') }}</span></div></section>
      <section class="content-panel"><h3>РАСПИСАНИЕ ЗАНЯТИЙ</h3><div v-for="g in club.Groups" :key="g.id" class="schedule-line"><span>{{ (g.weekdays||[]).join(', ') }}</span><b v-for="t in g.timeSlots||[]" :key="t" class="time-chip">{{ t }}</b></div></section>
    </div>
    <section class="content-panel description-panel"><h3>ОПИСАНИЕ</h3><p>{{ club.description }}</p><p><MapPin :size="14"/> {{ club.address }}, {{ club.city }}</p></section>
    <section class="content-panel map-panel"><div class="panel-heading"><h3>РАСПОЛОЖЕНИЕ</h3><a v-if="hasCoordinates" :href="mapLink" target="_blank" rel="noopener noreferrer">Открыть карту</a></div><iframe v-if="hasCoordinates" :src="mapFrameUrl" title="Расположение кружка на карте" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe><p v-else class="muted">Координаты этого кружка ещё не указаны. Администратор может добавить широту и долготу в карточке кружка или при импорте Excel.</p></section>
    <section class="content-panel program-panel"><h3>СОДЕРЖАНИЕ ПРОГРАММЫ</h3><p v-if="club.interests?.length" class="interest-tags"><span v-for="interest in club.interests" :key="interest">{{ interest }}</span></p><p><strong>{{ club.level || 'Базовый уровень' }}</strong></p><ul><li v-for="(item,i) in (club.program||'Знакомство с направлением; Практические занятия; Развитие навыков').split(';')" :key="i">{{ item.trim() }}</li></ul></section>
    <section id="enroll-form" class="content-panel enroll-panel"><h3>ЗАПИСЬ НА ЗАНЯТИЯ</h3><p class="muted">Оставьте заявку, и представитель кружка свяжется с вами.</p>
      <div v-if="message" class="success-message">{{ message }}</div><div v-if="error" class="error-text">{{ error }}</div>
      <div class="enroll-fields"><label>Ребёнок<select v-model="selectedChild"><option value="">Выберите ребёнка</option><option v-for="c in children" :key="c.id" :value="c.id">{{ c.name }}</option></select></label><label>Группа<select v-model="selectedGroup"><option value="">Любая подходящая группа</option><option v-for="g in club.Groups" :key="g.id" :value="g.id">{{ g.title }}</option></select></label><label class="full-field">Комментарий<input v-model.trim="note" maxlength="500" placeholder="Дополнительная информация (необязательно)"/></label></div>
      <button class="button" @click="enroll">Отправить заявку</button>
      <p v-if="!authState.user" class="muted small-note">Для записи необходимо войти или зарегистрироваться.</p>
    </section>
  </div>
  <div v-else class="page-shell state-card">{{ error || 'Загружаем информацию…' }}</div>
</template>
