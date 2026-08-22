import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getToken, setToken, removeToken } from '@/utils/auth'

// 本地固定账号，仅用于演示本地工具权限控制
const DEFAULT_USERNAME = 'admin'
const DEFAULT_PASSWORD = 'admin'

export const useUserStore = defineStore('user', () => {
  const token = ref<string | null>(getToken())
  const name = ref('')
  const avatar = ref('')
  const showLoginModal = ref(false)
  const loginRedirect = ref('')

  const isLoggedIn = computed(() => !!token.value)

  function setUserInfo(newToken: string, newName: string, newAvatar: string) {
    token.value = newToken
    name.value = newName
    avatar.value = newAvatar
    setToken(newToken)
  }

  function clearUserInfo() {
    token.value = null
    name.value = ''
    avatar.value = ''
    loginRedirect.value = ''
    removeToken()
  }

  function showLogin(redirect = '') {
    showLoginModal.value = true
    loginRedirect.value = redirect
  }

  function hideLogin() {
    showLoginModal.value = false
    loginRedirect.value = ''
  }

  async function login(userInfo: { username: string; password: string }) {
    const { username, password } = userInfo
    if (username.trim() === DEFAULT_USERNAME && password === DEFAULT_PASSWORD) {
      const newToken = `local-${Date.now()}`
      const defaultAvatar = 'https://pic--bed.oss-cn-beijing.aliyuncs.com/blogMeterialPicture/logo/logo2.jpg?x-oss-process=style/base_waterMark'
      setUserInfo(newToken, username.trim(), defaultAvatar)
      hideLogin()
      return
    }
    throw new Error('账号或密码错误')
  }

  async function getInfo() {
    if (!token.value) {
      throw new Error('未登录')
    }
    name.value = 'admin'
    avatar.value = 'https://pic--bed.oss-cn-beijing.aliyuncs.com/blogMeterialPicture/logo/logo2.jpg?x-oss-process=style/base_waterMark'
  }

  async function logout() {
    clearUserInfo()
    hideLogin()
  }

  return {
    token,
    name,
    avatar,
    showLoginModal,
    loginRedirect,
    isLoggedIn,
    login,
    getInfo,
    logout,
    showLogin,
    hideLogin
  }
})
