<template>
  <div class="magnifier-box">
    <div
      ref="previewPhoto"
      @mousewheel="mousewheel"
    >
      <canvas
        ref="canvas"
        class="canvas"
        @mousemove="mousemove"
        @mousedown="mousedown"
      />
      <img
        v-show="false"
        ref="imgRef"
        :src="img.picUrl"
        @load="drawBackGround"
      >
    </div>
    <div
      v-show="isShowToast"
      class="toast"
    >{{ zoom }}%</div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

interface PicDTO {
  picUrl: string
  picPosition?: string
  topLeftX?: number
  topLeftY?: number
  bottomRightX?: number
  bottomRightY?: number
}

interface Props {
  img: PicDTO
  originalRadius?: number
  scale?: number
  isShowMagnifier?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  originalRadius: 100,
  scale: 2,
  isShowMagnifier: false
})

const previewPhoto = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const imgRef = ref<HTMLImageElement>()

const zoom = ref(100)
const isShowToast = ref(false)

let isDraging = false
let centerPoint = { x: 500, y: 300 }
let originalRectangle = { x: 0, y: 0, width: 0, height: 0 }
let context: CanvasRenderingContext2D | null = null
const E_SIZER = {
  distX: 0,
  distY: 0,
  clientX: 0,
  clientY: 0,
  targetX: 0,
  targetY: 0
}

onMounted(() => {
  isDraging = false
  centerPoint = { x: 500, y: 300 }
  originalRectangle = { x: 0, y: 0, width: 0, height: 0 }
  if (canvas.value) {
    context = canvas.value.getContext('2d')
  }
  document.addEventListener('mouseup', mouseup)
})

onUnmounted(() => {
  document.removeEventListener('mouseup', mouseup)
})

function drawBackGround() {
  if (!canvas.value || !imgRef.value || !context) return
  // 纵向长图
  if (imgRef.value.naturalHeight >= imgRef.value.naturalWidth) {
    // 最大高度 850，宽度等比例缩放
    if (imgRef.value.naturalHeight > 850) {
      canvas.value.height = 850
      canvas.value.width = canvas.value.height * (imgRef.value.naturalWidth / imgRef.value.naturalHeight)
    } else {
      canvas.value.height = imgRef.value.naturalHeight
      canvas.value.width = imgRef.value.naturalWidth
    }
  // 横向长图
  } else if (imgRef.value.naturalWidth > imgRef.value.naturalHeight) {
    // 最大宽度 1200， 高度等比例缩放
    if (imgRef.value.naturalWidth > 1200) {
      canvas.value.width = 1200
      canvas.value.height = canvas.value.width / (imgRef.value.naturalWidth / imgRef.value.naturalHeight)
    } else {
      canvas.value.height = imgRef.value.naturalHeight
      canvas.value.width = imgRef.value.naturalWidth
    }
  }
  context.clearRect(0, 0, canvas.value.width, canvas.value.height)
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, canvas.value.width, canvas.value.height)
  context.drawImage(imgRef.value, 0, 0, canvas.value.width, canvas.value.height)
  drawEPCPoint()
}

function drawEPCPoint() {
  if (!props.img.picPosition) return
  if (!canvas.value || !imgRef.value || !context) return
  // 图片横向缩放
  const widthScale = canvas.value.width / imgRef.value.naturalWidth
  // 图片纵向缩放
  const heightScale = canvas.value.height / imgRef.value.naturalHeight
  const {
    topLeftX, topLeftY, bottomRightX, bottomRightY
  } = props.img
  if (topLeftX == null || topLeftY == null || bottomRightX == null || bottomRightY == null) return
  // 打点标记的左上角、宽高值
  const realTopLeftX = widthScale * topLeftX
  const realTopLeftY = heightScale * topLeftY
  const pointWidth = (bottomRightX - topLeftX) * widthScale
  const pointHeight = (bottomRightY - topLeftY) * heightScale

  context.fillStyle = 'rgba(0, 255, 255, 0.4)'
  context.fillRect(realTopLeftX, realTopLeftY, pointWidth, pointHeight)
}

function calOriginalRectangle(point: { x: number; y: number }) {
  Object.assign(originalRectangle, {
    x: point.x - props.originalRadius,
    y: point.y - props.originalRadius,
    width: props.originalRadius * 2,
    height: props.originalRadius * 2
  })
}

function drawMagnifyingGlass() {
  if (!canvas.value || !context) return
  const { originalRadius } = props
  const scale = props.scale
  // 放大后的区域
  const scaleGlassRectangle = {
    x: centerPoint.x - originalRadius * scale,
    y: centerPoint.y - originalRadius * scale,
    width: originalRectangle.width * scale,
    height: originalRectangle.height * scale
  }
  context.save()
  context.beginPath()
  context.arc(centerPoint.x, centerPoint.y, originalRadius, 0, Math.PI * 2, false)
  context.clip()
  context.drawImage(canvas.value,
    originalRectangle.x, originalRectangle.y,
    originalRectangle.width, originalRectangle.height,
    scaleGlassRectangle.x, scaleGlassRectangle.y,
    scaleGlassRectangle.width, scaleGlassRectangle.height)
  context.restore()
  context.beginPath()
  // 绘制渐变色镜子框
  const gradient = context.createRadialGradient(
    centerPoint.x, centerPoint.y, originalRadius - 5,
    centerPoint.x, centerPoint.y, originalRadius
  )
  gradient.addColorStop(0, 'rgba(0,0,0,0.2)')
  gradient.addColorStop(0.80, 'silver')
  gradient.addColorStop(0.90, 'silver')
  gradient.addColorStop(1.0, 'rgba(150,150,150,0.9)')
  context.strokeStyle = gradient
  context.lineWidth = 5
  context.arc(centerPoint.x, centerPoint.y, originalRadius, 0, Math.PI * 2, false)
  context.stroke()
}

function mousemove(e: MouseEvent) {
  if (!canvas.value) return
  if (isDraging) {
    e.preventDefault()
    transformCanvas(e)
  } else if (props.isShowMagnifier) {
    centerPoint = windowToCanvas(e.clientX / (zoom.value / 100), e.clientY / (zoom.value / 100))
    drawBackGround()
    calOriginalRectangle(centerPoint)
    drawMagnifyingGlass()
  }
}

function windowToCanvas(x: number, y: number) {
  if (!canvas.value) return { x: 0, y: 0 }
  const bbox = canvas.value.getBoundingClientRect()
  return { x: x - bbox.left, y: y - bbox.top }
}

function transformCanvas(e: MouseEvent) {
  if (!canvas.value) return
  const moveX = e.clientX - E_SIZER.distX
  const moveY = e.clientY - E_SIZER.distY
  canvas.value.style.transform = `translate3d(${moveX}px, ${moveY}px, 1px)`
}

function mousewheel(e: WheelEvent) {
  e.preventDefault()
  if (!previewPhoto.value) return
  zoom.value = parseInt(previewPhoto.value.style.zoom, 10) || 100
  // wheelDelta的值为正（120.240...）则是鼠标向上；为负（-120，-240）则是向下。
  // 现代浏览器 wheelDelta 可能已废弃，使用 deltaY 兼容
  const delta = e.deltaY < 0 ? 120 : -120
  zoom.value += delta / 12
  if (zoom.value > 10) {
    previewPhoto.value.style.zoom = `${zoom.value}%`
    showToast()
    drawBackGround()
  }
  return false
}

function mousedown(e: MouseEvent) {
  e.preventDefault()
  if (!canvas.value) return
  // 解析matrix的正则
  const matrix3dReg1 = /^matrix3d\((?:[-\d.]+,\s*){12}([-\d.]+),\s*([-\d.]+)(?:,\s*[-\d.]+){2}\)/
  const matrixReg = /^matrix\((?:[-\d.]+,\s*){4}([-\d.]+),\s*([-\d.]+)\)$/
  // 获取解析后的transform样式属性值
  const matrix3dSourceValue = getStyle(
    e.target as Element,
    'transform'
  )
  const matrix3dArrValue = matrix3dSourceValue.match(matrix3dReg1) || matrix3dSourceValue.match(matrixReg)

  // 记录鼠标点击时的坐标
  E_SIZER.clientX = e.clientX
  E_SIZER.clientY = e.clientY
  // 记录matrix解析后的translateX & translateY的值
  E_SIZER.targetX = matrix3dArrValue ? parseFloat(matrix3dArrValue[1]) : 0
  E_SIZER.targetY = matrix3dArrValue ? parseFloat(matrix3dArrValue[2]) : 0

  // 计算坐标边界距离
  E_SIZER.distX = E_SIZER.clientX - E_SIZER.targetX
  E_SIZER.distY = E_SIZER.clientY - E_SIZER.targetY

  isDraging = true
}

function getStyle(el: Element, attr: keyof CSSStyleDeclaration) {
  if ((typeof window.getComputedStyle) !== 'undefined') {
    return window.getComputedStyle(el, null)[attr] as string || ''
  }
  return ''
}

function mouseup(e: MouseEvent) {
  e.preventDefault()
  isDraging = false
}

let toastTimer: ReturnType<typeof setTimeout> | null = null
function showToast() {
  isShowToast.value = true
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    isShowToast.value = false
  }, 1000)
}
</script>

<style lang="scss" scoped>
.magnifier-box{
  position: relative;
  .canvas {
    transform: translate3d(0, 0, 1px);
    will-change: transform;
    cursor: pointer;
  }
  .toast {
    position: absolute;
    top: 50%;
    left: 50%;
    height: 20px;
    line-height: 20px;
    padding-left: 5px;
    padding-right: 5px;
    border-radius: 10px;
    color: #ffffff;
    background: rgba($color: #000000, $alpha: 0.5);
  }
}
</style>
