<template>
  <div :class="{'has-logo':showLogo}">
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
        <sidebar-item v-for="route in routes" :key="route.path" :item="route" :base-path="route.path" />
      </el-menu>
    </el-scrollbar>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import Logo from './Logo'
import SidebarItem from './SidebarItem'
import variables from '@/styles/variables.scss'

export default {
  components: { SidebarItem, Logo },
  computed: {
    ...mapGetters([
      'sidebar',
      'token'
    ]),
    routes() {
      return this.filterRoutes(this.$router.options.routes)
    },
    activeMenu() {
      const route = this.$route
      const { meta, path } = route
      // if set path, the sidebar will highlight the path you set
      if (meta.activeMenu) {
        return meta.activeMenu
      }
      return path
    },
    showLogo() {
      return this.$store.state.settings.sidebarLogo
    },
    variables() {
      return variables
    },
    isCollapse() {
      return !this.sidebar.opened
    }
  },
  methods: {
    filterRoutes(routes) {
      const isLoggedIn = !!this.token
      const result = []
      routes.forEach(route => {
        if (route.hidden) return
        // private route requires login
        if (route.meta && route.meta.requiresAuth && !isLoggedIn) {
          return
        }
        // filter children recursively without mutating original route object
        const filteredRoute = { ...route }
        if (route.children && route.children.length) {
          filteredRoute.children = this.filterRoutes(route.children)
          if (!filteredRoute.children.length && route.meta && route.meta.requiresAuth) {
            return
          }
        }
        result.push(filteredRoute)
      })
      return result
    }
  }
}
</script>
