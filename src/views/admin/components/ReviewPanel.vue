<template>
  <div class="review-panel">
    <el-tabs v-model="tab">
      <!-- 头像审核 -->
      <el-tab-pane label="头像审核" name="avatar">
        <div class="toolbar">
          <el-radio-group v-model="avatarStatus" @change="loadAvatars">
            <el-radio-button value="pending">待审核</el-radio-button>
            <el-radio-button value="approved">已通过</el-radio-button>
            <el-radio-button value="rejected">未通过</el-radio-button>
          </el-radio-group>
          <div class="toolbar-spacer" />
          <el-button v-if="avatarStatus === 'pending'" type="success" plain
                     :disabled="!selectedAvatars.length" @click="batchApprove">
            批量通过（{{ selectedAvatars.length }}）
          </el-button>
        </div>
        <div class="avatar-grid" v-loading="avatarLoading">
          <label v-for="emp in avatarRows" :key="emp.employeeId" class="avatar-card card">
            <el-checkbox v-if="avatarStatus === 'pending'" v-model="selectedAvatars" :value="emp.employeeId" class="avatar-check" @click.stop />
            <div class="avatar-preview">
              <img v-if="emp.avatarUrl" :src="avatarUrl(emp.avatarUrl)" alt="头像" />
              <el-avatar v-else :size="64">{{ emp.name?.slice(0, 1) }}</el-avatar>
            </div>
            <div class="avatar-meta">
              <b>{{ emp.name }}</b> <span class="muted">{{ emp.empNo }}</span>
            </div>
            <div v-if="avatarStatus === 'pending'" class="avatar-actions">
              <el-button type="success" size="small" @click.stop="reviewAvatarItem(emp, 'approve')">通过</el-button>
              <el-button type="danger" size="small" plain @click.stop="reviewAvatarItem(emp, 'reject')">驳回</el-button>
            </div>
          </label>
        </div>
        <el-empty v-if="!avatarRows.length && !avatarLoading" description="没有待审核的头像" :image-size="90" />
        <el-pagination class="pager" background layout="total, prev, pager, next"
                       v-model:current-page="avatarPage" :page-size="20" :total="avatarTotal" @change="loadAvatars" />
      </el-tab-pane>

      <!-- 祝福语审核 -->
      <el-tab-pane label="祝福语审核" name="wish">
        <div class="toolbar">
          <el-radio-group v-model="wishStatus" @change="loadWishes">
            <el-radio-button value="pending">待审核</el-radio-button>
            <el-radio-button value="approved">已上墙</el-radio-button>
            <el-radio-button value="rejected">未通过</el-radio-button>
          </el-radio-group>
        </div>
        <el-table :data="wishRows" v-loading="wishLoading" stripe size="small">
          <el-table-column prop="name" label="姓名" width="100" />
          <el-table-column prop="deptName" label="部门" width="110">
            <template #default="{ row }: { row: AdminWish }">{{ row.deptName || '—' }}</template>
          </el-table-column>
          <el-table-column prop="content" label="祝福语" min-width="260" show-overflow-tooltip />
          <el-table-column label="驳回原因" min-width="140">
            <template #default="{ row }: { row: AdminWish }">{{ row.rejectReason || '—' }}</template>
          </el-table-column>
          <el-table-column label="提交时间" width="170">
            <template #default="{ row }: { row: AdminWish }">{{ formatTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }: { row: AdminWish }">
              <template v-if="wishStatus === 'pending'">
                <el-button type="success" size="small" @click="reviewWishItem(row, 'approve')">通过</el-button>
                <el-button type="danger" size="small" plain @click="reviewWishItem(row, 'reject')">驳回</el-button>
              </template>
              <span v-else class="muted">已处理</span>
            </template>
          </el-table-column>
          <template #empty><el-empty description="没有待审核的祝福语" :image-size="80" /></template>
        </el-table>
        <el-pagination class="pager" background layout="total, prev, pager, next"
                       v-model:current-page="wishPage" :page-size="20" :total="wishTotal" @change="loadWishes" />
      </el-tab-pane>

      <!-- 敏感词 -->
      <el-tab-pane label="敏感词库" name="words">
        <section class="card block">
          <h3>新增敏感词</h3>
          <div class="word-add">
            <el-input v-model="newWord" placeholder="输入敏感词（≤64 字）" maxlength="64" clearable class="w280"
                      @keyup.enter="addWord" />
            <el-button type="primary" :loading="adding" @click="addWord">添加</el-button>
          </div>
        </section>
        <section class="card block">
          <div class="block-head"><h3>词库（{{ words.length }}）</h3></div>
          <el-table :data="words" v-loading="wordsLoading" stripe size="small">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="word" label="敏感词" min-width="200" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }: { row: SensitiveWord }">
                <el-tag :type="row.enabled ? 'success' : 'info'" size="small" effect="light">
                  {{ row.enabled ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }: { row: SensitiveWord }">
                <el-button type="danger" size="small" text @click="deleteWordItem(row)">删除</el-button>
              </template>
            </el-table-column>
            <template #empty><el-empty description="词库为空" :image-size="80" /></template>
          </el-table>
        </section>
      </el-tab-pane>
    </el-tabs>

    <!-- 驳回原因弹窗 -->
    <el-dialog v-model="rejectVisible" :title="rejectTitle" width="420px" :close-on-click-modal="false">
      <el-form label-position="top">
        <el-form-item label="驳回原因（可选）">
          <el-input v-model="rejectReason" type="textarea" :rows="3" maxlength="128" show-word-limit placeholder="填写原因便于员工理解" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="rejectVisible = false">取消</el-button>
        <el-button type="danger" :loading="reviewing" @click="confirmReject">确认驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { adminApi } from '@/api'
import { ApiError } from '@/api/request'
import { formatTime } from '@/utils/format'
import type { AdminEmployee, AdminWish, SensitiveWord } from '@/types'

const tab = ref('avatar')

// 头像审核
const avatarStatus = ref('pending')
const avatarRows = ref<AdminEmployee[]>([])
const avatarTotal = ref(0)
const avatarPage = ref(1)
const avatarLoading = ref(false)
const selectedAvatars = ref<number[]>([])
const avatarUrl = (u: string) => u.startsWith('http') ? u : u

async function loadAvatars() {
  avatarLoading.value = true
  selectedAvatars.value = []
  try {
    const res = await adminApi.avatars(avatarStatus.value, avatarPage.value, 20)
    avatarRows.value = res.items; avatarTotal.value = res.total
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载头像失败') }
  finally { avatarLoading.value = false }
}

async function reviewAvatarItem(emp: AdminEmployee, action: 'approve' | 'reject') {
  if (action === 'approve') {
    try {
      await adminApi.reviewAvatar(emp.employeeId, 'approve')
      ElMessage.success(`已通过 ${emp.name} 的头像`)
      await loadAvatars()
    } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '审核失败') }
  } else {
    openReject(`驳回 ${emp.name} 的头像`, async (reason) => {
      await adminApi.reviewAvatar(emp.employeeId, 'reject', reason)
    })
  }
}
async function batchApprove() {
  if (!selectedAvatars.value.length) return
  try {
    const res = await adminApi.batchApproveAvatars([...selectedAvatars.value])
    ElMessage.success(`批量通过 ${res.approved} 个头像`)
    await loadAvatars()
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '批量审核失败') }
}

// 祝福语审核
const wishStatus = ref('pending')
const wishRows = ref<AdminWish[]>([])
const wishTotal = ref(0)
const wishPage = ref(1)
const wishLoading = ref(false)
async function loadWishes() {
  wishLoading.value = true
  try {
    const res = await adminApi.wishes(wishStatus.value, wishPage.value, 20)
    wishRows.value = res.items; wishTotal.value = res.total
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载祝福语失败') }
  finally { wishLoading.value = false }
}
async function reviewWishItem(wish: AdminWish, action: 'approve' | 'reject') {
  if (action === 'approve') {
    try {
      await adminApi.reviewWish(wish.id, 'approve')
      ElMessage.success('已通过祝福语')
      await loadWishes()
    } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '审核失败') }
  } else {
    openReject('驳回祝福语', async (reason) => {
      await adminApi.reviewWish(wish.id, 'reject', reason)
    })
  }
}

// 驳回弹窗（头像/祝福语共用）
const rejectVisible = ref(false)
const rejectTitle = ref('')
const rejectReason = ref('')
const reviewing = ref(false)
let rejectAction: ((reason: string) => Promise<void>) | null = null
function openReject(title: string, action: (reason: string) => Promise<void>) {
  rejectTitle.value = title; rejectReason.value = ''; rejectAction = action; rejectVisible.value = true
}
async function confirmReject() {
  if (!rejectAction) return
  reviewing.value = true
  try {
    await rejectAction(rejectReason.value.trim())
    ElMessage.success('已驳回')
    rejectVisible.value = false
    await loadAvatars(); await loadWishes()
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '驳回失败') }
  finally { reviewing.value = false }
}

// 敏感词
const words = ref<SensitiveWord[]>([])
const wordsLoading = ref(false)
const newWord = ref('')
const adding = ref(false)
async function loadWords() {
  wordsLoading.value = true
  try { words.value = await adminApi.sensitiveWords() }
  catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '加载敏感词失败') }
  finally { wordsLoading.value = false }
}
async function addWord() {
  const w = newWord.value.trim()
  if (!w) { ElMessage.warning('请输入敏感词'); return }
  adding.value = true
  try {
    await adminApi.addSensitiveWord(w)
    ElMessage.success('已添加'); newWord.value = ''; await loadWords()
  } catch (e) { ElMessage.error(e instanceof ApiError ? e.message : '添加失败') }
  finally { adding.value = false }
}
async function deleteWordItem(word: SensitiveWord) {
  try {
    await ElMessageBox.confirm(`删除敏感词「${word.word}」？`, '确认', { type: 'warning' })
    await adminApi.deleteSensitiveWord(word.id)
    ElMessage.success('已删除'); await loadWords()
  } catch (e) {
    if (e !== 'cancel') ElMessage.error(e instanceof ApiError ? e.message : '删除失败')
  }
}

onMounted(() => { loadAvatars(); loadWishes(); loadWords() })
defineExpose({ reload: () => { loadAvatars(); loadWishes(); loadWords() } })
</script>

<style scoped>
.toolbar { display: flex; gap: 12px; align-items: center; margin-bottom: 16px; }
.toolbar-spacer { flex: 1; }
.avatar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 14px; }
.avatar-card { position: relative; padding: 16px; text-align: center; }
.avatar-check { position: absolute; top: 8px; left: 8px; }
.avatar-preview { height: 72px; display: grid; place-items: center; margin-bottom: 10px; }
.avatar-preview img { width: 64px; height: 64px; object-fit: cover; border-radius: 50%; }
.avatar-meta { font-size: 13px; margin-bottom: 10px; }
.avatar-actions { display: flex; gap: 8px; justify-content: center; }
.pager { margin-top: 16px; justify-content: flex-end; }
.block { padding: 18px 22px; margin-bottom: 18px; }
.block h3 { margin: 0 0 12px; font-size: 15px; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.block-head h3 { margin: 0; }
.word-add { display: flex; gap: 10px; }
.w280 { width: 280px; }
</style>
