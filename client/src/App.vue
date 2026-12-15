<script setup>
import { useRouter } from 'vue-router';
import { authState, clearSession } from './auth';
import { UsersRound, LogOut, UserRound } from 'lucide-vue-next';
import NotificationBell from './components/NotificationBell.vue';
const router = useRouter();
function logout(){ clearSession(); router.push('/'); }
</script>

<template>
  <header class="topbar">
    <div class="topbar-inner">
      <RouterLink to="/" class="brand">
        <span class="brand-mark"><UsersRound :size="23" /></span>
        <span>KidsConnect</span>
      </RouterLink>
      <nav class="top-nav" aria-label="Основная навигация">
        <RouterLink to="/">Кружки</RouterLink>
        <RouterLink v-if="authState.user?.role === 'parent'" to="/account">Личный кабинет</RouterLink>
        <RouterLink v-if="authState.user?.role === 'admin'" to="/admin">Управление</RouterLink>
      </nav>
      <div class="user-actions">
        <template v-if="authState.user">
          <span class="user-name">{{ authState.user.name }}</span>
          <NotificationBell />
          <button class="icon-btn dark" title="Выйти" aria-label="Выйти из аккаунта" @click="logout"><LogOut :size="17"/></button>
        </template>
        <RouterLink v-else to="/login" class="login-link"><UserRound :size="16"/> Войти</RouterLink>
      </div>
    </div>
  </header>
  <main id="main-content" class="main"><RouterView /></main>
  <footer class="footer"><div class="footer-brand"><span>KidsConnect</span><p>Помогаем детям находить увлечения, раскрывать таланты и расти в кругу единомышленников.</p></div><div class="footer-links"><RouterLink to="/">Каталог кружков</RouterLink><RouterLink v-if="authState.user?.role==='parent'" to="/account">Личный кабинет</RouterLink><RouterLink v-if="!authState.user" to="/register">Стать частью KidsConnect</RouterLink></div><div class="footer-contact"><strong>Есть вопросы?</strong><a href="mailto:hello@kidsconnect.ru">hello@kidsconnect.ru</a><span>© {{new Date().getFullYear()}} KidsConnect</span></div></footer>
</template>
