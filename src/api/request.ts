import axios, { type InternalAxiosRequestConfig, type AxiosResponse } from 'axios'
import type { ApiResponse } from '@/types'

export const TOKEN_KEY = 'annual_checkin_token'

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  withCredentials: true, // httpOnly Cookie 也带上，双通道兼容
})

http.interceptors.request.use((cfg: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) cfg.headers.set('Authorization', token)
  return cfg
})

/** 业务错误码（与本项目的 Result / ErrorCode 对齐）*/
export const CODE = {
  OK: 0,
  UNAUTHORIZED: 40101,
  FORBIDDEN: 40301,
  RATE_LIMIT: 42901,
  NEED_DYNAMIC_CODE: 40012,
  BAD_DYNAMIC_CODE: 40013,
  SENSITIVE_CONTENT: 40029,
} as const

export class ApiError extends Error {
  constructor(public code: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

http.interceptors.response.use(
  (resp: AxiosResponse<ApiResponse<unknown>>) => {
    const body = resp.data
    // 兜底：部分响应可能直接是数据（如静态资源），无 code 字段
    if (body == null || typeof body.code !== 'number') return resp
    if (body.code === CODE.OK) return resp
    if (body.code === CODE.UNAUTHORIZED) {
      localStorage.removeItem(TOKEN_KEY)
    }
    throw new ApiError(body.code, body.message || '请求失败')
  },
  (err) => {
    const status = err?.response?.status
    if (status === 401) localStorage.removeItem(TOKEN_KEY)
    const msg = err?.response?.data?.message || err?.message || '网络异常，请稍后再试'
    throw new ApiError(status ?? -1, msg)
  },
)

/** 解包 data，调用方只关心业务数据 */
export async function api<T>(config: Parameters<typeof http.request>[0]): Promise<T> {
  const resp = await http.request<ApiResponse<T>>(config)
  return resp.data.data
}

export default http
