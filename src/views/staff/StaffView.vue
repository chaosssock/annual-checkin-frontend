<template>
  <div class="staff-page">
    <!-- 未登录：工作人员 / 管理员 登录 -->
    <div v-if="!staff.isLogin" class="login-wrap">
      <el-card class="login-card card">
        <div class="login-brand">
          <div class="login-mark">年</div>
          <h1>晚会签到 · 工作台</h1>
          <p class="muted">工作人员 / 管理员登录</p>
        </div>
        <el-form @submit.prevent="onLogin" label-position="top">
          <el-form-item label="账号">
            <el-input v-model="username" size="large" placeholder="如 staff / admin" autocomplete="username"
                      :disabled="logging" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="password" type="password" size="large" placeholder="请输入密码" show-password
                      autocomplete="current-password" :disabled="logging" @keyup.enter="onLogin" />
          </el-form-item>
          <el-alert v-if="loginError" :title="loginError" type="error" show-icon :closable="false" class="login-error" />
          <el-button type="primary" size="large" class="login-btn" :loading="logging" @click="onLogin">
            登录工作台
          </el-button>
        </el-form>
        <div class="login-tip muted">提示：现场演示账号 staff / 123456</div>
      </el-card>
    </div>

    <!-- 已登录：工作台 -->
    <div v-else class="workbench">
      <header class="topbar">
        <div class="topbar-title">
          <span class="topbar-mark">年</span>
          <span>晚会签到 · 工作台</span>
        </div>
        <div class="topbar-right">
          <el-tag :type="staff.isAdmin ? 'warning' : 'success'" effect="dark" size="small">
            {{ staff.isAdmin ? '管理员' : '工作人员' }}
          </el-tag>
          <span class="topbar-name">{{ staff.displayName }}</span>
          <el-button text bg size="small" @click="onLogout">退出</el-button>
        </div>
      </header>

      <main class="workspace">
        <el-tabs v-model="activeTab" class="workspace-tabs">
          <!-- 核验签到 -->
          <el-tab-pane label="核验签到" name="verify">
            <div class="panel-grid">
              <section class="panel card">
                <div class="panel-head">
                  <h2>核验核验码</h2>
                  <p class="muted">扫码枪扫描员工核验码，或粘贴 <code>CHK:...</code> 内容后回车</p>
                </div>
                <el-input v-model="codeInput" size="large" clearable placeholder="CHK:E10001:..." :disabled="verifying"
                          @keyup.enter="onVerify">
                  <template #prefix><el-icon><Camera /></el-icon></template>
                  <template #append>
                    <el-button :loading="verifying" @click="onVerify">核验</el-button>
                  </template>
                </el-input>
                <el-alert v-if="verifyError" :title="verifyError" type="error" show-icon :closable="false" class="hint" />

                <div v-if="verified" class="verify-result">
                  <div class="verify-result-head">
                    <el-tag :type="verified.checkedIn ? 'success' : 'warning'" effect="dark" size="large">
                      {{ verified.checkedIn ? '✓ 已签到' : '未签到' }}
                    </el-tag>
                    <span v-if="verified.checkedAt" class="muted verify-time">签到时间 {{ formatTime(verified.checkedAt) }}</span>
                  </div>
                  <el-descriptions :column="2" border class="verify-desc">
                    <el-descriptions-item label="姓名">{{ verified.name }}</el-descriptions-item>
                    <el-descriptions-item label="工号">{{ verified.empNo }}</el-descriptions-item>
                    <el-descriptions-item label="部门">{{ verified.deptName || '—' }}</el-descriptions-item>
                    <el-descriptions-item label="核验方式">
                      {{ verifyMethodText(verified.verifyMethod) }}
                    </el-descriptions-item>
                  </el-descriptions>
                  <div v-if="!verified.checkedIn" class="verify-actions">
                    <el-button type="primary" @click="openManual(verified)">为该员工补签</el-button>
                  </div>
                </div>
                <el-empty v-else-if="!verifying && !verifyError" description="核验结果将显示在这里" :image-size="80" />
              </section>

              <aside class="panel card guide">
                <div class="panel-head"><h2>操作说明</h2></div>
                <ol class="guide-list">
                  <li>员工签到成功后，手机端会展示一个动态核验码二维码。</li>
                  <li>用扫码枪扫描该二维码，内容会自动填入左侧输入框并回车。</li>
                  <li>核验通过（绿色「已签到」）即可放行；显示「未签到」时可手动补签。</li>
                  <li>补签必须填写备注（如「手机没电」），操作会记入审计日志。</li>
                </ol>
                <el-alert type="info" :closable="false" show-icon title="核验码有时效">
                  核验码约 2 分钟内有效，过期请让员工刷新手机端页面重新获取。
                </el-alert>
              </aside>
            </div>
          </el-tab-pane>

          <!-- 员工搜索 / 补签 -->
          <el-tab-pane label="员工搜索 / 补签" name="search">
            <section class="panel card">
              <div class="panel-head">
                <h2>员工搜索</h2>
                <p class="muted">按工号或姓名搜索，最多返回 20 条</p>
              </div>
              <el-input v-model="keyword" size="large" clearable placeholder="输入工号或姓名" :disabled="searching"
                        @keyup.enter="onSearch" @clear="onSearch">
                <template #prefix><el-icon><Search /></el-icon></template>
                <template #append>
                  <el-button :loading="searching" @click="onSearch">搜索</el-button>
                </template>
              </el-input>
              <el-alert v-if="searchError" :title="searchError" type="error" show-icon :closable="false" class="hint" />

              <el-table v-if="results.length" :data="results" v-loading="searching" class="result-table" stripe
                        row-key="employeeId">
                <el-table-column prop="empNo" label="工号" width="120" />
                <el-table-column prop="name" label="姓名" width="120" />
                <el-table-column prop="deptName" label="部门" min-width="140">
                  <template #default="{ row }">{{ row.deptName || '—' }}</template>
                </el-table-column>
                <el-table-column label="签到状态" width="130">
                  <template #default="{ row }">
                    <el-tag :type="row.checkedIn ? 'success' : 'info'" size="small" effect="light">
                      {{ row.checkedIn ? '已签到' : '未签到' }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="签到时间" min-width="180">
                  <template #default="{ row }">
                    <span class="muted">{{ row.checkedAt ? formatTime(row.checkedAt) : '—' }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="130" fixed="right">
                  <template #default="{ row }">
                    <el-button v-if="!row.checkedIn" type="primary" size="small" plain @click="openManual(row)">
                      补签
                    </el-button>
                    <span v-else class="muted">已完成</span>
                  </template>
                </el-table-column>
                <template #empty>
                  <el-empty description="未找到匹配的员工" :image-size="90" />
                </template>
              </el-table>
              <el-empty v-else-if="!searching && searched" description="未找到匹配的员工" :image-size="100" />
              <el-empty v-else-if="!searching" description="输入工号或姓名开始搜索" :image-size="100" />
            </section>
          </el-tab-pane>
        </el-tabs>
      </main>

      <!-- 补签弹窗 -->
      <el-dialog v-model="manualVisible" title="手动补签" width="440px" :close-on-click-modal="false">
        <template v-if="manualTarget">
          <div class="manual-target">
            <el-avatar :size="44" class="manual-avatar">{{ manualTarget.name?.slice(0, 1) }}</el-avatar>
            <div>
              <div class="manual-target-name">{{ manualTarget.name }} <span class="muted">（{{ manualTarget.empNo }}）</span></div>
              <div class="muted">{{ manualTarget.deptName || '未分配部门' }}</div>
            </div>
          </div>
          <el-form label-position="top" class="manual-form">
            <el-form-item label="补签备注（必填）">
              <el-input v-model="remark" type="textarea" :rows="3" maxlength="255" show-word-limit
                        placeholder="如：手机没电 / 网络异常 / 现场登记" :disabled="manualSubmitting" />
            </el-form-item>
          </el-form>
          <el-alert v-if="manualError" :title="manualError" type="error" show-icon :closable="false" />
        </template>
        <template #footer>
          <el-button :disabled="manualSubmitting" @click="manualVisible = false">取消</el-button>
          <el-button type="primary" :loading="manualSubmitting" @click="onManualSubmit">确认补签</el-button>
        </template>
      </el-dialog>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, Camera } from '@element-plus/icons-vue'
import { useStaffStore } from '@/stores/staff'
import { staffApi } from '@/api'
import { ApiError } from '@/api/request'
import type { StaffVerifyVO } from '@/types'

const staff = useStaffStore()

// ---- 登录 ----
const username = ref('')
const password = ref('')
const logging = ref(false)
const loginError = ref('')

async function onLogin() {
  if (!username.value.trim() || !password.value) {
    loginError.value = '请输入账号和密码'
    return
  }
  loginError.value = ''
  logging.value = true
  try {
    await staff.login(username.value.trim(), password.value)
    ElMessage.success('登录成功')
    username.value = ''
    password.value = ''
  } catch (e) {
    loginError.value = e instanceof ApiError ? e.message : '登录失败，请稍后重试'
  } finally {
    logging.value = false
  }
}

async function onLogout() {
  await staff.logout()
  ElMessage.info('已退出')
}

// ---- 核验签到 ----
const activeTab = ref('verify')
const codeInput = ref('')
const verifying = ref(false)
const verifyError = ref('')
const verified = ref<StaffVerifyVO | null>(null)

async function onVerify() {
  const code = codeInput.value.trim()
  if (!code) {
    verifyError.value = '请输入或扫描核验码'
    return
  }
  verifying.value = true
  verifyError.value = ''
  verified.value = null
  try {
    verified.value = await staffApi.verify(code)
  } catch (e) {
    verifyError.value = e instanceof ApiError ? e.message : '核验失败，请稍后重试'
  } finally {
    verifying.value = false
  }
}

// ---- 员工搜索 ----
const keyword = ref('')
const searching = ref(false)
const searched = ref(false)
const searchError = ref('')
const results = ref<StaffVerifyVO[]>([])

async function onSearch() {
  const k = keyword.value.trim()
  if (!k) {
    results.value = []
    searched.value = false
    return
  }
  searching.value = true
  searched.value = true
  searchError.value = ''
  try {
    results.value = await staffApi.search(k)
  } catch (e) {
    searchError.value = e instanceof ApiError ? e.message : '搜索失败，请稍后重试'
    results.value = []
  } finally {
    searching.value = false
  }
}

// ---- 手动补签 ----
const manualVisible = ref(false)
const manualTarget = ref<StaffVerifyVO | null>(null)
const remark = ref('')
const manualSubmitting = ref(false)
const manualError = ref('')

function openManual(emp: StaffVerifyVO) {
  manualTarget.value = emp
  remark.value = ''
  manualError.value = ''
  manualVisible.value = true
}

async function onManualSubmit() {
  if (!manualTarget.value) return
  if (!remark.value.trim()) {
    manualError.value = '补签备注必填'
    return
  }
  manualSubmitting.value = true
  manualError.value = ''
  try {
    await staffApi.manualCheckin(manualTarget.value.employeeId, remark.value.trim())
    ElMessage.success(`已为 ${manualTarget.value.name} 补签`)
    manualVisible.value = false
    // 刷新本地状态：核验结果与搜索列表同步标记为已签到
    if (verified.value && verified.value.employeeId === manualTarget.value.employeeId) {
      verified.value.checkedIn = true
      verified.value.verifyMethod = 'manual'
      verified.value.checkedAt = new Date().toISOString()
    }
    const hit = results.value.find(r => r.employeeId === manualTarget.value?.employeeId)
    if (hit) {
      hit.checkedIn = true
      hit.verifyMethod = 'manual'
      hit.checkedAt = new Date().toISOString()
    }
  } catch (e) {
    manualError.value = e instanceof ApiError ? e.message : '补签失败，请稍后重试'
  } finally {
    manualSubmitting.value = false
  }
}

// ---- 工具 ----
function formatTime(raw?: string | null) {
  if (!raw) return '—'
  const d = new Date(raw)
  if (isNaN(d.getTime())) return raw
  return d.toLocaleString('zh-CN', { hour12: false })
}

function verifyMethodText(m?: 'geo' | 'code' | 'manual' | null) {
  return m === 'geo' ? '定位签到' : m === 'code' ? '动态码签到' : m === 'manual' ? '手动补签' : '—'
}

onMounted(() => {
  // 若 token 存在但 role 缺失（如旧版本残留），清掉避免误判身份
  const token = localStorage.getItem('annual_checkin_token')
  const role = localStorage.getItem('annual_checkin_admin_role')
  if (token && role !== 'admin' && role !== 'staff') staff.logout()
})
</script>

<style scoped>
.staff-page { min-height: 100dvh; background: var(--bg); }

/* 登录 */
.login-wrap {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: radial-gradient(circle at 50% 0%, rgba(212, 175, 55, .16), transparent 55%),
              linear-gradient(160deg, var(--brand) 0%, var(--brand-deep) 40%, var(--bg) 40%);
}
.login-card { width: 100%; max-width: 420px; padding: 28px 30px 24px; }
.login-brand { text-align: center; margin-bottom: 22px; }
.login-mark {
  width: 52px; height: 52px; margin: 0 auto 12px; border-radius: 14px;
  display: grid; place-items: center; background: var(--brand); color: #fff;
  font-size: 26px; font-weight: 700; box-shadow: 0 6px 18px rgba(124, 29, 43, .3);
}
.login-brand h1 { margin: 0; font-size: 21px; color: var(--ink); }
.login-brand p { margin: 6px 0 0; font-size: 13px; }
.login-error { margin-bottom: 14px; }
.login-btn { width: 100%; }
.login-tip { text-align: center; font-size: 12px; margin-top: 14px; }

/* 工作台 */
.topbar {
  height: 60px; padding: 0 24px; display: flex; align-items: center; justify-content: space-between;
  background: var(--brand-deep); color: #fff;
}
.topbar-title { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 600; }
.topbar-mark {
  width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center;
  background: var(--gold); color: var(--brand-deep); font-weight: 700;
}
.topbar-right { display: flex; align-items: center; gap: 12px; font-size: 13px; }
.topbar-name { opacity: .9; }

.workspace { max-width: 1180px; margin: 0 auto; padding: 22px 20px 48px; }
.workspace-tabs :deep(.el-tabs__header) { margin-bottom: 18px; }
.panel-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr); gap: 18px; align-items: start; }
.panel { padding: 22px 24px; }
.panel-head { margin-bottom: 16px; }
.panel-head h2 { margin: 0 0 6px; font-size: 17px; }
.panel-head p { margin: 0; font-size: 13px; }
.panel-head code { background: var(--bg); padding: 1px 5px; border-radius: 4px; font-size: 12px; }
.hint { margin-top: 12px; }

.verify-result { margin-top: 20px; padding-top: 18px; border-top: 1px solid var(--line); }
.verify-result-head { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
.verify-time { font-size: 13px; }
.verify-desc { font-size: 13px; }
.verify-actions { margin-top: 16px; }

.guide-list { margin: 0 0 16px; padding-left: 20px; font-size: 13px; line-height: 1.9; color: var(--ink); }

.result-table { width: 100%; margin-top: 16px; }

.manual-target { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
.manual-avatar { background: var(--brand); color: #fff; }
.manual-target-name { font-size: 15px; font-weight: 600; }
.manual-form :deep(.el-form-item__label) { font-weight: 600; }

@media (max-width: 860px) {
  .panel-grid { grid-template-columns: 1fr; }
  .topbar { padding: 0 14px; }
  .workspace { padding: 16px 12px 40px; }
}
</style>
