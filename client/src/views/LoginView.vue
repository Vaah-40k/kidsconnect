<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api';
import { setSession } from '../auth';
const router=useRouter(), email=ref(''), password=ref(''), error=ref(''), busy=ref(false);
async function submit(){
  busy.value=true; error.value='';
  try { const {data}=await api.post('/auth/login',{email:email.value,password:password.value}); setSession(data); router.push(data.user.role==='admin'?'/admin':'/account'); }
  catch(e){error.value=e.response?.data?.message||'Не удалось войти';} finally{busy.value=false;}
}
</script>
<template><div class="auth-wrap"><form class="auth-card" @submit.prevent="submit"><p class="eyebrow">KIDSCONNECT</p><h1>С возвращением!</h1><p class="muted">Войдите, чтобы управлять записями</p><label>Email<input v-model="email" type="email" maxlength="160" required placeholder="example@mail.ru"/></label><label>Пароль<input v-model="password" type="password" maxlength="72" required placeholder="Ваш пароль"/></label><p v-if="error" class="error-text">{{ error }}</p><button class="button wide" :disabled="busy">{{ busy?'Входим…':'Войти' }}</button><p class="auth-bottom">Нет аккаунта? <RouterLink to="/register">Зарегистрироваться</RouterLink></p></form></div></template>
