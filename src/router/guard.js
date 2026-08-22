import { getToken } from '@/utils/auth'

export function createRouterGuard(router, store) {
  router.beforeEach(async(to, from, next) => {
    const hasToken = getToken()

    if (hasToken) {
      // if logged in, hide login modal
      store.commit('user/HIDE_LOGIN_MODAL')

      // determine whether the user has obtained his permission info
      const hasName = store.getters.name
      if (hasName) {
        next()
      } else {
        try {
          await store.dispatch('user/getInfo')
          next({ ...to, replace: true })
        } catch (error) {
          await store.dispatch('user/logout')
          next('/description')
        }
      }
    } else {
      // has no token
      if (to.meta && to.meta.requiresAuth) {
        // remember redirect target and show login modal
        store.commit('user/SHOW_LOGIN_MODAL', to.fullPath)
        next('/description')
      } else {
        next()
      }
    }
  })
}
