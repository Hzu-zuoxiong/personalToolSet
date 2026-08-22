<template>
  <svg-icon v-if="icon && !isElementIcon" :icon-class="icon" />
  <i v-if="icon && isElementIcon" :class="[icon, 'sub-el-icon']" />
  <span v-if="title">{{ title }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface MenuItemProps {
  icon?: string
  title?: string
}

const props = defineProps<MenuItemProps>()

const isElementIcon = computed(() => !!props.icon && props.icon.includes('el-icon'))
</script>

<style scoped>
.sub-el-icon {
  color: currentColor;
  width: 1em;
  height: 1em;
}
</style>
