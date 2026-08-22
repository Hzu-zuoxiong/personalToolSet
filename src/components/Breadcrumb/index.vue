<template>
  <el-breadcrumb class="app-breadcrumb" separator="/">
    <transition-group name="breadcrumb">
      <el-breadcrumb-item v-for="(item, index) in levelList" :key="item.path">
        <span v-if="item.redirect === 'noRedirect' || index === levelList.length - 1" class="no-redirect">{{ item.meta.title }}</span>
        <a v-else @click.prevent="handleLink(item)">{{ item.meta.title }}</a>
      </el-breadcrumb-item>
    </transition-group>
  </el-breadcrumb>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter, RouteLocationMatched } from 'vue-router'

const route = useRoute()
const router = useRouter()

interface BreadcrumbItem {
  path: string
  redirect?: string
  meta: { title: string }
}

const levelList = ref<BreadcrumbItem[]>([])

function getBreadcrumb() {
  // only show routes with meta.title
  let matched = route.matched.filter(item => item.meta && item.meta.title) as RouteLocationMatched[]
  const first = matched[0]

  if (!isDescription(first)) {
    matched = [{ path: '/description', meta: { title: 'Description' }} as unknown as RouteLocationMatched].concat(matched)
  }

  levelList.value = matched.filter(item => item.meta && item.meta.title && item.meta.breadcrumb !== false).map(item => ({
    path: item.path,
    redirect: item.redirect as string | undefined,
    meta: item.meta as unknown as { title: string }
  }))
}

function isDescription(route: RouteLocationMatched | undefined) {
  const name = route && route.name
  if (!name) {
    return false
  }
  return String(name).trim().toLocaleLowerCase() === 'Description'.toLocaleLowerCase()
}

function pathCompile(path: string) {
  // To solve this problem https://github.com/PanJiaChen/vue-element-admin/issues/561
  const { params } = route
  return path.replace(/:([^/]+)/g, (_, key) => String(params[key] ?? ''))
}

function handleLink(item: BreadcrumbItem) {
  const { redirect, path } = item
  if (redirect) {
    router.push(redirect)
    return
  }
  router.push(pathCompile(path))
}

getBreadcrumb()

watch(() => route.path, () => {
  getBreadcrumb()
})
</script>

<style lang="scss" scoped>
.app-breadcrumb.el-breadcrumb {
  display: inline-block;
  font-size: 14px;
  line-height: 50px;
  margin-left: 8px;

  .no-redirect {
    color: #97a8be;
    cursor: text;
  }
}
</style>
