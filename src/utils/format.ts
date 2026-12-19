/** 后台统一的 ISO 时间显示格式化（东八区，本地时区展示）。 */
export function formatTime(raw?: string | null): string {
  if (!raw) return '—'
  const d = new Date(raw)
  if (isNaN(d.getTime())) return raw
  return d.toLocaleString('zh-CN', { hour12: false })
}

/** 秒数转中文时长 */
export function durationText(sec?: number | null): string {
  if (!sec) return '不轮播'
  return `${sec} 秒`
}
