<template>
  <div class="extras">
    <!-- 核验码 -->
    <section class="card block">
      <h3>我的核验码</h3>
      <p class="muted">工作人员扫码核验，无需重复排队</p>
      <div v-if="codeLoading" class="state muted"><van-loading size="20px" /> 生成中…</div>
      <div v-else-if="codeData" class="qr-wrap">
        <img :src="qrDataUrl" alt="核验二维码" />
        <p class="muted expire">有效期至 {{ formatTime(codeData.expireAt) }}</p>
      </div>
      <div v-else class="state muted">核验码暂不可用</div>
    </section>

    <!-- 头像上传 -->
    <section class="card block">
      <h3>上传头像 <span class="tag">上墙用</span></h3>
      <p class="muted">审核通过后出现在大屏头像墙，不传也能正常签到</p>
      <div class="avatar-row">
        <div class="avatar-preview" :style="avatarStyle">{{ (auth.employee?.name || '年').slice(0, 1) }}</div>
        <div class="avatar-actions">
          <van-uploader :after-read="onAvatar" :max-count="1" accept="image/jpeg,image/png,image/webp">
            <van-button size="small" round :loading="avatarLoading">选择图片</van-button>
          </van-uploader>
          <van-button v-if="hasAvatar" size="small" round plain @click="onRevoke">撤销</van-button>
        </div>
      </div>
      <p v-if="avatarMsg" class="tip" :class="{ err: avatarIsErr }">{{ avatarMsg }}</p>
    </section>

    <!-- 祝福语 -->
    <section class="card block">
      <h3>写句祝福 <span class="tag">上墙用</span></h3>
      <p class="muted">审核通过后会展示在大屏祝福区</p>
      <van-field
        v-model="wishText"
        type="textarea"
        rows="2"
        maxlength="200"
        show-word-limit
        placeholder="新的一年，愿…"
      />
      <div class="wish-foot">
        <span v-if="wishStatus" class="status" :class="'s-' + wishStatus">{{ wishStatusText }}</span>
        <van-button size="small" round type="primary" :loading="wishLoading" @click="onWish">提交祝福</van-button>
      </div>
      <p v-if="wishMsg" class="tip" :class="{ err: wishIsErr }">{{ wishMsg }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import QRCode from 'qrcode'
import { useAuthStore } from '@/stores/auth'
import { avatarApi, checkinApi, wishApi } from '@/api'
import { ApiError } from '@/api/request'
import { compressImage } from '@/utils/image'
import type { VerifyCodeData, Wish } from '@/types'

const auth = useAuthStore()

// --- 核验码 ---
const codeData = ref<VerifyCodeData | null>(null)
const qrDataUrl = ref('')
const codeLoading = ref(true)
onMounted(async () => {
  try {
    codeData.value = await checkinApi.verifyCode()
    qrDataUrl.value = await QRCode.toDataURL(codeData.value.qrContent, {
      width: 240, margin: 1, color: { dark: '#5c121d', light: '#fffdf9' },
    })
  } catch { codeData.value = null } finally { codeLoading.value = false }
})
function formatTime(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

// --- 头像 ---
const avatarLoading = ref(false)
const avatarMsg = ref('')
const avatarIsErr = ref(false)
const avatarUrl = ref<string | null>(null)
const hasAvatar = computed(() => !!avatarUrl.value)
const avatarStyle = computed(() => avatarUrl.value
  ? { backgroundImage: `url(${avatarUrl.value})`, backgroundSize: 'cover', backgroundPosition: 'center' }
  : {})
onMounted(async () => {
  try {
    const me = await auth.fetchMe()
    avatarUrl.value = me.employee.avatarUrl ?? null
    if (me.employee.avatarStatus === 'pending') { avatarMsg.value = '头像待审核中'; avatarIsErr.value = false }
    if (me.employee.avatarStatus === 'rejected') { avatarMsg.value = '头像未通过审核，请更换'; avatarIsErr.value = true }
  } catch { /* 忽略，头像非必须 */ }
})
async function onAvatar(item: Parameters<import('vant').UploaderAfterRead>[0]) {
  const first = Array.isArray(item) ? item[0] : item
  const file = first?.file
  if (!file) return
  avatarLoading.value = true
  avatarMsg.value = ''
  try {
    const compressed = await compressImage(file)
    const res = await avatarApi.upload(compressed)
    avatarUrl.value = res.avatarUrl
    avatarMsg.value = '上传成功，待审核后上墙'
    avatarIsErr.value = false
  } catch (e) {
    avatarMsg.value = e instanceof ApiError ? e.message : '头像上传失败，不影响签到'
    avatarIsErr.value = true
  } finally { avatarLoading.value = false }
}
async function onRevoke() {
  try {
    await avatarApi.revoke()
    avatarUrl.value = null
    avatarMsg.value = '已撤销头像'
    avatarIsErr.value = false
  } catch (e) { avatarMsg.value = '撤销失败，请重试'; avatarIsErr.value = true }
}

// --- 祝福语 ---
const wishText = ref('')
const wishStatus = ref<'pending' | 'approved' | 'rejected' | ''>('')
const wishLoading = ref(false)
const wishMsg = ref('')
const wishIsErr = ref(false)
const wishStatusText = computed(() => ({
  pending: '待审核', approved: '已上墙', rejected: '未通过', '': '',
}[wishStatus.value]))
onMounted(async () => {
  try {
    const w: Wish | null = await wishApi.mine()
    if (w) { wishText.value = w.content; wishStatus.value = w.status }
  } catch { /* 忽略 */ }
})
async function onWish() {
  if (!wishText.value.trim()) { wishMsg.value = '先写点什么吧'; wishIsErr.value = true; return }
  wishLoading.value = true
  wishMsg.value = ''
  try {
    const res = await wishApi.submit(wishText.value.trim())
    wishStatus.value = res.status as typeof wishStatus.value
    wishMsg.value = res.status === 'approved' ? '已上墙！' : '提交成功，待审核'
    wishIsErr.value = false
  } catch (e) {
    wishMsg.value = e instanceof ApiError ? e.message : '提交失败，请重试'
    wishIsErr.value = true
  } finally { wishLoading.value = false }
}
</script>

<style scoped>
.extras { display: flex; flex-direction: column; gap: 14px; }
.block { padding: 18px; }
.block h3 { margin: 0 0 4px; font-size: 16px; }
.block p.muted { font-size: 12px; margin: 0 0 14px; }
.tag { font-size: 11px; color: var(--brand); background: rgba(124,29,43,.08); padding: 2px 8px; border-radius: 8px; vertical-align: middle; }
.state { display: flex; align-items: center; gap: 8px; min-height: 60px; }
.qr-wrap { text-align: center; }
.qr-wrap img { width: 180px; height: 180px; border-radius: 8px; }
.expire { font-size: 12px; margin: 8px 0 0; }
.avatar-row { display: flex; align-items: center; gap: 16px; }
.avatar-preview {
  width: 64px; height: 64px; border-radius: 50%; flex: none;
  display: grid; place-items: center; font-size: 26px; color: #fff;
  background-color: var(--brand); overflow: hidden;
}
.avatar-actions { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.wish-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; }
.status { font-size: 12px; padding: 3px 10px; border-radius: 10px; }
.s-pending { color: #9a6b00; background: #fff5d6; }
.s-approved { color: var(--ok); background: #e3f4ea; }
.s-rejected { color: var(--err); background: #fde8e6; }
.tip { font-size: 12px; margin: 10px 0 0; color: var(--ok); }
.tip.err { color: var(--err); }
</style>
