<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api';
import { setSession } from '../auth';
const router=useRouter();
const lastName=ref(''), firstName=ref(''), middleName=ref(''), email=ref(''), phone=ref(''), password=ref('');
const hasSecondParent=ref(false), secondParentLastName=ref(''), secondParentFirstName=ref(''), secondParentMiddleName=ref(''), secondParentEmail=ref(''), secondParentPhone=ref('');
const error=ref(''), busy=ref(false);
async function submit(){
  error.value='';
  if(!lastName.value.trim()||!firstName.value.trim()||!middleName.value.trim()){error.value='Заполните ФИО первого родителя';return;}
  if(hasSecondParent.value && (!secondParentLastName.value.trim()||!secondParentFirstName.value.trim()||!secondParentMiddleName.value.trim()||!secondParentEmail.value.trim()||!secondParentPhone.value.trim())){error.value='Заполните все поля второго родителя';return;}
  if(password.value.length<8 || !/[a-zа-я]/i.test(password.value) || !/[A-ZА-Я]/.test(password.value) || !/\d/.test(password.value)){error.value='Пароль должен содержать минимум 8 символов, заглавную и строчную буквы и цифру';return;}
  busy.value=true;
  try {
    const payload={lastName:lastName.value,firstName:firstName.value,middleName:middleName.value,email:email.value,phone:phone.value,password:password.value,hasSecondParent:hasSecondParent.value};
    if(hasSecondParent.value) Object.assign(payload,{secondParentLastName:secondParentLastName.value,secondParentFirstName:secondParentFirstName.value,secondParentMiddleName:secondParentMiddleName.value,secondParentEmail:secondParentEmail.value,secondParentPhone:secondParentPhone.value});
    const {data}=await api.post('/auth/register',payload); setSession(data); router.push('/account');
  } catch(e){error.value=e.response?.data?.message||'Не удалось зарегистрироваться';} finally{busy.value=false;}
}
</script>
<template>
<div class="auth-wrap"><form class="auth-card register-card" @submit.prevent="submit">
  <p class="eyebrow">KIDSCONNECT</p><h1>Создать аккаунт</h1><p class="muted">Данные родителей для связи по занятиям детей</p>
  <h3>Первый родитель</h3>
  <label>Фамилия<input v-model.trim="lastName" required maxlength="40" autocomplete="family-name" placeholder="Иванов"/></label>
  <label>Имя<input v-model.trim="firstName" required maxlength="40" autocomplete="given-name" placeholder="Иван"/></label>
  <label>Отчество<input v-model.trim="middleName" required maxlength="40" placeholder="Иванович"/></label>
  <label>Email<input v-model.trim="email" type="email" required maxlength="160" autocomplete="email" placeholder="example@mail.ru"/></label>
  <label>Телефон<input v-model.trim="phone" type="tel" required pattern="^[+()0-9 -]{10,25}$" placeholder="+7 900 123-45-67"/></label>
  <label class="check-label"><input v-model="hasSecondParent" type="checkbox"/> Указать второго родителя</label>
  <section v-if="hasSecondParent" class="second-parent-fields">
    <h3>Второй родитель</h3>
    <label>Фамилия<input v-model.trim="secondParentLastName" required maxlength="40" placeholder="Иванова"/></label>
    <label>Имя<input v-model.trim="secondParentFirstName" required maxlength="40" placeholder="Мария"/></label>
    <label>Отчество<input v-model.trim="secondParentMiddleName" required maxlength="40" placeholder="Петровна"/></label>
    <label>Email<input v-model.trim="secondParentEmail" type="email" required maxlength="160" placeholder="адрес электронной почты"/></label>
    <label>Телефон<input v-model.trim="secondParentPhone" type="tel" required pattern="^[+()0-9 -]{10,25}$" placeholder="+7 900 123-45-67"/></label>
  </section>
  <label>Пароль<input v-model="password" type="password" minlength="8" maxlength="72" required autocomplete="new-password" placeholder="Минимум 8 символов, буквы и цифра"/></label>
  <p v-if="error" class="error-text">{{ error }}</p><button class="button wide" :disabled="busy">{{ busy?'Создаём аккаунт…':'Зарегистрироваться' }}</button>
  <p class="auth-bottom">Уже есть аккаунт? <RouterLink to="/login">Войти</RouterLink></p>
</form></div>
</template>
