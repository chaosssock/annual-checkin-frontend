<template>
  <div class="admin-page">
    <!-- 登录 -->
    <div v-if="!staff.isLogin" class="login-wrap">
      <el-card class="login-card card">
        <div class="login-brand">
          <div class="login-mark">年</div>
          <h1>晚会签到 · 管理后台</h1>
          <p class="muted">管理员登录</p>
        </div>
        <el-form @submit.prevent="onLogin" label-position="top">
          <el-form-item label="账号">
            <el-input v-model="username" size="large" placeholder="admin" autocomplete="username" :disabled="logging" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="password" type="password" size="large" placeholder="请输入密码" show-password
                      autocomplete="current-password" :disabled="logging" @keyup.enter="onLogin" />
          </el-form-item>
          <el-alert v-if="loginError" :title="loginError" type="error" show-icon :closable="false" class="login-error" />
          <el-button type="primary" size="large" class="login-btn" :loading="logging" @click="onLogin">登录后台</el-button>
        </el-form>
        <div class="login-tip muted">
          提示：演示账号 admin / 123456<br />
          <RouterLink to="/staff">前往工作人员端 →</RouterLink>
        </div>
      </el-card>
    </div>

    <!-- 后台主体 -->
    <div v-else class="admin-shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <span class="brand-mark">年</span>
          <span>晚会签到 · 后台</span>
        </div>
        <el-menu :default-active="activeMenu" class="side-menu" @select="onMenu">
          <el-menu-item index="overview">
            <el-icon><DataBoard /></el-icon><span>数据概览</span>
          </el-menu-item>
          <el-menu-item index="roster">
            <el-icon><User /></el-icon><span>员工名单</span>
          </el-menu-item>
          <el-menu-item index="checkins">
            <el-icon><List /></el-icon><span>签到记录</span>
          </el-menu-item>
          <el-menu-item v-if="staff.isAdmin" index="review">
            <el-icon><Stamp /></el-icon><span>内容审核</span>
          </el-menu-item>
          <el-menu-item v-if="staff.isAdmin" index="lottery">
            <el-icon><Trophy /></el-icon><span>抽奖管理</span>
          </el-menu-item>
          <el-menu-item index="config">
            <el-icon><Setting /></el-icon><span>系统配置</span>
          </el-menu-item>
        </el-menu>
        <div class="sidebar-footer muted">v1.0 · 年度晚会</div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-title">{{ menuTitle }}</div>
          <div class="topbar-right">
            <el-tag :type="staff.isAdmin ? 'warning' : 'success'" effect="dark" size="small">
              {{ staff.isAdmin ? '管理员' : '工作人员' }}
            </el-tag>
            <span>{{ staff.displayName }}</span>
            <el-button text bg size="small" @click="onLogout">退出</el-button>
          </div>
        </header>

        <main class="content">
          <OverviewPanel v-show="activeMenu === 'overview'" ref="overviewRef" />
          <RosterPanel v-show="activeMenu === 'roster'" ref="rosterRef" />
          <CheckinsPanel v-show="activeMenu === 'checkins'" ref="checkinsRef" />
          <ReviewPanel v-if="staff.isAdmin" v-show="activeMenu === 'review'" ref="reviewRef" />
          <LotteryPanel v-if="staff.isAdmin" v-show="activeMenu === 'lottery'" ref="lotteryRef" />
          <ConfigPanel v-show="activeMenu === 'config'" ref="configRef" />
        </main>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { DataBoard, User, List, Stamp, Trophy, Setting } from '@element-plus/icons-vue'
import { RouterLink } from 'vue-router'
import { useStaffStore } from '@/stores/staff'
import { ApiError } from '@/api/request'
import OverviewPanel from './components/OverviewPanel.vue'
import RosterPanel from './components/RosterPanel.vue'
import CheckinsPanel from './components/CheckinsPanel.vue'
import ReviewPanel from './components/ReviewPanel.vue'
import LotteryPanel from './components/LotteryPanel.vue'
import ConfigPanel from './components/ConfigPanel.vue'

const staff = useStaffStore()

// 登录
const username = ref('')
const password = ref('')
const logging = ref(false)
const loginError = ref('')
async function onLogin() {
  if (!username.value.trim() || !password.value) { loginError.value = '请输入账号和密码'; return }
  loginError.value = ''; logging.value = true
  try {
    await staff.login(username.value.trim(), password.value)
    ElMessage.success('登录成功')
    username.value = ''; password.value = ''
  } catch (e) {
    loginError.value = e instanceof ApiError ? e.message : '登录失败，请稍后重试'
  } finally { logging.value = false }
}
async function onLogout() {
  await staff.logout()
  ElMessage.info('已退出')
}

// 菜单
const activeMenu = ref('overview')
const menuTitle = computed(() => ({
  overview: '数据概览', roster: '员工名单', checkins: '签到记录',
  review: '内容审核', lottery: '抽奖管理', config: '系统配置',
}[activeMenu.value] || '管理后台'))

function onMenu(index: string) {
  activeMenu.value = index
  // 切到菜单时刷新对应面板数据
  const target = {
    overview: overviewRef, roster: rosterRef, checkins: checkinsRef,
    review: reviewRef, lottery: lotteryRef, config: configRef,
  }[index]
  target?.value?.reload?.()
}

const overviewRef = ref<InstanceType<typeof OverviewPanel> | null>(null)
const rosterRef = ref<InstanceType<typeof RosterPanel> | null>(null)
const checkinsRef = ref<InstanceType<typeof CheckinsPanel> | null>(null)
const reviewRef = ref<InstanceType<typeof ReviewPanel> | null>(null)
const lotteryRef = ref<InstanceType<typeof LotteryPanel> | null>(null)
const configRef = ref<InstanceType<typeof ConfigPanel> | null>(null)

onMounted(() => {
  // staff 角色无权限访问名单/审核/抽奖等后台模块，引导到工作人员端
  if (staff.isLogin && !staff.isAdmin) {
    ElMessage.warning('工作人员账号请使用工作人员端')
  }
})
</script>

<style scoped>
.admin-page { min-height: 100dvh; background: var(--bg); }

/* 登录 */
.login-wrap { min-height: 100dvh; display: grid; place-items: center; padding: 24px;
  background: radial-gradient(circle at 50% 0%, rgba(212,175,55,.16), transparent 55%),
              linear-gradient(160deg, var(--brand-deep) 0%, #2b2320 45%, var(--bg) 45%); }
.login-card { width: 100%; max-width: 420px; padding: 28px 30px 24px; }
.login-brand { text-align: center; margin-bottom: 22px; }
.login-mark { width: 52px; height: 52px; margin: 0 auto 12px; border-radius: 14px; display: grid; place-items: center;
  background: var(--brand); color: #fff; font-size: 26px; font-weight: 700; box-shadow: 0 6px 18px rgba(124,29,43,.3); }
.login-brand h1 { margin: 0; font-size: 20px; }
.login-brand p { margin: 6px 0 0; font-size: 13px; }
.login-error { margin-bottom: 14px; }
.login-btn { width: 100%; }
.login-tip { text-align: center; font-size: 12px; margin-top: 14px; line-height: 1.8; }
.login-tip a { color: var(--brand); }

/* 主体布局 */
.admin-shell { display: flex; min-height: 100dvh; }
.sidebar { width: 220px; flex-shrink: 0; background: var(--brand-deep); color: #fff; display: flex; flex-direction: column; position: sticky; top: 0; height: 100dvh; }
.sidebar-brand { height: 60px; display: flex; align-items: center; gap: 10px; padding: 0 20px; font-size: 15px; font-weight: 600; border-bottom: 1px solid rgba(255,255,255,.12); }
.brand-mark { width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; background: var(--gold); color: var(--brand-deep); font-weight: 700; }
.side-menu { flex: 1; border: none; background: transparent; padding: 12px 0; }
.side-menu :deep(.el-menu-item) { color: rgba(255,255,255,.8); }
.side-menu :deep(.el-menu-item:hover) { background: rgba(255,255,255,.08); }
.side-menu :deep(.el-menu-item.is-active) { background: rgba(255,255,255,.16); color: #fff; }
.sidebar-footer { padding: 16px 20px; font-size: 11px; color: rgba(255,255,255,.5); border-top: 1px solid rgba(255,255,255,.12); }

.main-area { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.topbar { height: 60px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
  padding: 0 24px; background: var(--card); border-bottom: 1px solid var(--line); }
.topbar-title { font-size: 17px; font-weight: 600; }
.topbar-right { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.content { flex: 1; padding: 20px 24px 48px; overflow-x: hidden; }

@media (max-width: 900px) {
  .sidebar { width: 64px; }
  .sidebar-brand span:last-child, .side-menu :deep(.el-menu-item span), .sidebar-footer { display: none; }
  .content { padding: 16px 12px 40px; }
}
</style>
