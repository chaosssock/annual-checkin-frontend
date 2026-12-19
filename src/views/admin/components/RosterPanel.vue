<template>
  <div class="roster-panel">
    <el-tabs v-model="tab">
      <el-tab-pane label="员工名单" name="list">
        <div class="toolbar">
          <el-input v-model="q.keyword" placeholder="工号 / 姓名" clearable class="w200" @keyup.enter="load" @clear="load">
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-select v-model="q.checkedIn" placeholder="签到状态" clearable class="w130" @change="load">
            <el-option label="已签到" :value="true" />
            <el-option label="未签到" :value="false" />
          </el-select>
          <el-select v-model="q.isGuest" placeholder="员工类型" clearable class="w130" @change="load">
            <el-option label="内部员工" :value="false" />
            <el-option label="外部嘉宾" :value="true" />
          </el-select>
          <el-button type="primary" @click="load">查询</el-button>
          <div class="toolbar-spacer" />
          <el-button @click="exportXlsx('checkins')">导出签到</el-button>
          <el-button @click="exportXlsx('absent')">导出未签到</el-button>
          <el-button v-if="isAdmin" @click="exportXlsx('departments')">导出部门</el-button>
        </div>

        <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" class="hint" />
        <el-table :data="rows" v-loading="loading" stripe size="small">
          <el-table-column prop="empNo" label="工号" width="110" />
          <el-table-column prop="name" label="姓名" width="100" />
          <el-table-column prop="deptName" label="部门" min-width="120">
            <template #default="{ row }: { row: AdminEmployee }">{{ row.deptName || '—' }}</template>
          </el-table-column>
          <el-table-column label="类型" width="100">
            <template #default="{ row }: { row: AdminEmployee }">
              <el-tag :type="row.isGuest ? 'warning' : 'info'" size="small" effect="light">
                {{ row.isGuest ? '嘉宾' : '员工' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="phoneLast4" label="手机尾号" width="100">
            <template #default="{ row }: { row: AdminEmployee }">{{ row.phoneLast4 || '—' }}</template>
          </el-table-column>
          <el-table-column label="签到" width="110">
            <template #default="{ row }: { row: AdminEmployee }">
              <el-tag :type="row.checkedIn ? 'success' : 'info'" size="small" effect="light">
                {{ row.checkedIn ? '已签到' : '未签到' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="头像" width="100">
            <template #default="{ row }: { row: AdminEmployee }">
              <el-tag v-if="row.avatarStatus && row.avatarStatus !== 'none'" :type="avatarTagType(row.avatarStatus)" size="small" effect="light">
                {{ avatarText(row.avatarStatus) }}
              </el-tag>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="签到时间" min-width="170">
            <template #default="{ row }: { row: AdminEmployee }">
              <span class="muted">{{ row.checkedAt ? formatTime(row.checkedAt) : '—' }}</span>
            </template>
          </el-table-column>
          <template #empty><el-empty description="暂无数据" :image-size="80" /></template>
        </el-table>
        <el-pagination class="pager" background layout="total, sizes, prev, pager, next"
                       v-model:current-page="q.page" v-model:page-size="q.size"
                       :total="total" :page-sizes="[20, 50, 100, 200]" @change="load" />
      </el-tab-pane>

      <el-tab-pane label="名单导入" name="import">
        <section class="card block">
          <h3>第一步 · 上传并预览</h3>
          <p class="muted">支持 .xlsx / .csv（UTF-8，首行表头）。只校验不落库，确认无误后再导入。</p>
          <el-upload class="upload" drag :auto-upload="false" :limit="1" accept=".xlsx,.csv"
                     :on-change="onFileChange" :on-exceed="() => ElMessage.warning('只能上传一个文件')">
            <el-icon class="upload-icon"><UploadFilled /></el-icon>
            <div>将文件拖到此处，或 <em>点击选取</em></div>
            <template #tip><div class="muted">单次导入上限以服务端校验为准</div></template>
          </el-upload>
          <el-button type="primary" :loading="previewing" :disabled="!pendingFile" @click="doPreview">
            预览校验
          </el-button>
        </section>

        <section v-if="preview" class="card block">
          <div class="block-head">
            <h3>第二步 · 确认导入</h3>
            <el-tag :type="preview.validRows === preview.totalRows ? 'success' : 'warning'" size="small">
              {{ preview.validRows }} / {{ preview.totalRows }} 行有效
            </el-tag>
          </div>
          <div class="import-summary">
            <span>重复工号：<b>{{ preview.duplicateEmpNos.length }}</b></span>
            <span>将新建部门：<b>{{ preview.newDepartments.length }}</b></span>
            <span>校验错误：<b class="err">{{ preview.errors.length }}</b></span>
          </div>
          <el-alert v-if="preview.errors.length" type="warning" :closable="false" show-icon
                    :title="`前 ${Math.min(preview.errors.length, 5)} 条错误：${preview.errors.slice(0, 5).map(e => `第${e.rowNumber}行 ${e.reason}`).join('；')}`" />
          <el-alert v-if="preview.newDepartments.length" type="info" :closable="false" show-icon
                    :title="`将自动创建部门：${preview.newDepartments.join('、')}`" />
          <el-table :data="preview.preview" size="small" stripe max-height="320" class="preview-table">
            <el-table-column v-for="col in previewColumns" :key="col" :prop="col" :label="col" min-width="120" show-overflow-tooltip />
          </el-table>
          <div class="import-actions">
            <el-select v-model="duplicateStrategy" class="w200">
              <el-option label="重复工号：后者覆盖" value="last_wins" />
              <el-option label="重复工号：全部拒绝" value="reject_all" />
            </el-select>
            <el-button type="primary" :loading="committing" @click="doCommit">确认导入 {{ preview.validRows }} 行</el-button>
            <el-button @click="preview = null">取消</el-button>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, UploadFilled } from '@element-plus/icons-vue'
import type { UploadFile } from 'element-plus'
import { adminApi } from '@/api'
import { ApiError } from '@/api/request'
import type { AdminEmployee, ImportPreview } from '@/types'
import { useStaffStore } from '@/stores/staff'
import { formatTime } from '@/utils/format'

const staff = useStaffStore()
const isAdmin = computed(() => staff.isAdmin)

const tab = ref('list')
const loading = ref(false)
const error = ref('')
const rows = ref<AdminEmployee[]>([])
const total = ref(0)
const q = reactive({ keyword: '', checkedIn: undefined as boolean | undefined, isGuest: undefined as boolean | undefined, page: 1, size: 20 })

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await adminApi.employees({
      keyword: q.keyword || undefined,
      checkedIn: q.checkedIn, isGuest: q.isGuest, page: q.page, size: q.size,
    })
    rows.value = res.items
    total.value = res.total
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '加载名单失败'
  } finally { loading.value = false }
}

async function exportXlsx(kind: 'checkins' | 'absent' | 'departments') {
  try {
    if (kind === 'checkins') await adminApi.exportCheckins(true)
    else if (kind === 'absent') await adminApi.exportAbsent(true)
    else await adminApi.exportDepartments()
    ElMessage.success('已开始下载（手机号脱敏）')
  } catch (e) {
    ElMessage.error(e instanceof ApiError ? e.message : '导出失败')
  }
}

// 导入
const pendingFile = ref<File | null>(null)
const previewing = ref(false)
const committing = ref(false)
const preview = ref<ImportPreview | null>(null)
const duplicateStrategy = ref<'last_wins' | 'reject_all'>('last_wins')
const previewColumns = computed(() => preview.value?.preview[0] ? Object.keys(preview.value.preview[0]) : [])

function onFileChange(uploadFile: UploadFile) {
  pendingFile.value = uploadFile.raw || null
  preview.value = null
}
async function doPreview() {
  if (!pendingFile.value) return
  previewing.value = true
  try {
    preview.value = await adminApi.importPreview(pendingFile.value)
    ElMessage.success('预览完成，请确认后导入')
  } catch (e) {
    ElMessage.error(e instanceof ApiError ? e.message : '预览失败')
  } finally { previewing.value = false }
}
async function doCommit() {
  if (!preview.value) return
  committing.value = true
  try {
    const res = await adminApi.importCommit(preview.value.batchToken, duplicateStrategy.value)
    ElMessage.success(`导入完成：新增 ${res.inserted}，更新 ${res.updated}，跳过 ${res.skipped}`)
    preview.value = null
    pendingFile.value = null
    tab.value = 'list'
    await load()
  } catch (e) {
    ElMessage.error(e instanceof ApiError ? e.message : '导入失败')
  } finally { committing.value = false }
}

function avatarText(s: string) {
  return ({ pending: '待审', approved: '已通过', rejected: '未通过' } as Record<string, string>)[s] || s
}
function avatarTagType(s: string): 'warning' | 'success' | 'danger' | 'info' {
  return s === 'pending' ? 'warning' : s === 'approved' ? 'success' : s === 'rejected' ? 'danger' : 'info'
}

onMounted(load)
defineExpose({ reload: load })
</script>

<style scoped>
.roster-panel :deep(.el-tabs__header) { margin-bottom: 16px; }
.toolbar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
.toolbar-spacer { flex: 1; }
.w200 { width: 200px; }
.w130 { width: 130px; }
.hint { margin-bottom: 12px; }
.pager { margin-top: 16px; justify-content: flex-end; }
.block { padding: 18px 22px; margin-bottom: 18px; }
.block h3 { margin: 0 0 8px; font-size: 15px; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.block-head h3 { margin: 0; }
.upload { max-width: 420px; margin-bottom: 16px; }
.upload-icon { font-size: 40px; color: var(--brand); }
.import-summary { display: flex; gap: 24px; font-size: 13px; margin-bottom: 14px; }
.import-summary .err { color: var(--err); }
.preview-table { margin: 14px 0; }
.import-actions { display: flex; gap: 12px; align-items: center; }
</style>
