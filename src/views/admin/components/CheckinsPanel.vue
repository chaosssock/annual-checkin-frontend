<template>
  <div class="checkins-panel">
    <el-tabs v-model="tab">
      <el-tab-pane label="签到记录" name="records">
        <div class="toolbar">
          <el-input v-model="q.keyword" placeholder="工号 / 姓名" clearable class="w200" @keyup.enter="load" @clear="load">
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-select v-model="q.verifyMethod" placeholder="核验方式" clearable class="w140" @change="load">
            <el-option label="定位签到" value="geo" />
            <el-option label="动态码签到" value="code" />
            <el-option label="手动补签" value="manual" />
          </el-select>
          <el-select v-model="q.source" placeholder="来源" clearable class="w120" @change="load">
            <el-option label="自主签到" value="self" />
            <el-option label="手动补签" value="manual" />
          </el-select>
          <el-button type="primary" @click="load">查询</el-button>
        </div>
        <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="hint" />
        <el-table :data="rows" v-loading="loading" stripe size="small">
          <el-table-column prop="empNo" label="工号" width="110" />
          <el-table-column prop="name" label="姓名" width="100" />
          <el-table-column prop="deptName" label="部门" min-width="120">
            <template #default="{ row }: { row: AdminCheckin }">{{ row.deptName || '—' }}</template>
          </el-table-column>
          <el-table-column label="核验方式" width="120">
            <template #default="{ row }: { row: AdminCheckin }">
              <el-tag size="small" effect="light" :type="methodType(row.verifyMethod)">{{ methodText(row.verifyMethod) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="geoDistanceM" label="定位距离" width="100">
            <template #default="{ row }: { row: AdminCheckin }">
              {{ row.geoDistanceM != null ? row.geoDistanceM + ' m' : '—' }}
            </template>
          </el-table-column>
          <el-table-column label="操作人" width="110">
            <template #default="{ row }: { row: AdminCheckin }">{{ row.operatorName || '—' }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="140">
            <template #default="{ row }: { row: AdminCheckin }">{{ row.remark || '—' }}</template>
          </el-table-column>
          <el-table-column label="签到时间" min-width="170">
            <template #default="{ row }: { row: AdminCheckin }">{{ formatTime(row.checkedAt) }}</template>
          </el-table-column>
          <template #empty><el-empty description="暂无签到记录" :image-size="80" /></template>
        </el-table>
        <el-pagination class="pager" background layout="total, sizes, prev, pager, next"
                       v-model:current-page="q.page" v-model:page-size="q.size"
                       :total="total" :page-sizes="[20, 50, 100]" @change="load" />
      </el-tab-pane>

      <el-tab-pane label="未签到名单" name="absent">
        <div class="toolbar">
          <el-button type="primary" @click="loadAbsent">刷新未签到名单</el-button>
          <span class="muted">共 {{ absentTotal }} 人未签到</span>
        </div>
        <el-table :data="absentRows" v-loading="absentLoading" stripe size="small">
          <el-table-column prop="empNo" label="工号" width="110" />
          <el-table-column prop="name" label="姓名" width="100" />
          <el-table-column prop="deptName" label="部门" min-width="120">
            <template #default="{ row }: { row: AdminEmployee }">{{ row.deptName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="phoneLast4" label="手机尾号" width="100">
            <template #default="{ row }: { row: AdminEmployee }">{{ row.phoneLast4 || '—' }}</template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right">
            <template #default="{ row }: { row: AdminEmployee }">
              <el-button type="primary" size="small" plain @click="openManual(row)">补签</el-button>
            </template>
          </el-table-column>
          <template #empty><el-empty description="全员已签到" :image-size="80" /></template>
        </el-table>
        <el-pagination class="pager" background layout="total, prev, pager, next"
                       v-model:current-page="absentQ.page" :page-size="absentQ.size"
                       :total="absentTotal" @change="loadAbsent" />
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="manualVisible" title="手动补签" width="440px" :close-on-click-modal="false">
      <template v-if="target">
        <div class="manual-target">
          <el-avatar :size="42" class="manual-avatar">{{ target.name?.slice(0, 1) }}</el-avatar>
          <div><b>{{ target.name }}</b> <span class="muted">（{{ target.empNo }}）</span></div>
        </div>
        <el-form label-position="top">
          <el-form-item label="补签备注（必填）">
            <el-input v-model="remark" type="textarea" :rows="3" maxlength="255" show-word-limit placeholder="如：手机没电 / 网络异常" />
          </el-form-item>
        </el-form>
        <el-alert v-if="manualError" :title="manualError" type="error" show-icon :closable="false" />
      </template>
      <template #footer>
        <el-button @click="manualVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="onManual">确认补签</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { adminApi } from '@/api'
import { ApiError } from '@/api/request'
import { formatTime } from '@/utils/format'
import type { AdminCheckin, AdminEmployee } from '@/types'

const tab = ref('records')
const loading = ref(false)
const error = ref('')
const rows = ref<AdminCheckin[]>([])
const total = ref(0)
const q = reactive({ keyword: '', verifyMethod: undefined as string | undefined, source: undefined as string | undefined, page: 1, size: 20 })

const absentLoading = ref(false)
const absentRows = ref<AdminEmployee[]>([])
const absentTotal = ref(0)
const absentQ = reactive({ page: 1, size: 20 })

async function load() {
  loading.value = true; error.value = ''
  try {
    const res = await adminApi.checkins({ keyword: q.keyword || undefined, verifyMethod: q.verifyMethod, source: q.source, page: q.page, size: q.size })
    rows.value = res.items; total.value = res.total
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '加载签到记录失败'
  } finally { loading.value = false }
}
async function loadAbsent() {
  absentLoading.value = true
  try {
    const res = await adminApi.absent({ page: absentQ.page, size: absentQ.size })
    absentRows.value = res.items; absentTotal.value = res.total
  } catch (e) {
    ElMessage.error(e instanceof ApiError ? e.message : '加载未签到名单失败')
  } finally { absentLoading.value = false }
}

const manualVisible = ref(false)
const target = ref<AdminEmployee | null>(null)
const remark = ref('')
const submitting = ref(false)
const manualError = ref('')
function openManual(emp: AdminEmployee) {
  target.value = emp; remark.value = ''; manualError.value = ''; manualVisible.value = true
}
async function onManual() {
  if (!target.value) return
  if (!remark.value.trim()) { manualError.value = '补签备注必填'; return }
  submitting.value = true; manualError.value = ''
  try {
    await adminApi.manualCheckin(target.value.employeeId, remark.value.trim())
    ElMessage.success(`已为 ${target.value.name} 补签`)
    manualVisible.value = false
    await loadAbsent(); await load()
  } catch (e) {
    manualError.value = e instanceof ApiError ? e.message : '补签失败'
  } finally { submitting.value = false }
}

function methodText(m: string) { return ({ geo: '定位', code: '动态码', manual: '补签' } as Record<string, string>)[m] || m }
function methodType(m: string): 'success' | 'warning' | 'info' {
  return m === 'geo' ? 'success' : m === 'code' ? 'warning' : 'info'
}

onMounted(() => { load(); loadAbsent() })
defineExpose({ reload: () => { load(); loadAbsent() } })
</script>

<style scoped>
.toolbar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
.w200 { width: 200px; } .w140 { width: 140px; } .w120 { width: 120px; }
.hint { margin-bottom: 12px; }
.pager { margin-top: 16px; justify-content: flex-end; }
.manual-target { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
.manual-avatar { background: var(--brand); color: #fff; }
</style>
