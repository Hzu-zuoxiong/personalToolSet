<template>
  <div
    class="viewer-wrapper"
    @click.self="closeViewer"
  >
    <div class="viewer-top">
      <span class="s-c-white">({{ imageIndex + 1 }}/{{ images.length }})&nbsp;</span>
      <span>
        &nbsp;图片仅供参考
      </span>
      <el-icon class="viewer-close" @click="closeViewer">
        <Close />
      </el-icon>
    </div>
    <picZoom
      class="pic-zoom"
      :img="images[imageIndex]"
      :is-show-magnifier="isShowMagnifier"
      :scale="scale"
      :original-radius="originalRadius"
    />
    <!-- 左右icon -->
    <div
      v-if="images.length > 1"
      class="arrow-left"
      :class="[imageIndex < 1 ? 'f-c-grey': 'f-c-white']"
      @click="preImage"
    >
      <el-icon><ArrowLeft /></el-icon>
    </div>
    <div
      v-if="images.length > 1"
      class="arrow-right"
      :class="[imageIndex < images.length - 1 ? 'f-c-white': 'f-c-grey']"
      @click="nextImage"
    >
      <el-icon><ArrowRight /></el-icon>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { Close, ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import picZoom from './picZoom.vue'

interface PicDTO {
  picUrl: string
  [key: string]: any
}

interface Props {
  visible: boolean
  images: PicDTO[]
  originalRadius?: number
  scale?: number
  isShowMagnifier?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  originalRadius: 100,
  scale: 2,
  isShowMagnifier: false
})

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
}>()

const imageIndex = ref(0)

onMounted(() => {
  document.addEventListener('keyup', closeViewerByESC)
})

onUnmounted(() => {
  document.removeEventListener('keyup', closeViewerByESC)
})

function closeViewer() {
  emit('update:visible', false)
}

function nextImage() {
  if (imageIndex.value >= props.images.length - 1) return
  imageIndex.value += 1
}

function preImage() {
  if (imageIndex.value === 0) return
  imageIndex.value -= 1
}

function closeViewerByESC(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    closeViewer()
  }
}
</script>

<style lang="scss">
.viewer-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 999999;
  background-color: rgba($color: #000000, $alpha: 0.6);
  .viewer-top {
    display: flex;
    justify-content: center;
    align-items: center;
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 48px;
    font-size: 14px;
    z-index: 999;
    color: #C0C4CC;
    background-color: rgba(0, 0, 0, 0.4);
    .viewer-close {
      display: inline-block;
      position: absolute;
      top: 20px;
      right: 40px;
      cursor: pointer;
    }
  }
  .part-desc-wrapper {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    height: 48px;
    display: flex;
    z-index: 999;
    justify-content: center;
    align-items: center;
    background: rgba(0, 0, 0, 0.4);
    color: #ffffff;
    .part-desc {
      display: flex;
      flex-direction: row;
      .part-desc-item {
        margin-right: 30px;
        font-size: 14px
      }
    }
  }
  .arrow-left {
    display: flex;
    justify-content: center;
    align-items: center;
    position: fixed;
    top: 50%;
    left: 60px;
    margin-top: -50px;
    width: 60px;
    height: 100px;
    font-size: 36px;
    text-align: center;
    cursor: pointer;
  }
  .arrow-right {
    display: flex;
    justify-content: center;
    align-items: center;
    position: fixed;
    top: 50%;
    right: 60px;
    margin-top: -50px;
    width: 60px;
    height: 100px;
    font-size: 36px;
    text-align: center;
    cursor: pointer;
  }
  .f-c-white {
    color: #ffffff;
  }
  .f-c-grey {
    color: #C0C4CC;
  }
}
</style>
