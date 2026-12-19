import type { GeoPosition } from '@/types'

/**
 * 获取定位。优先微信 JS-SDK（在公众号内），否则用浏览器 Geolocation。
 * 失败时返回 null，由调用方走「动态码兜底」，不阻塞签到。
 */
export function getPosition(timeoutMs = 8000): Promise<GeoPosition | null> {
  return new Promise((resolve) => {
    const w = window as typeof window & { wx?: any }
    if (w.wx?.getLocation) {
      w.wx.getLocation({
        type: 'wgs84',
        success: (res: any) => resolve({ lat: res.latitude, lng: res.longitude, accuracy: res.accuracy ?? 0 }),
        fail: () => resolve(browserPosition(timeoutMs)),
      })
      return
    }
    resolve(browserPosition(timeoutMs))
  })
}

function browserPosition(timeoutMs: number): Promise<GeoPosition | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    let settled = false
    const done = (v: GeoPosition | null) => { if (!settled) { settled = true; resolve(v) } }
    const timer = setTimeout(() => done(null), timeoutMs)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer)
        done({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
      },
      () => { clearTimeout(timer); done(null) },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
    )
  })
}
