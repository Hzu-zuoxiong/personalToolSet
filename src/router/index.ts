import { createRouter, createWebHashHistory, RouteRecordRaw } from 'vue-router'

/* Layout */
import Layout from '@/layout/index.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    icon?: string
    public?: boolean
    requiresAuth?: boolean
    breadcrumb?: boolean
    activeMenu?: string
    hidden?: boolean
    alwaysShow?: boolean
  }
}

export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/404',
    component: () => import('@/views/404.vue'),
    meta: { hidden: true }
  },
  {
    path: '/',
    component: Layout,
    redirect: '/description',
    meta: { public: true },
    children: [{
      path: 'description',
      name: 'Description',
      component: () => import('@/views/description/index.vue'),
      meta: { title: 'Description', icon: 'dashboard', public: true }
    }]
  },
  {
    path: '/picMagnifier',
    component: Layout,
    meta: { public: true },
    children: [
      {
        path: 'index',
        name: 'picMagnifier',
        component: () => import('@/views/picMagnifier/index.vue'),
        meta: { title: 'picMagnifier', icon: 'eye-open', public: true }
      }
    ]
  }
]

export const privateRoutes: RouteRecordRaw[] = [
  {
    path: '/tools',
    component: Layout,
    redirect: '/tools/file-rename',
    meta: { title: '工具箱', icon: 'file-rename', requiresAuth: true },
    children: [
      {
        path: 'file-rename',
        name: 'FileRename',
        component: () => import('@/views/tools/fileRename/index.vue'),
        meta: { title: '文件智能命名', requiresAuth: true }
      }
    ]
  }
]

const fallbackRoute: RouteRecordRaw = { path: '/:pathMatch(.*)*', redirect: '/404', meta: { hidden: true }}

const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [...constantRoutes, ...privateRoutes, fallbackRoute]
})

export function resetRouter() {
  const newRouter = createRouter({
    history: createWebHashHistory(),
    routes: [...constantRoutes, ...privateRoutes, fallbackRoute]
  })
  // Vue Router 4 no longer exposes router.matcher publicly.
  ;(router as any).matcher = (newRouter as any).matcher
}

export default router
