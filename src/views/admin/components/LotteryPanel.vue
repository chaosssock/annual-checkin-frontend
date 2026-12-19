<template>
  <div class="lottery-panel">
    <el-tabs v-model="tab">
      <el-tab-pane label="奖项设置" name="prizes">
        <div class="toolbar">
          <el-button type="primary" @click="openPrizeDialog()">新增奖项</el-button>
          <span class="muted">开奖按奖项依次进行，名额用尽后需重新配置</span>
        </div>
        <el-table :data="prizes" v-loading="loading" stripe size="small">
          <el-table-column prop="level" label="级别" width="80">
            <template #default="{ row }: { row: LotteryPrize }">
              <el-tag :type="levelType(row.level)" size="small" effect="dark">{{ row.level }} 等奖</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="奖项名称" min-width="160" />
          <el-table-column prop="quota" label="名额" width="90" />
          <el-table-column label="已抽" width="120">
            <template #default="{ row }: { row: LotteryPrize }">
              <el-progress :percentage="quotaPercent(row)" :stroke-width="12" />
            </template>
          </el-table-column>
          <el-table-column prop="sortOrder" label="排序" width="80" />
          <el-table-column label="操作" width="220" fixed="right">
            <template #default="{ row }: { row: LotteryPrize }">
              <el-button type="success" size="small" :disabled="row.drawn >= row.quota" @click="doDraw(row)">开奖</el-button>
              <el-button size="small" @click="openPrizeDialog(row)">编辑</el-button>
              <el-button type="danger" size="small" text :disabled="row.drawn > 0" @click="deletePrizeItem(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty><el-empty description="暂无奖项" :image-size="80" /></template>
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="中奖名单" name="winners">
        <div class="toolbar">
          <el-select v-model="winnerPrize" placeholder="全部奖项" clearable class="w180" @change="loadWinners">
            <el-option v-for="p in prizes" :key="p.prizeId" :label="p.name" :value="p.prizeId" />
          </el-select>
          <el-button @click="loadWinners">刷新</el-button>
        </div>
        <el-table :data="winners" v-loading="winnerLoading" stripe size="small">
          <el-table-column prop="name" label="姓名" width="110" />
          <el-table-column prop="empNo" label="工号" width="110" />
          <el-table-column prop="deptName" label="部门" min-width="120">
            <template #default="{ row }: { row: LotteryWinner }">{{ row.deptName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="prizeName" label="奖项" min-width="140" />
          <el-table-column label="状态" width="100">
            <template #default="{ row }: { row: LotteryWinner }">
              <el-tag :type="row.status === 'confirmed' ? 'success' : 'info'" size="small" effect="light">
                {{ row.status === 'confirmed' ? '有效' : '已作废' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="开奖时间" min-width="170">
            <template #default="{ row }: { row: LotteryWinner }">{{ formatTime(row.drawnAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
            <template #default="{ row }: { row: LotteryWinner }">
              <el-button v-if="row.status === 'confirmed'" type="danger" size="small" text @click="voidWinnerItem(row)">作废</el-button>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <template #empty><el-empty description="暂无中奖记录" :image-size="80" /></template>
        </el-table>
      </el-tab-pane>
    </el-tabs>

    <!-- 奖项编辑弹窗 -->
    <el-dialog v-model="prizeVisible" :title="editingPrize ? '编辑奖项' : '新增奖项'" width="440px" :close-on-click-modal="false">
      <el-form label-position="top">
        <el-form-item label="奖项名称">
          <el-input v-model="prizeForm.name" maxlength="64" placeholder="如：特等奖" />
        </el-form-item>
        <el-form-item label="级别">
          <el-input-number v-model="prizeForm.level" :min="1" :max="99" />
          <span class="muted form-hint">1 = 一等奖，数字越小级别越高</span>
        </el-form-item>
        <el-form-item label="名额">
          <el-input-number v-model="prizeForm.quota" :min="1" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="prizeForm.sortOrder" :min="0" />
        </el-form-item>
        <el-alert v-if="prizeError" :title="prizeError" type="error" show-icon :closable="false" />
      </el-form>
      <template #footer>
        <el-button @click="prizeVisible = false">取消</el-button>
        <el-button type="primary" :loading="prizeSubmitting" @click="savePrize">保存</el-button>
      </template>
    </el-dialog>

    <!-- 开奖结果弹窗 -->
    <el-dialog v-model="drawVisible" title="开奖结果" width="520px" :close-on-click-modal="false">
      <template v-if="drawResult">
        <el-alert type="success" :closable="false" show-icon
                  :title="`本轮抽出 ${drawResult.winners.length} 人，剩余名额 ${drawResult.remainingQuota}，候选池 ${drawResult.candidatePoolSize} 人`" />
        <div class="winner-cards">
          <div v-for="(w, i) in drawResult.winners" :key="w.employeeId" class="winner-card">
            <el-avatar :size="48" class="winner-avatar">{{ w.name?.slice(0, 1) }}</el-avatar>
            <div><b>{{ w.name }}</b><div class="muted">{{ w.deptName || '—' }}</div></div>
            <el-tag size="small" type="warning">第 {{ i + 1 }} 位</el-tag>
          </div>
        </div>
        <div class="muted draw-tip">结果已推送到大屏，可在「中奖名单」查看与作废。</div>
      </template>
      <template #footer><el-button type="primary" @click="drawVisible = false">完成</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { adminApi } from '@/api'
import { ApiError } from '@/api/request'
import { formatTime } from '@/utils/format'
import type { LotteryPrize, DrawResult, LotteryWinner } from '@/types'

const tab = ref('prizes')
const loading = ref(false)
const prizes = ref<LotteryPrize[]>([])

async function loadPrizes() {
  loading.value = true
  try { prizes.value = await adminApi.prizes() }
  catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载奖项失败') }
  finally { loading.value = false }
}
function quotaPercent(p: LotteryPrize) { return p.quota ? Math.min(100, Math.round(p.drawn / p.quota * 100)) : 0 }
function levelType(level: number): 'danger' | 'warning' | 'success' | 'info' {
  return level === 1 ? 'danger' : level === 2 ? 'warning' : level === 3 ? 'success' : 'info'
}

// 奖项编辑
const prizeVisible = ref(false)
const editingPrize = ref<LotteryPrize | null>(null)
const prizeForm = reactive({ name: '', level: 1, quota: 1, sortOrder: 0 })
const prizeError = ref('')
const prizeSubmitting = ref(false)
function openPrizeDialog(p?: LotteryPrize) {
  editingPrize.value = p || null
  prizeForm.name = p?.name || ''
  prizeForm.level = p?.level ?? 1
  prizeForm.quota = p?.quota ?? 1
  prizeForm.sortOrder = p?.sortOrder ?? 0
  prizeError.value = ''
  prizeVisible.value = true
}
async function savePrize() {
  if (!prizeForm.name.trim()) { prizeError.value = '奖项名称必填'; return }
  prizeSubmitting.value = true; prizeError.value = ''
  try {
    if (editingPrize.value) {
      await adminApi.updatePrize(editingPrize.value.prizeId, {
        name: prizeForm.name.trim(), quota: prizeForm.quota, sortOrder: prizeForm.sortOrder,
      })
      ElMessage.success('已修改奖项')
    } else {
      await adminApi.addPrize({
        name: prizeForm.name.trim(), level: prizeForm.level, quota: prizeForm.quota, sortOrder: prizeForm.sortOrder,
      })
      ElMessage.success('已新增奖项')
    }
    prizeVisible.value = false
    await loadPrizes(); await loadWinners()
  } catch (e) { prizeError.value = e instanceof ApiError ? e.message : '保存失败' }
  finally { prizeSubmitting.value = false }
}
async function deletePrizeItem(p: LotteryPrize) {
  try {
    await ElMessageBox.confirm(`删除奖项「${p.name}」？`, '确认', { type: 'warning' })
    await adminApi.deletePrize(p.prizeId)
    ElMessage.success('已删除'); await loadPrizes()
  } catch (e) { if (e !== 'cancel') ElMessage.error(e instanceof ApiError ? e.message : '删除失败') }
}

// 开奖
const drawVisible = ref(false)
const drawResult = ref<DrawResult | null>(null)
async function doDraw(p: LotteryPrize) {
  try {
    await ElMessageBox.confirm(
      `确认对「${p.name}」开奖？将抽出 ${p.quota - p.drawn} 人，结果立即推送大屏。`,
      '开奖确认', { type: 'warning', confirmButtonText: '开始开奖' })
    ElMessage.info('正在开奖…')
    drawResult.value = await adminApi.draw(p.prizeId)
    drawVisible.value = true
    await loadPrizes(); await loadWinners()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e instanceof ApiError ? e.message : '开奖失败')
  }
}

// 中奖名单
const winnerPrize = ref<number | undefined>(undefined)
const winners = ref<LotteryWinner[]>([])
const winnerLoading = ref(false)
async function loadWinners() {
  winnerLoading.value = true
  try { winners.value = await adminApi.winners(winnerPrize.value) }
  catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载中奖名单失败') }
  finally { winnerLoading.value = false }
}
async function voidWinnerItem(w: LotteryWinner) {
  try {
    const { value } = await ElMessageBox.prompt('作废原因（如：员工已离场）', '作废中奖记录', {
      inputType: 'textarea', inputValidator: (v) => !!v.trim() || '请填写作废原因',
    })
    await adminApi.voidWinner(w.id, value)
    ElMessage.success('已作废，该员工回到候选池')
    await loadWinners()
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e instanceof ApiError ? e.message : '作废失败')
  }
}

onMounted(() => { loadPrizes(); loadWinners() })
defineExpose({ reload: () => { loadPrizes(); loadWinners() } })
</script>

<style scoped>
.toolbar { display: flex; gap: 12px; align-items: center; margin-bottom: 14px; }
.w180 { width: 180px; }
.form-hint { margin-left: 12px; font-size: 12px; }
.winner-cards { display: grid; gap: 10px; margin: 16px 0; max-height: 320px; overflow-y: auto; }
.winner-card { display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: var(--bg); border-radius: 10px; }
.winner-avatar { background: var(--brand); color: #fff; }
.winner-card > div { flex: 1; }
.draw-tip { font-size: 12px; }
</style>
