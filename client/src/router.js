import { createRouter, createWebHistory } from 'vue-router';
import { authState } from './auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./views/CatalogView.vue') },
    { path: '/clubs/:id', component: () => import('./views/ClubView.vue') },
    { path: '/login', component: () => import('./views/LoginView.vue') },
    { path: '/register', component: () => import('./views/RegisterView.vue') },
    { path: '/account', component: () => import('./views/AccountView.vue'), meta: { auth: true } },
    { path: '/admin', component: () => import('./views/AdminView.vue'), meta: { admin: true } }
  ],
  scrollBehavior: (to, from, savedPosition) => savedPosition || { top: 0 }
});

router.beforeEach(to => {
  if (to.meta.auth && !authState.user) return '/login';
  if (to.meta.auth && authState.user?.role === 'admin') return '/admin';
  if (to.meta.admin && authState.user?.role !== 'admin') return '/';
  return true;
});

export default router;
