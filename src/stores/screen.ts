import { defineStore } from 'pinia'
import { ref, computed, shallowRef } from 'vue'
import { screenApi } from '@/api'
import type { ScreenState, ScreenMode } from '@/types'

/**
 * 连接状态机：
 *  connected — SSE 正常
 *  reconnecting — SSE 断开重试中（浏览器原生重连）
 *  polling — 连续 3 次 SSE 失败，降级为轮询
 *  offline — 轮询也失败，保持最后状态并显示「网络重连中」
 */
export type ConnState = 'connecting' | 'connected' | 'reconnecting' | 'polling' | 'offline'

export const useScreenStore = defineStore('screen', () => {
  const state = shallowRef<ScreenState | null>(null)
  const version = ref(0)
  const conn = ref<ConnState>('connecting')
  const mode = computed<ScreenMode>(() => state.value?.mode ?? 'main')
  const hasData = computed(() => !!state.value)

  let es: EventSource | null = null
  let pollTimer: number | null = null
  let sseFailCount = 0
  let stopped = false
  const SSE_FAIL_THRESHOLD = 3

  /** 首屏全量快照 */
  async function loadState() {
    try {
      state.value = await screenApi.state()
      return true
    } catch {
      return false
    }
  }

  /** 把 SSE 增量事件合并进快照；stats 只更新统计，mode 切换整体刷新 */
  function applyEvent(event: string, raw: string) {
    let data: any
    try { data = JSON.parse(raw) } catch { return }
    const s = state.value
    if (!s) return
    switch (event) {
      case 'connected':
        version.value = typeof data.version === 'number' ? data.version : version.value
        break
      case 'stats':
        if (data.overview) s.overview = data.overview
        if (data.departments) s.departments = data.departments
        break
      case 'checkin':
        // 新签到只更新最近列表；统计以每 5s 的 stats 心跳为准，避免重复计数
        if (data.name) s.recentCheckins = [data, ...s.recentCheckins].slice(0, 20)
        break
      case 'mode':
        // mode 事件 data 形如 { mode, autoRotateSec, showAvatar }，按服务端为准局部更新
        if (data.mode) s.mode = data.mode
        if (typeof data.autoRotateSec === 'number') s.autoRotateSec = data.autoRotateSec
        if (typeof data.showAvatar === 'boolean') s.showAvatar = data.showAvatar
        break
      case 'avatar':
      case 'wish':
      case 'lottery':
        // 这些事件涉及墙/祝福/获奖列表，拉一次全量最稳妥（低频）
        refreshQuietly()
        break
      case 'ping':
        break
      default:
        break
    }
    state.value = { ...s } // 触发响应式更新
  }

  async function refreshQuietly() {
    try { state.value = await screenApi.state() } catch { /* 保持最后状态 */ }
  }

  function connect() {
    stop()
    stopped = false
    conn.value = 'connecting'
    const url = '/api/screen/stream'
    es = new EventSource(url)

    es.onopen = () => {
      sseFailCount = 0
      conn.value = 'connected'
      stopPolling()
    }

    const events = ['connected', 'stats', 'checkin', 'avatar', 'wish', 'lottery', 'mode', 'ping']
    events.forEach((name) => {
      es!.addEventListener(name, (e: MessageEvent) => {
        sseFailCount = 0
        applyEvent(name, e.data)
      })
    })

    es.onerror = () => {
      if (stopped) return
      sseFailCount += 1
      if (sseFailCount >= SSE_FAIL_THRESHOLD) {
        es?.close()
        es = null
        startPolling()
      } else {
        conn.value = 'reconnecting' // 浏览器原生自动重连
      }
    }
  }

  /** 降级轮询：仅 changed 时拉全量快照 */
  function startPolling() {
    if (pollTimer || stopped) return
    conn.value = 'polling'
    const tick = async () => {
      if (stopped) return
      try {
        const res = await screenApi.poll(version.value)
        sseFailCount = 0
        conn.value = 'polling'
        if (res.changed && res.state) {
          state.value = res.state
          version.value += 1
        }
      } catch {
        conn.value = 'offline' // 轮询也失败：保持最后状态
      }
    }
    tick()
    pollTimer = window.setInterval(tick, 5000)
  }

  function stopPolling() {
    if (pollTimer !== null) { window.clearInterval(pollTimer); pollTimer = null }
  }

  function stop() {
    stopped = true
    es?.close()
    es = null
    stopPolling()
  }

  async function start() {
    const ok = await loadState()
    if (!ok) conn.value = 'offline'
    if (!stopped) connect()
  }

  return { state, version, conn, mode, hasData, start, stop, connect, loadState }
})
