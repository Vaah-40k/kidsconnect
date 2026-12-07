import { createRouter, createWebHistory } from 'vue-router';
import CatalogView from './views/CatalogView.vue';
import ClubView from './views/ClubView.vue';
import LoginView from './views/LoginView.vue';
import RegisterView from './views/RegisterView.vue';
import AccountView from './views/AccountView.vue';
import AdminView from './views/AdminView.vue';
import { authState } from './auth';
const router = createRouter({
  history:createWebHistory(),
  routes:[
    { path:'/', component:CatalogView },
    { path:'/clubs/:id', component:ClubView },
    { path:'/login', component:LoginView },
    { path:'/register', component:RegisterView },
    { path:'/account', component:AccountView, meta:{ auth:true } },
    { path:'/admin', component:AdminView, meta:{ admin:true } }
  ],
  scrollBehavior:()=>({top:0})
});
router.beforeEach(to => {
  if (to.meta.auth && !authState.user) return '/login';
  if (to.meta.auth && authState.user?.role === 'admin') return '/admin';
  if (to.meta.admin && authState.user?.role !== 'admin') return '/';
});
export default router;
