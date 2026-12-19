<template>
  <div class="login-page">
    <div class="brand">
      <div class="brand-mark">年</div>
      <h1>2026 年度晚会</h1>
      <p>扫码签到 · 见证此刻</p>
    </div>

    <form class="card login-card" @submit.prevent="onLogin">
      <van-field
        v-model="empNo"
        label="工号"
        placeholder="请输入工号"
        autocomplete="off"
        :maxlength="20"
        left-icon="manager-o"
      />
      <van-field
        v-model="name"
        label="姓名"
        placeholder="请输入姓名"
        autocomplete="off"
        :maxlength="20"
        left-icon="user-o"
      />
      <div v-if="errMsg" class="err-tip">{{ errMsg }}</div>
      <van-button
        round block type="primary"
        class="login-btn"
        :loading="loading"
        :disabled="!empNo.trim() || !name.trim()"
        native-type="submit"
      >
        签到入场
      </van-button>
      <p class="hint muted">工号与姓名需与名单一致（姓名前后空格会自动忽略）</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { ApiError } from '@/api/request'

const emit = defineEmits<{ (e: 'logged-in'): void }>()
const auth = useAuthStore()
const empNo = ref('')
const name = ref('')
const loading = ref(false)
const errMsg = ref('')

async function onLogin() {
  if (loading.value) return
  loading.value = true
  errMsg.value = ''
  try {
    await auth.login(empNo.value.trim(), name.value.trim())
    emit('logged-in')
  } catch (e) {
    // 工号/姓名错误统一提示，不透露哪个错（防枚举）
    errMsg.value = e instanceof ApiError ? e.message : '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page { min-height: 100dvh; padding: 0 24px 40px; }
.brand { text-align: center; padding: 64px 0 36px; color: #fff; }
.brand-mark {
  width: 64px; height: 64px; margin: 0 auto 18px;
  display: grid; place-items: center;
  border: 2px solid var(--gold); border-radius: 50%;
  color: var(--gold); font-size: 30px; font-weight: 700;
}
.brand h1 { margin: 0 0 8px; font-size: 26px; letter-spacing: 2px; }
.brand p { margin: 0; font-size: 14px; color: rgba(255,255,255,.8); letter-spacing: 4px; }
.login-card { padding: 12px 16px 20px; }
.login-btn { margin-top: 20px; background: var(--brand); border-color: var(--brand); }
.hint { font-size: 12px; line-height: 1.6; margin: 14px 4px 0; }
.err-tip { color: var(--err); font-size: 13px; margin: 10px 4px -8px; }
</style>
