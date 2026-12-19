import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'checkin', component: () => import('@/views/checkin/CheckinView.vue'), meta: { title: '年会签到' } },
    { path: '/staff', name: 'staff', component: () => import('@/views/staff/StaffView.vue'), meta: { title: '工作人员' } },
    { path: '/screen', name: 'screen', component: () => import('@/views/screen/ScreenView.vue'), meta: { title: '大屏看板' } },
    { path: '/admin', name: 'admin', component: () => import('@/views/admin/AdminView.vue'), meta: { title: '管理后台' } },
  ],
})

/**
 * 仅签到端需要员工登录态。staff/admin 使用各自独立的 admin 登录（role 区分），
 * 大屏无需登录。这里对 / 做轻量守卫：未登录时由 CheckinView 自身展示登录页，
 * 因此不在路由层强制跳转，避免刷新后白屏。
 */
router.afterEach((to) => {
  if (to.meta.title) document.title = to.meta.title as string
})

export default router
