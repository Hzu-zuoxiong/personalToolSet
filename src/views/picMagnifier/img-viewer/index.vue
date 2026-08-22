<template>
  <div class="img-viewer">
    <el-tooltip
      effect="dark"
      :content="tooltip"
      placement="top"
    >
      <img
        class="img"
        :src="picDTOs[0].picUrl"
        :style="viewerStyle"
        @click="toggleShowViewer()"
      >
    </el-tooltip>
    <viewer
      v-if="showViewer"
      v-model:visible="showViewer"
      :images="picDTOs"
      v-bind="$props"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import viewer from './viewer.vue'

interface PicDTO {
  bottomRightX?: number
  bottomRightY?: number
  picPosition?: string
  picUrl: string
  topLeftX?: number
  topLeftY?: number
}

interface Props {
  viewerStyle?: { width: string; height: string }
  tooltip?: string
  originalRadius?: number
  scale?: number
  isShowMagnifier?: boolean
  picDTOs: PicDTO[]
}

withDefaults(defineProps<Props>(), {
  viewerStyle: () => ({ width: '50px', height: '50px' }),
  tooltip: '',
  originalRadius: 100,
  scale: 2,
  isShowMagnifier: false
})

const showViewer = ref(false)

function toggleShowViewer() {
  showViewer.value = !showViewer.value
}
</script>

<style lang="scss" scoped>
.img-viewer {
  display: inline-block;
  cursor: pointer;
  .img {
    margin-left: 10px;
  }
  img {
    background: #FFFFFF;
  }
}
</style>
