<template>
  <div v-if="!item.meta || !item.meta.hidden">
    <template v-if="isOnlyOneChild && (!onlyOneChild.children || onlyOneChild.meta?.noShowingChildren) && !item.meta?.alwaysShow">
      <app-link v-if="onlyOneChild.meta" :to="resolvePath(onlyOneChild.path)">
        <el-menu-item :index="resolvePath(onlyOneChild.path)" :class="{'submenu-title-noDropdown': !isNest}">
          <menu-item :icon="(onlyOneChild.meta.icon || (item.meta && item.meta.icon)) as string" :title="onlyOneChild.meta.title" />
        </el-menu-item>
      </app-link>
    </template>

    <el-sub-menu v-else :index="resolvePath(item.path)" popper-class="sidebar-popper">
      <template #title>
        <menu-item v-if="item.meta" :icon="item.meta.icon as string" :title="item.meta.title" />
      </template>
      <sidebar-item
        v-for="child in item.children"
        :key="child.path"
        :is-nest="true"
        :item="child"
        :base-path="resolvePath(child.path)"
        class="nest-menu"
      />
    </el-sub-menu>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import path from 'path-browserify'
import { isExternal } from '@/utils/validate'
import MenuItem from './Item.vue'
import AppLink from './Link.vue'
import type { RouteRecordRaw, RouteMeta } from 'vue-router'

interface SidebarItemProps {
  item: RouteRecordRaw
  isNest?: boolean
  basePath?: string
}

const props = withDefaults(defineProps<SidebarItemProps>(), {
  isNest: false,
  basePath: ''
})

type OnlyOneChild = RouteRecordRaw & {
  meta?: RouteMeta & { noShowingChildren?: boolean }
}

// 过滤出需要显示的子路由（不修改状态，仅做计算）
const showingChildren = computed(() => {
  const children = props.item.children || []
  return children.filter(child => !(child.meta && child.meta.hidden))
})

// 当只有一个可显示子路由（或没有）时，要展示的单一节点
const onlyOneChild = computed<OnlyOneChild | null>(() => {
  if (showingChildren.value.length === 1) {
    return showingChildren.value[0] as unknown as OnlyOneChild
  }
  if (showingChildren.value.length === 0) {
    return { ...props.item, path: '', meta: { ...props.item.meta, noShowingChildren: true }} as unknown as OnlyOneChild
  }
  return null
})

// 是否满足"只展示一个子节点"的条件
const isOnlyOneChild = computed(() => showingChildren.value.length <= 1)

function resolvePath(routePath: string) {
  if (isExternal(routePath)) {
    return routePath
  }
  if (isExternal(props.basePath)) {
    return props.basePath
  }
  return path.resolve(props.basePath, routePath)
}
</script>
