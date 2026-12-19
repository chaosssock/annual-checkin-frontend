import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { TOKEN_KEY } from '@/api/request'
import { authApi } from '@/api'
import type { AdminLoginData } from '@/types'

const ROLE_KEY = 'annual_checkin_admin_role'
const NAME_KEY = 'annual_checkin_admin_name'

/** 工作人员 / 管理员登录态（与员工端共用 token 存储，role 独立持久化）。 */
export const useStaffStore = defineStore('staff', () => {
  const token = ref<string>(localStorage.getItem(TOKEN_KEY) || '')
  const role = ref<'admin' | 'staff' | ''>((localStorage.getItem(ROLE_KEY) as 'admin' | 'staff' | '') || '')
  const displayName = ref<string>(localStorage.getItem(NAME_KEY) || '')

  const isLogin = computed(() => !!token.value && (role.value === 'admin' || role.value === 'staff'))
  const isAdmin = computed(() => role.value === 'admin')

  function persist(data: AdminLoginData) {
    token.value = data.token
    role.value = data.role
    displayName.value = data.displayName || (data.role === 'admin' ? '管理员' : '现场工作人员')
    localStorage.setItem(TOKEN_KEY, data.token)
    localStorage.setItem(ROLE_KEY, data.role)
    localStorage.setItem(NAME_KEY, displayName.value)
  }

  async function login(username: string, password: string) {
    const data = await authApi.adminLogin(username, password)
    persist(data)
    return data
  }

  async function logout() {
    try { await authApi.logout() } catch { /* 以本地状态为准 */ }
    token.value = ''
    role.value = ''
    displayName.value = ''
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(ROLE_KEY)
    localStorage.removeItem(NAME_KEY)
  }

  return { token, role, displayName, isLogin, isAdmin, login, logout }
})
