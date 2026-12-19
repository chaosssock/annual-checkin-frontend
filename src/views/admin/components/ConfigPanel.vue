<template>
  <div class="config-panel">
    <el-tabs v-model="tab">
      <!-- 活动配置 -->
      <el-tab-pane label="活动配置" name="event">
        <section class="card block" v-loading="eventLoading">
          <div class="block-head">
            <h3>基本信息</h3>
            <el-button type="primary" size="small" :loading="eventSaving" @click="saveEvent">保存配置</el-button>
          </div>
          <el-form label-position="top" class="event-form">
            <el-form-item label="活动名称">
              <el-input v-model="eventForm.name" maxlength="100" />
            </el-form-item>
            <div class="form-grid">
              <el-form-item label="开始时间">
                <el-input v-model="eventForm.startAt" placeholder="2026-01-15T18:00:00+08:00" />
              </el-form-item>
              <el-form-item label="结束时间">
                <el-input v-model="eventForm.endAt" placeholder="2026-01-15T21:00:00+08:00" />
              </el-form-item>
              <el-form-item label="签到开始">
                <el-input v-model="eventForm.checkinOpenAt" placeholder="留空表示不限制" />
              </el-form-item>
              <el-form-item label="签到截止">
                <el-input v-model="eventForm.checkinCloseAt" placeholder="留空表示不限制" />
              </el-form-item>
            </div>
            <div class="form-grid">
              <el-form-item label="场地纬度">
                <el-input v-model.number="eventForm.venueLat" type="number" />
              </el-form-item>
              <el-form-item label="场地经度">
                <el-input v-model.number="eventForm.venueLng" type="number" />
              </el-form-item>
              <el-form-item label="签到半径（米，50~5000）">
                <el-input-number v-model="eventForm.geoRadiusM" :min="50" :max="5000" />
              </el-form-item>
              <el-form-item label="定位精度上限（米）">
                <el-input-number v-model="eventForm.geoAccuracyLimitM" :min="0" />
              </el-form-item>
            </div>
            <div class="switch-row">
              <el-form-item label="启用动态码兜底">
                <el-switch v-model="eventForm.dynamicCodeEnabled" />
              </el-form-item>
              <el-form-item label="祝福语自动过审">
                <el-switch v-model="eventForm.wishAutoApprove" />
              </el-form-item>
              <el-form-item label="外部嘉宾可参与抽奖">
                <el-switch v-model="eventForm.guestCanLottery" />
              </el-form-item>
            </div>
          </el-form>
          <el-alert v-if="eventError" :title="eventError" type="error" show-icon :closable="false" />
          <p class="muted tip">时间格式为 ISO-8601（含 +08:00 时区）；签到窗口留空表示不限制。修改会写入审计日志。</p>
        </section>
      </el-tab-pane>

      <!-- 大屏控制 -->
      <el-tab-pane label="大屏控制" name="screen">
        <section class="card block">
          <h3>展示模式</h3>
          <p class="muted">切换后通过实时通道推送到大屏，大屏会立即响应。</p>
          <div class="mode-grid">
            <button v-for="m in modes" :key="m.value" class="mode-btn"
                    :class="{ active: screenForm.mode === m.value }" @click="screenForm.mode = m.value">
              <span class="mode-icon">{{ m.icon }}</span>
              <span>{{ m.label }}</span>
            </button>
          </div>
          <div class="form-grid screen-opts">
            <el-form-item label="自动轮播间隔">
              <el-select v-model="screenForm.autoRotateSec" class="w200">
                <el-option :value="0" label="不轮播" />
                <el-option :value="10" label="10 秒" />
                <el-option :value="20" label="20 秒" />
                <el-option :value="30" label="30 秒" />
                <el-option :value="60" label="60 秒" />
              </el-select>
            </el-form-item>
            <el-form-item label="头像墙显示头像">
              <el-switch v-model="screenForm.showAvatar" />
              <span class="muted form-hint">关闭后大屏头像墙全部显示首字色块（应急）</span>
            </el-form-item>
          </div>
          <el-button type="primary" :loading="screenSaving" @click="saveScreen">应用到大屏</el-button>
        </section>
      </el-tab-pane>

      <!-- 审计日志 -->
      <el-tab-pane label="审计日志" name="audit">
        <div class="toolbar">
          <el-input v-model="auditQ.action" placeholder="操作类型（如 EXPORT_CHECKINS）" clearable class="w260" @keyup.enter="loadAudit" @clear="loadAudit">
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-button type="primary" @click="loadAudit">查询</el-button>
          <div class="toolbar-spacer" />
          <span class="muted">所有导出/补签/审核/抽奖/配置变更均留痕</span>
        </div>
        <el-alert v-if="auditError" :title="auditError" type="error" show-icon :closable="false" class="hint" />
        <el-table :data="auditRows" v-loading="auditLoading" stripe size="small">
          <el-table-column prop="id" label="ID" width="70" />
          <el-table-column label="操作人" width="120">
            <template #default="{ row }: { row: AuditLog }">{{ row.adminName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="action" label="操作类型" width="170">
            <template #default="{ row }: { row: AuditLog }">
              <el-tag size="small" effect="light">{{ row.action }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作对象" width="140">
            <template #default="{ row }: { row: AuditLog }">{{ row.target || '—' }}</template>
          </el-table-column>
          <el-table-column label="详情" min-width="220">
            <template #default="{ row }: { row: AuditLog }">
              <el-popover trigger="click" placement="top" width="320">
                <pre class="detail-json">{{ row.detail ? JSON.stringify(row.detail, null, 2) : '无' }}</pre>
                <template #reference><el-button size="small" text type="primary">查看</el-button></template>
              </el-popover>
            </template>
          </el-table-column>
          <el-table-column prop="ip" label="IP" width="130">
            <template #default="{ row }: { row: AuditLog }">{{ row.ip || '—' }}</template>
          </el-table-column>
          <el-table-column label="时间" width="170">
            <template #default="{ row }: { row: AuditLog }">{{ formatTime(row.createdAt) }}</template>
          </el-table-column>
          <template #empty><el-empty description="暂无审计记录" :image-size="80" /></template>
        </el-table>
        <el-pagination class="pager" background layout="total, prev, pager, next"
                       v-model:current-page="auditQ.page" :page-size="20" :total="auditTotal" @change="loadAudit" />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { adminApi, screenApi } from '@/api'
import { ApiError } from '@/api/request'
import { formatTime } from '@/utils/format'
import type { EventConfig, AuditLog } from '@/types'

const tab = ref('event')

// 活动配置
const eventLoading = ref(false)
const eventSaving = ref(false)
const eventError = ref('')
const eventForm = reactive({
  name: '', startAt: '', endAt: '', checkinOpenAt: '', checkinCloseAt: '',
  venueLat: undefined as number | undefined, venueLng: undefined as number | undefined,
  geoRadiusM: 500, geoAccuracyLimitM: 1000,
  dynamicCodeEnabled: true, wishAutoApprove: false, guestCanLottery: true,
})
async function loadEvent() {
  eventLoading.value = true
  try {
    const e = await adminApi.getEvent()
    eventForm.name = e.name
    eventForm.startAt = e.startAt || ''
    eventForm.endAt = e.endAt || ''
    eventForm.checkinOpenAt = e.checkinOpenAt || ''
    eventForm.checkinCloseAt = e.checkinCloseAt || ''
    eventForm.venueLat = e.venueLat ?? undefined
    eventForm.venueLng = e.venueLng ?? undefined
    eventForm.geoRadiusM = e.geoRadiusM
    eventForm.geoAccuracyLimitM = e.geoAccuracyLimitM
    eventForm.dynamicCodeEnabled = e.dynamicCodeEnabled
    eventForm.wishAutoApprove = e.wishAutoApprove
    eventForm.guestCanLottery = e.guestCanLottery
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载活动配置失败') }
  finally { eventLoading.value = false }
}
async function saveEvent() {
  if (!eventForm.name.trim()) { eventError.value = '活动名称必填'; return }
  eventSaving.value = true; eventError.value = ''
  try {
    await adminApi.updateEvent({
      name: eventForm.name.trim(),
      startAt: eventForm.startAt || null,
      endAt: eventForm.endAt || null,
      checkinOpenAt: eventForm.checkinOpenAt || null,
      checkinCloseAt: eventForm.checkinCloseAt || null,
      venueLat: eventForm.venueLat ?? null,
      venueLng: eventForm.venueLng ?? null,
      geoRadiusM: eventForm.geoRadiusM,
      geoAccuracyLimitM: eventForm.geoAccuracyLimitM,
      dynamicCodeEnabled: eventForm.dynamicCodeEnabled,
      wishAutoApprove: eventForm.wishAutoApprove,
      guestCanLottery: eventForm.guestCanLottery,
    } as Partial<EventConfig>)
    ElMessage.success('配置已保存')
    await loadEvent()
  } catch (e) { eventError.value = e instanceof ApiError ? e.message : '保存失败' }
  finally { eventSaving.value = false }
}

// 大屏控制
const modes = [
  { value: 'main', label: '主视觉', icon: '主' },
  { value: 'wall', label: '头像墙', icon: '像' },
  { value: 'wish', label: '祝福语', icon: '祝' },
  { value: 'lottery', label: '开奖', icon: '奖' },
  { value: 'curve', label: '入场曲线', icon: '曲' },
]
const screenForm = reactive({ mode: 'main', autoRotateSec: 0, showAvatar: true })
const screenSaving = ref(false)
async function loadScreen() {
  try {
    const s = await screenApi.state()
    screenForm.mode = s.mode
    screenForm.autoRotateSec = s.autoRotateSec
    screenForm.showAvatar = s.showAvatar
  } catch { /* 大屏未开时保持默认 */ }
}
async function saveScreen() {
  screenSaving.value = true
  try {
    await adminApi.setScreenMode({ ...screenForm })
    ElMessage.success(`已切换大屏到「${modes.find(m => m.value === screenForm.mode)?.label}」`)
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '切换失败') }
  finally { screenSaving.value = false }
}

// 审计日志
const auditQ = reactive({ action: '', page: 1, size: 20 })
const auditRows = ref<AuditLog[]>([])
const auditTotal = ref(0)
const auditLoading = ref(false)
const auditError = ref('')
async function loadAudit() {
  auditLoading.value = true; auditError.value = ''
  try {
    const res = await adminApi.auditLogs({ action: auditQ.action || undefined, page: auditQ.page, size: auditQ.size })
    auditRows.value = res.items; auditTotal.value = res.total
  } catch (e) { auditError.value = e instanceof ApiError ? e.message : '加载审计日志失败' }
  finally { auditLoading.value = false }
}

onMounted(() => { loadEvent(); loadScreen(); loadAudit() })
defineExpose({ reload: () => { loadEvent(); loadScreen(); loadAudit() } })
</script>

<style scoped>
.block { padding: 18px 22px; }
.block h3 { margin: 0 0 8px; font-size: 15px; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
.block-head h3 { margin: 0; }
.event-form { max-width: 820px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; }
.switch-row { display: flex; gap: 36px; flex-wrap: wrap; }
.tip { font-size: 12px; margin-top: 8px; }
.mode-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin: 16px 0; }
.mode-btn { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); cursor: pointer; font-size: 13px; color: var(--ink); transition: all .15s; }
.mode-btn:hover { border-color: var(--brand); }
.mode-btn.active { border-color: var(--brand); background: rgba(124,29,43,.06); color: var(--brand); font-weight: 600; }
.mode-icon { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--brand); color: #fff; font-size: 16px; }
.screen-opts { max-width: 620px; }
.w200 { width: 200px; }
.form-hint { margin-left: 10px; font-size: 12px; }
.toolbar { display: flex; gap: 10px; align-items: center; margin-bottom: 14px; }
.toolbar-spacer { flex: 1; }
.w260 { width: 260px; }
.hint { margin-bottom: 12px; }
.detail-json { margin: 0; font-size: 12px; white-space: pre-wrap; word-break: break-all; max-height: 300px; overflow-y: auto; }
.pager { margin-top: 16px; justify-content: flex-end; }
@media (max-width: 860px) {
  .form-grid { grid-template-columns: 1fr; }
  .mode-grid { grid-template-columns: repeat(3, 1fr); }
}
</style>
