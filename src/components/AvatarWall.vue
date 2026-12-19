<template>
  <div ref="wrap" class="avatar-wall">
    <canvas ref="canvas"></canvas>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import type { WallSlot } from '@/types'

const props = withDefaults(defineProps<{
  slots: WallSlot[]
  gap?: number
  cell?: number
}>(), { gap: 6, cell: 64 })

const wrap = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
let ctx: CanvasRenderingContext2D | null = null
let ro: ResizeObserver | null = null
let raf = 0
const imgCache = new Map<string, HTMLImageElement>()
const animating = new Map<number, number>() // slotIndex -> 动画开始时间
let prevFilled = new Set<number>()

const PALETTE = ['#b23a48', '#c96f1b', '#8a6d3b', '#2e7d5b', '#2f6f9e', '#6b4c9a', '#a3477a']

/** 修正后端未下发的 slotIndex / initial（后端按「先到先亮」排序，数组下标即格子序号）。 */
function normalized(): WallSlot[] {
  return props.slots.map((s, i) => ({
    ...s,
    slotIndex: i,
    initial: s.initial || (s.name ? s.name.trim().slice(0, 1) : '?' ),
  }))
}

function colorFor(i: number) { return PALETTE[i % PALETTE.length] }

function ensureImage(url: string, redraw: () => void) {
  if (imgCache.has(url)) return imgCache.get(url)!
  const img = new Image()
  img.onload = redraw
  img.onerror = () => {} // 加载失败时退回首字色块
  img.src = url
  imgCache.set(url, img)
  return img
}

function draw() {
  const cv = canvas.value
  const box = wrap.value
  if (!cv || !box || !ctx) return
  const cw = box.clientWidth
  const ch = box.clientHeight
  if (cw === 0 || ch === 0) return
  const dpr = window.devicePixelRatio || 1
  cv.width = Math.round(cw * dpr)
  cv.height = Math.round(ch * dpr)
  cv.style.width = cw + 'px'
  cv.style.height = ch + 'px'
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cw, ch)

  const slots = normalized()
  if (!slots.length) return
  const cols = Math.max(1, Math.floor(cw / (props.cell + props.gap)))
  const rows = Math.ceil(slots.length / cols)
  const cellW = (cw - props.gap * (cols - 1)) / cols
  const cellH = Math.min(cellW, (ch - props.gap * (rows - 1)) / rows)
  const size = Math.max(8, Math.min(cellW, cellH))
  const totalW = cols * size + (cols - 1) * props.gap
  const offsetX = (cw - totalW) / 2

  const now = Date.now()
  slots.forEach((s, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = offsetX + col * (size + props.gap)
    const y = row * (size + props.gap)
    const filled = !!s.checkedAt
    const started = animating.get(i)
    let scale = 1
    if (started !== undefined) {
      const p = (now - started) / 360
      if (p >= 1) animating.delete(i)
      else scale = 0.6 + 0.4 * easeOutBack(Math.min(1, p))
    }

    ctx!.save()
    if (scale !== 1) {
      const cx = x + size / 2, cy = y + size / 2
      ctx!.translate(cx, cy)
      ctx!.scale(scale, scale)
      ctx!.translate(-cx, -cy)
    }
    roundRect(ctx!, x, y, size, size, Math.max(3, size * 0.12))

    if (!filled) {
      ctx!.fillStyle = 'rgba(255,255,255,0.06)'
      ctx!.fill()
      ctx!.restore()
      return
    }

    if (s.avatarUrl) {
      ctx!.clip()
      const img = ensureImage(s.avatarUrl, draw)
      if (img.complete && img.naturalWidth > 0) {
        const src = coverRect(img, size, size)
        ctx!.drawImage(img, src.sx, src.sy, src.sw, src.sh, x, y, size, size)
      } else {
        ctx!.fillStyle = colorFor(i); ctx!.fill()
      }
      ctx!.restore()
    } else {
      ctx!.fillStyle = colorFor(i)
      ctx!.fill()
      ctx!.fillStyle = 'rgba(255,255,255,0.92)'
      ctx!.font = `600 ${Math.max(11, size * 0.42)}px -apple-system, "PingFang SC", sans-serif`
      ctx!.textAlign = 'center'
      ctx!.textBaseline = 'middle'
      ctx!.fillText(s.initial || '?', x + size / 2, y + size / 2)
      ctx!.restore()
    }
  })

  if (animating.size) raf = requestAnimationFrame(draw)
}

function easeOutBack(t: number) {
  const c1 = 1.70158, c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}

/** 等比裁切（cover）源矩形 */
function coverRect(img: HTMLImageElement, w: number, h: number) {
  const ir = img.naturalWidth / img.naturalHeight
  const tr = w / h
  if (ir > tr) {
    const sw = img.naturalHeight * tr
    return { sx: (img.naturalWidth - sw) / 2, sy: 0, sw, sh: img.naturalHeight }
  }
  const sh = img.naturalWidth / tr
  return { sx: 0, sy: (img.naturalHeight - sh) / 2, sw: img.naturalWidth, sh }
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

watch(() => props.slots, (next) => {
  const filled = new Set<number>()
  next.forEach((s, i) => { if (s.checkedAt) filled.add(i) })
  const now = Date.now()
  filled.forEach((i) => { if (!prevFilled.has(i)) animating.set(i, now) })
  prevFilled = filled
  cancelAnimationFrame(raf)
  draw()
}, { deep: true })

onMounted(() => {
  ctx = canvas.value?.getContext('2d') ?? null
  ro = new ResizeObserver(() => draw())
  if (wrap.value) ro.observe(wrap.value)
  draw()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  ro?.disconnect()
})
</script>

<style scoped>
.avatar-wall { width: 100%; height: 100%; overflow: hidden; }
canvas { display: block; }
</style>
