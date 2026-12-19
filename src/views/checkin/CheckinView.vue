<template>
  <div class="checkin-page">
    <!-- 未登录 -->
    <LoginView v-if="!auth.isLogin" @logged-in="onLoggedIn" />

    <!-- 已登录：签到中 / 成功 -->
    <div v-else class="main-wrap">
      <header class="topbar">
        <span class="hello">你好，{{ auth.employee?.name || '同事' }}</span>
        <van-button size="mini" plain round @click="onLogout">退出</van-button>
      </header>

      <!-- 未签到：签到卡片 -->
      <template v-if="!checked">
        <section class="card checkin-card">
          <h2>签到入场</h2>
          <p class="dept muted">{{ auth.employee?.deptName || '欢迎参加年度晚会' }}</p>

          <div v-if="checkLoading" class="check-loading">
            <van-loading size="28px">正在签到…</van-loading>
          </div>

          <template v-else>
            <div v-if="geoStatus !== 'idle'" class="geo-hint" :class="'geo-' + geoStatus">
              <span v-if="geoStatus === 'locating'"><van-loading size="16px" /> 正在获取定位…</span>
              <span v-else-if="geoStatus === 'ok'">✓ 已获取定位</span>
              <span v-else>定位不可用，请用动态码签到</span>
            </div>

            <van-button round block type="primary" class="primary-btn" @click="onGeoCheckin">
              定位快速签到
            </van-button>

            <div class="divider"><span>或</span></div>

            <van-field
              v-model="dynamicCode"
              label="动态码"
              placeholder="输入大屏上的 4 位动态码"
              :maxlength="6"
              inputmode="numeric"
              clearable
              @keyup.enter="onCodeCheckin"
            />
            <van-button round block plain type="primary" class="code-btn" :disabled="dynamicCode.length < 4" @click="onCodeCheckin">
              动态码签到
            </van-button>

            <div v-if="errMsg" class="err-tip">{{ errMsg }}</div>
          </template>
        </section>
      </template>

      <!-- 已签到：成功页 -->
      <template v-else>
        <section class="card success-card center">
          <div class="success-icon">✓</div>
          <h2>{{ already ? '你已经签过到啦' : '签到成功' }}</h2>
          <p class="check-time muted">{{ formatTime(result?.checkedAt) }} · {{ methodText }}</p>
          <p class="welcome">欢迎回家，共享此刻</p>
        </section>
        <SuccessExtras />
      </template>

      <footer class="foot muted">2026 年度晚会 · 签到系统</footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { showToast } from 'vant'
import 'vant/lib/index.css'
import { useAuthStore } from '@/stores/auth'
import { checkinApi } from '@/api'
import { ApiError, CODE } from '@/api/request'
import { getPosition } from '@/utils/geo'
import LoginView from './LoginView.vue'
import SuccessExtras from './SuccessExtras.vue'
import type { CheckinResult, GeoPosition } from '@/types'

const auth = useAuthStore()

const checked = ref(false)
const already = ref(false)
const result = ref<CheckinResult | null>(null)
const checkLoading = ref(false)
const geoStatus = ref<'idle' | 'locating' | 'ok' | 'fail'>('idle')
const dynamicCode = ref('')
const errMsg = ref('')

const methodText = computed(() => ({
  geo: '定位签到', code: '动态码签到', manual: '工作人员补签',
}[result.value?.verifyMethod || 'code']))

function formatTime(iso?: string) {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

onMounted(async () => {
  if (!auth.isLogin) return
  await restoreStatus()
})

async function restoreStatus() {
  try {
    const me = await auth.fetchMe()
    if (me.checkedIn) {
      checked.value = true
      result.value = await checkinApi.myStatus()
    }
  } catch { /* 登录态失效时由接口拦截清理 */ }
}

function onLoggedIn() { restoreStatus() }

async function doCheckin(payload: Partial<GeoPosition> & { dynamicCode?: string }) {
  checkLoading.value = true
  errMsg.value = ''
  try {
    const res = await checkinApi.submit(payload)
    result.value = res
    already.value = res.alreadyCheckedIn
    checked.value = true
    auth.checkedIn = true
    showToast(res.alreadyCheckedIn ? '你已签到' : '签到成功')
  } catch (e) {
    if (e instanceof ApiError) {
      errMsg.value = e.message
      // 定位失败时自动引导用户走动态码
      if (e.code === CODE.NEED_DYNAMIC_CODE) errMsg.value = '定位未通过校验，请输入大屏动态码'
    } else {
      errMsg.value = '签到失败，请重试'
    }
  } finally {
    checkLoading.value = false
  }
}

async function onGeoCheckin() {
  geoStatus.value = 'locating'
  const pos = await getPosition()
  if (!pos) {
    geoStatus.value = 'fail'
    errMsg.value = '定位不可用，请改用动态码签到'
    return
  }
  geoStatus.value = 'ok'
  await doCheckin(pos)
}

function onCodeCheckin() {
  if (dynamicCode.value.length < 4) return
  geoStatus.value = 'idle'
  errMsg.value = ''
  doCheckin({ dynamicCode: dynamicCode.value.trim() })
}

async function onLogout() {
  await auth.logout()
  checked.value = false
  result.value = null
  errMsg.value = ''
}
</script>

<style scoped>
.main-wrap { max-width: 480px; margin: 0 auto; padding: 0 16px 32px; }
.topbar { display: flex; justify-content: space-between; align-items: center; padding: 18px 4px; color: #fff; }
.hello { font-size: 14px; }
.checkin-card { padding: 24px 20px; margin-top: 10px; }
.checkin-card h2 { margin: 0; font-size: 22px; }
.dept { margin: 6px 0 22px; font-size: 13px; }
.check-loading { display: grid; place-items: center; min-height: 160px; }
.geo-hint { font-size: 13px; margin-bottom: 14px; display: flex; align-items: center; gap: 6px; }
.geo-ok { color: var(--ok); }
.geo-fail { color: var(--err); }
.geo-locating { color: var(--muted); }
.primary-btn { background: var(--brand); border-color: var(--brand); }
.code-btn { margin-top: 16px; border-color: var(--brand); color: var(--brand); }
.divider { display: flex; align-items: center; gap: 12px; color: var(--muted); font-size: 12px; margin: 22px 0 6px; }
.divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.err-tip { color: var(--err); font-size: 13px; margin-top: 14px; }
.success-card { padding: 32px 20px 24px; margin-top: 10px; }
.success-icon {
  width: 64px; height: 64px; margin: 0 auto 16px; border-radius: 50%;
  display: grid; place-items: center; font-size: 34px; color: #fff; background: var(--ok);
}
.success-card h2 { margin: 0 0 8px; font-size: 22px; }
.check-time { font-size: 13px; margin: 0; }
.welcome { color: var(--brand); font-size: 14px; margin: 14px 0 0; }
.foot { text-align: center; font-size: 11px; margin-top: 24px; }
</style>
