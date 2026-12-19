// 与 OpenAPI 契约对齐的共享类型

export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface EmployeeBrief {
  employeeId: number
  empNo: string
  name: string
  deptName?: string
  isGuest?: boolean
  avatarUrl?: string | null
  avatarStatus?: 'none' | 'pending' | 'approved' | 'rejected'
}

export interface CheckinResult {
  alreadyCheckedIn: boolean
  checkedAt: string
  verifyMethod: 'geo' | 'code' | 'manual'
  tableNo?: string | null
}

export interface LoginData {
  token: string
  employee: EmployeeBrief
}

export interface VerifyCodeData {
  qrContent: string
  expireAt: string
}

export interface Wish {
  content: string
  status: 'pending' | 'approved' | 'rejected'
  rejectReason: string | null
  createdAt: string
}

/** 前端定位结果 */
export interface GeoPosition {
  lat: number
  lng: number
  accuracy: number
}

// ---------- 工作人员端 ----------

/** 管理员 / 工作人员登录响应 */
export interface AdminLoginData {
  token: string
  role: 'admin' | 'staff'
  displayName?: string
}

/** 核验码校验 / 员工搜索的单条结果 */
export interface StaffVerifyVO {
  employeeId: number
  empNo: string
  name: string
  deptName?: string | null
  checkedIn: boolean
  checkedAt?: string | null
  verifyMethod?: 'geo' | 'code' | 'manual' | null
}

// ---------- 管理后台 ----------

/** 统一分页响应（对应后端 PageVO / 契约 PageResult） */
export interface PageResult<T> {
  total: number
  page: number
  size: number
  items: T[]
}

/** 后台员工名单条目 */
export interface AdminEmployee {
  employeeId: number
  empNo: string
  name: string
  deptName?: string | null
  phoneLast4?: string | null
  isGuest?: boolean
  avatarStatus?: string | null
  avatarUrl?: string | null
  checkedIn: boolean
  checkedAt?: string | null
}

/** 后台签到记录条目 */
export interface AdminCheckin {
  checkinId: number
  empNo: string
  name: string
  deptName?: string | null
  checkedAt: string
  source: string
  verifyMethod: string
  geoDistanceM?: number | null
  operatorName?: string | null
  remark?: string | null
  isGuest?: boolean
  phoneLast4?: string | null
}

/** 后台祝福语审核条目 */
export interface AdminWish {
  id: number
  employeeId?: number
  name: string
  deptName?: string | null
  content: string
  status: 'pending' | 'approved' | 'rejected'
  rejectReason?: string | null
  createdAt: string
  reviewedAt?: string | null
}

/** 名单导入预览结果 */
export interface ImportPreview {
  batchToken: string
  totalRows: number
  validRows: number
  duplicateEmpNos: string[]
  newDepartments: string[]
  errors: { rowNumber: number; reason: string }[]
  preview: Record<string, unknown>[]
}

/** 名单导入提交结果 */
export interface ImportCommitResult {
  inserted: number
  updated: number
  skipped: number
}

/** 总览统计 */
export interface AdminOverview {
  expected: number
  arrived: number
  guestArrived: number
  rate: number
  byVerifyMethod: { geo: number; code: number; manual: number }
  pendingAvatars: number
  pendingWishes: number
}

/** 部门统计 */
export interface DeptStat {
  deptId: number
  name: string
  expected: number
  arrived: number
  rate: number
  sortOrder: number
}

/** 入场时间点 */
export interface TimelinePoint {
  bucket: string
  count: number
}

/** 敏感词 */
export interface SensitiveWord {
  id: number
  word: string
  enabled: boolean
}

/** 抽奖奖项 */
export interface LotteryPrize {
  prizeId: number
  name: string
  level: number
  quota: number
  drawn: number
  sortOrder: number
}

/** 开奖结果 */
export interface DrawResult {
  winners: {
    employeeId: number
    name: string
    deptName?: string | null
    avatarUrl?: string | null
  }[]
  remainingQuota: number
  candidatePoolSize: number
}

/** 中奖记录 */
export interface LotteryWinner {
  id: number
  employeeId: number
  empNo: string
  name: string
  deptName?: string | null
  prizeName: string
  drawnAt: string
  status: 'confirmed' | 'void'
  avatarUrl?: string | null
}

/** 审计日志 */
export interface AuditLog {
  id: number
  adminName?: string | null
  action: string
  target?: string | null
  detail?: Record<string, unknown> | null
  ip?: string | null
  createdAt: string
}

/** 活动配置 */
export interface EventConfig {
  id: number
  name: string
  startAt: string | null
  endAt: string | null
  checkinOpenAt: string | null
  checkinCloseAt: string | null
  venueLat: number | null
  venueLng: number | null
  geoRadiusM: number
  geoAccuracyLimitM: number
  dynamicCodeEnabled: boolean
  wishAutoApprove: boolean
  guestCanLottery: boolean
}

// ---------- 大屏 ----------

export type ScreenMode = 'main' | 'wall' | 'wish' | 'lottery' | 'curve'

export interface WallSlot {
  slotIndex: number
  employeeId: number | null
  name: string | null
  deptName: string | null
  avatarUrl: string | null
  initial: string | null
  checkedAt: string | null
}

export interface ScreenState {
  eventName: string
  mode: ScreenMode
  autoRotateSec: number
  showAvatar: boolean
  serverTime: string
  dynamicCode: string | null
  dynamicCodeExpireAt: string | null
  overview: { expected: number; arrived: number; guestArrived: number; rate: number }
  departments: { deptId: number; name: string; expected: number; arrived: number; rate: number; sortOrder: number }[]
  recentCheckins: { employeeId: number; name: string; deptName: string; avatarUrl: string | null; checkedAt: string }[]
  wallSlots: WallSlot[]
  wishes: { id: number; name: string; deptName: string; content: string; createdAt: string }[]
  timeline: { bucket: string; count: number }[]
  lottery: {
    currentPrize: { prizeId: number; name: string; quota: number; drawn: number } | null
    winners: { employeeId: number; name: string; deptName: string; avatarUrl: string | null }[]
  } | null
}
