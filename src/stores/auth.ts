import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { TOKEN_KEY } from '@/api/request'
import { authApi } from '@/api'
import type { EmployeeBrief } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(TOKEN_KEY) || '')
  const employee = ref<EmployeeBrief | null>(null)
  const checkedIn = ref(false)

  const isLogin = computed(() => !!token.value)

  function setToken(t: string) {
    token.value = t
    if (t) localStorage.setItem(TOKEN_KEY, t)
    else localStorage.removeItem(TOKEN_KEY)
  }

  async function login(empNo: string, name: string) {
    const data = await authApi.login(empNo, name)
    setToken(data.token)
    employee.value = data.employee
    return data
  }

  async function fetchMe() {
    const data = await authApi.me()
    employee.value = data.employee
    checkedIn.value = data.checkedIn
    return data
  }

  async function logout() {
    try { await authApi.logout() } catch { /* 退出以本地状态为准 */ }
    setToken('')
    employee.value = null
    checkedIn.value = false
  }

  return { token, employee, checkedIn, isLogin, setToken, login, fetchMe, logout }
})
