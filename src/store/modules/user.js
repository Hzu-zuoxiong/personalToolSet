import { getToken, setToken, removeToken } from '@/utils/auth'

const state = {
  token: getToken(),
  name: '',
  avatar: '',
  showLoginModal: false,
  loginRedirect: ''
}

const mutations = {
  SET_TOKEN: (state, token) => {
    state.token = token
  },
  SET_NAME: (state, name) => {
    state.name = name
  },
  SET_AVATAR: (state, avatar) => {
    state.avatar = avatar
  },
  SHOW_LOGIN_MODAL: (state, redirect = '') => {
    state.showLoginModal = true
    state.loginRedirect = redirect
  },
  HIDE_LOGIN_MODAL: (state) => {
    state.showLoginModal = false
    state.loginRedirect = ''
  }
}

// 本地固定账号，仅用于演示本地工具权限控制
const DEFAULT_USERNAME = 'admin'
const DEFAULT_PASSWORD = 'admin'

const actions = {
  // user login
  login({ commit }, userInfo) {
    const { username, password } = userInfo
    return new Promise((resolve, reject) => {
      if (username.trim() === DEFAULT_USERNAME && password === DEFAULT_PASSWORD) {
        const token = `local-${Date.now()}`
        commit('SET_TOKEN', token)
        setToken(token)
        commit('SET_NAME', username.trim())
        commit('SET_AVATAR', 'https://pic--bed.oss-cn-beijing.aliyuncs.com/blogMeterialPicture/logo/logo2.jpg?x-oss-process=style/base_waterMark')
        commit('HIDE_LOGIN_MODAL')
        resolve()
      } else {
        reject(new Error('账号或密码错误'))
      }
    })
  },

  // get user info
  getInfo({ commit, state }) {
    return new Promise((resolve, reject) => {
      if (!state.token) {
        reject(new Error('未登录'))
        return
      }
      commit('SET_NAME', 'admin')
      commit('SET_AVATAR', 'https://pic--bed.oss-cn-beijing.aliyuncs.com/blogMeterialPicture/logo/logo2.jpg?x-oss-process=style/base_waterMark')
      resolve({
        name: 'admin',
        avatar: 'https://pic--bed.oss-cn-beijing.aliyuncs.com/blogMeterialPicture/logo/logo2.jpg?x-oss-process=style/base_waterMark'
      })
    })
  },

  // user logout
  logout({ commit, state }) {
    return new Promise((resolve) => {
      commit('SET_TOKEN', '')
      commit('SET_NAME', '')
      commit('SET_AVATAR', '')
      commit('HIDE_LOGIN_MODAL')
      removeToken()
      resolve()
    })
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}
