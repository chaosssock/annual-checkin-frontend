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
  let codeTimer: number | null = null
  let sseFailCount = 0
  let stopped = false
  const SSE_FAIL_THRESHOLD = 3

  /**
   * 动态码按服务端返回的到期时间对齐刷新。
   * SSE 的 stats/ping 不携带动态码，降级 poll 的版本号也不计入动态码，
   * 因此必须在到期时主动拉一次全量快照，否则码会一直停留在首屏值。
   */
  function scheduleCodeRefresh(ok = true) {
    if (codeTimer !== null) { window.clearTimeout(codeTimer); codeTimer = null }
    if (stopped) return
    const expireAt = state.value?.dynamicCodeExpireAt
    if (!expireAt) return
    const remain = new Date(expireAt).getTime() - Date.now()
    // 到期后 200ms 再拉，避开时间片边界；失败退避 5s；异常时间兜底 60s
    const delay = !ok ? 5_000 : remain > 0 ? remain + 200 : 200
    codeTimer = window.setTimeout(async () => {
      codeTimer = null
      await refreshQuietly()
    }, Math.min(delay, 60_000))
  }

  /** 首屏全量快照 */
  async function loadState() {
    try {
      state.value = await screenApi.state()
      scheduleCodeRefresh()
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
    let ok = false
    try {
      state.value = await screenApi.state()
      ok = true
    } catch { /* 保持最后状态 */ }
    scheduleCodeRefresh(ok)
  }

  function connect() {
    stop()
    stopped = false
    scheduleCodeRefresh() // stop() 会清掉首屏定时器，重连时重新排上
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
          scheduleCodeRefresh()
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
    if (codeTimer !== null) { window.clearTimeout(codeTimer); codeTimer = null }
  }

  async function start() {
    const ok = await loadState()
    if (!ok) conn.value = 'offline'
    if (!stopped) connect()
  }

  return { state, version, conn, mode, hasData, start, stop, connect, loadState }
})
