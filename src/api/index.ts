import { api } from './request'
import type { CheckinResult, EmployeeBrief, LoginData, VerifyCodeData, Wish, GeoPosition, ScreenState, AdminLoginData, StaffVerifyVO, PageResult, AdminEmployee, AdminCheckin, AdminWish, ImportPreview, ImportCommitResult, AdminOverview, DeptStat, TimelinePoint, SensitiveWord, LotteryPrize, DrawResult, LotteryWinner, AuditLog, EventConfig } from '@/types'
import http from './request'

export const authApi = {
  login: (empNo: string, name: string) =>
    api<LoginData>({ url: '/auth/login', method: 'post', data: { empNo, name } }),
  me: () =>
    api<{ employee: EmployeeBrief; checkedIn: boolean; checkedAt: string | null; hasWish: boolean; wonPrize: string | null }>({ url: '/auth/me' }),
  logout: () => api<void>({ url: '/auth/logout', method: 'post' }),
  adminLogin: (username: string, password: string) =>
    api<AdminLoginData>({ url: '/auth/admin/login', method: 'post', data: { username, password } }),
}

export const staffApi = {
  verify: (code: string) =>
    api<StaffVerifyVO>({ url: '/staff/verify', params: { code } }),
  search: (keyword: string) =>
    api<StaffVerifyVO[]>({ url: '/staff/search', params: { keyword } }),
  manualCheckin: (employeeId: number, remark: string) =>
    api<CheckinResult>({ url: '/staff/manual-checkin', method: 'post', data: { employeeId, remark } }),
}

export const checkinApi = {
  submit: (payload: Partial<GeoPosition> & { dynamicCode?: string }) =>
    api<CheckinResult>({ url: '/checkin', method: 'post', data: payload }),
  myStatus: () => api<CheckinResult>({ url: '/checkin/me' }),
  verifyCode: () => api<VerifyCodeData>({ url: '/checkin/code' }),
}

export const avatarApi = {
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api<{ avatarUrl: string; avatarStatus: string }>({
      url: '/avatar/upload', method: 'post', data: form,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  revoke: () => api<void>({ url: '/avatar', method: 'delete' }),
}

export const wishApi = {
  mine: () => api<Wish | null>({ url: '/wishes/me' }),
  submit: (content: string) =>
    api<{ status: string }>({ url: '/wishes/me', method: 'put', data: { content } }),
}

export const screenApi = {
  state: () => api<ScreenState>({ url: '/screen/state' }),
  poll: (version: number) =>
    api<{ changed: boolean; state: ScreenState | null }>({ url: '/screen/poll', params: { version } }),
}

// ---------- 管理后台 ----------
type EmpQuery = { keyword?: string; deptId?: number; checkedIn?: boolean; isGuest?: boolean; page?: number; size?: number }
type CheckinQuery = { keyword?: string; deptId?: number; verifyMethod?: string; source?: string; page?: number; size?: number }

/** 下载 xlsx：走原生 responseType=blob，绕过 api<T> 的 data 解包。 */
async function downloadXlsx(url: string, params?: Record<string, unknown>, filename = '导出.xlsx') {
  const resp = await http.get<Blob>(url, { params, responseType: 'blob' })
  const blobUrl = URL.createObjectURL(resp.data)
  const a = document.createElement('a')
  a.href = blobUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
}

export const adminApi = {
  // 活动配置
  getEvent: () => api<EventConfig>({ url: '/admin/event' }),
  updateEvent: (payload: Partial<EventConfig>) =>
    api<void>({ url: '/admin/event', method: 'put', data: payload }),

  // 名单
  employees: (q: EmpQuery) => api<PageResult<AdminEmployee>>({ url: '/admin/employees', params: q }),
  importPreview: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api<ImportPreview>({
      url: '/admin/employees/import/preview', method: 'post', data: form,
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  importCommit: (batchToken: string, duplicateStrategy: 'last_wins' | 'reject_all' = 'last_wins') =>
    api<ImportCommitResult>({
      url: '/admin/employees/import/commit', method: 'post',
      data: { batchToken, duplicateStrategy },
    }),

  // 签到记录 / 未签到
  checkins: (q: CheckinQuery) => api<PageResult<AdminCheckin>>({ url: '/admin/checkins', params: q }),
  absent: (q: { deptId?: number; page?: number; size?: number }) =>
    api<PageResult<AdminEmployee>>({ url: '/admin/checkins/absent', params: q }),
  manualCheckin: (employeeId: number, remark: string) =>
    api<CheckinResult>({ url: '/admin/checkins/manual', method: 'post', data: { employeeId, remark } }),

  // 统计
  overview: () => api<AdminOverview>({ url: '/admin/stats/overview' }),
  departments: () => api<DeptStat[]>({ url: '/admin/stats/departments' }),
  timeline: (bucketMinutes = 5) =>
    api<TimelinePoint[]>({ url: '/admin/stats/timeline', params: { bucketMinutes } }),

  // 导出
  exportCheckins: (maskPhone = true) => downloadXlsx('/admin/export/checkins', { maskPhone }, '签到明细.xlsx'),
  exportAbsent: (maskPhone = true) => downloadXlsx('/admin/export/absent', { maskPhone }, '未签到名单.xlsx'),
  exportDepartments: () => downloadXlsx('/admin/export/departments', undefined, '部门统计.xlsx'),

  // 审核
  avatars: (status: string, page = 1, size = 20) =>
    api<PageResult<AdminEmployee>>({ url: '/admin/avatars', params: { status, page, size } }),
  reviewAvatar: (employeeId: number, action: 'approve' | 'reject', reason?: string) =>
    api<void>({ url: `/admin/avatars/${employeeId}/review`, method: 'post', data: { action, reason } }),
  batchApproveAvatars: (employeeIds: number[]) =>
    api<{ approved: number }>({ url: '/admin/avatars/batch-approve', method: 'post', data: { employeeIds } }),
  wishes: (status: string, page = 1, size = 20) =>
    api<PageResult<AdminWish>>({ url: '/admin/wishes', params: { status, page, size } }),
  reviewWish: (id: number, action: 'approve' | 'reject', reason?: string) =>
    api<void>({ url: `/admin/wishes/${id}/review`, method: 'post', data: { action, reason } }),
  sensitiveWords: () => api<SensitiveWord[]>({ url: '/admin/sensitive-words' }),
  addSensitiveWord: (word: string) =>
    api<void>({ url: '/admin/sensitive-words', method: 'post', data: { word } }),
  deleteSensitiveWord: (id: number) =>
    api<void>({ url: `/admin/sensitive-words/${id}`, method: 'delete' }),

  // 抽奖
  prizes: () => api<LotteryPrize[]>({ url: '/admin/lottery/prizes' }),
  addPrize: (p: { name: string; level: number; quota: number; sortOrder?: number }) =>
    api<{ prizeId: number }>({ url: '/admin/lottery/prizes', method: 'post', data: p }),
  updatePrize: (prizeId: number, p: { name?: string; quota?: number; sortOrder?: number }) =>
    api<void>({ url: `/admin/lottery/prizes/${prizeId}`, method: 'put', data: p }),
  deletePrize: (prizeId: number) =>
    api<void>({ url: `/admin/lottery/prizes/${prizeId}`, method: 'delete' }),
  draw: (prizeId: number) =>
    api<DrawResult>({ url: '/admin/lottery/draw', method: 'post', data: { prizeId } }),
  winners: (prizeId?: number) =>
    api<LotteryWinner[]>({ url: '/admin/lottery/winners', params: prizeId ? { prizeId } : undefined }),
  voidWinner: (id: number, reason: string) =>
    api<void>({ url: `/admin/lottery/winners/${id}/void`, method: 'post', data: { reason } }),

  // 大屏控制 / 审计
  setScreenMode: (payload: { mode?: string; autoRotateSec?: number; showAvatar?: boolean }) =>
    api<void>({ url: '/admin/screen/mode', method: 'put', data: payload }),
  auditLogs: (q: { action?: string; adminId?: number; page?: number; size?: number }) =>
    api<PageResult<AuditLog>>({ url: '/admin/audit-logs', params: q }),
}
