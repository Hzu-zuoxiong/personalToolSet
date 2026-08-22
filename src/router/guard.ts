import { Router } from 'vue-router'
import { getToken } from '@/utils/auth'
import { useUserStore } from '@/store/modules/user'

export function createRouterGuard(router: Router) {
  router.beforeEach(async(to, from, next) => {
    const hasToken = getToken()
    const userStore = useUserStore()

    if (hasToken) {
      userStore.hideLogin()
      next()
    } else {
      // has no token
      if (to.meta && to.meta.requiresAuth) {
        // remember redirect target and show login modal
        userStore.showLogin(to.fullPath)
        next('/description')
      } else {
        next()
      }
    }
  })
}
