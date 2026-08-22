<template>
  <div :class="{'has-logo': showLogo}">
    <logo v-if="showLogo" :collapse="isCollapse" />
    <el-scrollbar wrap-class="scrollbar-wrapper">
      <el-menu
        :default-active="activeMenu"
        :collapse="isCollapse"
        :background-color="variables.menuBg"
        :text-color="variables.menuText"
        :unique-opened="false"
        :active-text-color="variables.menuActiveText"
        :collapse-transition="false"
        mode="vertical"
      >
        <sidebar-item v-for="menuRoute in routes" :key="menuRoute.path" :item="menuRoute" :base-path="menuRoute.path" />
      </el-menu>
    </el-scrollbar>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter, RouteRecordRaw } from 'vue-router'
import Logo from './Logo.vue'
import SidebarItem from './SidebarItem.vue'
import variables from '@/styles/variables'
import { useAppStore } from '@/store/modules/app'
import { useUserStore } from '@/store/modules/user'
import { useSettingsStore } from '@/store/modules/settings'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const settingsStore = useSettingsStore()

const sidebar = computed(() => appStore.sidebar)
const isLoggedIn = computed(() => userStore.isLoggedIn)

const routes = computed(() => filterRoutes(router.options.routes as RouteRecordRaw[]))

const activeMenu = computed(() => {
  const { meta, path } = route
  // if set path, the sidebar will highlight the path you set
  if (meta && meta.activeMenu) {
    return meta.activeMenu as string
  }
  return path
})

const showLogo = computed(() => settingsStore.sidebarLogo)
const isCollapse = computed(() => !sidebar.value.opened)

function filterRoutes(routes: RouteRecordRaw[]) {
  const result: RouteRecordRaw[] = []
  routes.forEach(route => {
    if (route.meta && route.meta.hidden) return
    // private route requires login
    if (route.meta && route.meta.requiresAuth && !isLoggedIn.value) {
      return
    }
    // filter children recursively without mutating original route object
    const filteredRoute = { ...route }
    if (route.children && route.children.length) {
      filteredRoute.children = filterRoutes(route.children as RouteRecordRaw[])
      if (!filteredRoute.children.length && route.meta && route.meta.requiresAuth) {
        return
      }
    }
    result.push(filteredRoute)
  })
  return result
}
</script>
