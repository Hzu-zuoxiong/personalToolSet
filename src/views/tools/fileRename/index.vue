<template>
  <div class="fileRename-container">
    <h1 class="fileRename-text fg-text-title">医疗文件智能命名</h1>
    <div class="fileRename-desc fg-text-primary">
      上传病历、发票、出院证明等医疗文件，由 Kimi 大模型识别内容并生成规范文件名。所有文件内容均通过你的 API Key 直接请求 Kimi 服务，不经过本站后端。
    </div>

    <el-card class="setting-card mar-t-20" shadow="never">
      <template #header>
        <div class="card-header">
          <span>API 设置</span>
          <el-button link @click="showSettings = !showSettings">
            {{ showSettings ? '收起' : '展开' }}
            <el-icon>
              <ArrowUp v-if="showSettings" />
              <ArrowDown v-else />
            </el-icon>
          </el-button>
        </div>
      </template>
      <el-form
        v-show="showSettings"
        ref="settingsForm"
        :model="settings"
        label-position="top"
        size="small"
      >
        <el-form-item label="API Key" prop="apiKey" required>
          <el-input
            v-model="settings.apiKey"
            placeholder="请填写你的 Kimi / Moonshot API Key"
            show-password
            clearable
          />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="Base URL">
              <el-input v-model="settings.baseUrl" placeholder="例：https://api.moonshot.cn/v1 或本地代理 /kimi-api" clearable />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="模型">
              <el-input v-model="settings.model" placeholder="kimi-k2-turbo-preview" clearable />
            </el-form-item>
          </el-col>
        </el-row>
        <div class="form-actions">
          <el-button type="primary" size="small" @click="saveSettings">保存设置</el-button>
          <el-button size="small" @click="resetSettings">恢复默认</el-button>
        </div>
        <div class="quick-select mar-t-10">
          <span class="quick-select-label">快速切换：</span>
          <el-button size="small" @click="applyBaseUrl('/kimi-api')">Kimi Code 本地代理</el-button>
          <el-button size="small" @click="applyBaseUrl('https://api.kimi.com/coding/v1')">Kimi Code 直连</el-button>
          <el-button size="small" @click="applyBaseUrl('/moonshot-api')">Moonshot 本地代理</el-button>
          <el-button size="small" @click="applyBaseUrl('https://api.moonshot.cn/v1')">Moonshot 直连</el-button>
        </div>
        <el-alert
          class="mar-t-10"
          :closable="false"
          show-icon
          :type="isKimiCode ? 'info' : 'success'"
          :title="isKimiCode ? '当前为 Kimi Code 端点（图片/ PDF 渲染模式）' : '当前为 Moonshot 端点（文件提取模式）'"
        >
          <div v-if="isKimiCode">
            图片会转成 base64 直接发给 /v1/chat/completions；PDF 会先在浏览器内逐页渲染成图片，再把所有页一起发给模型。<br>
            如果在浏览器里遇到 CORS 报错，可把 Base URL 改成 <strong>/kimi-api</strong>（已配置 dev-server 代理）。
          </div>
          <div v-else>
            该端点支持 PDF / 图片。上传后会先调用 /v1/files 提取内容，再请求 /v1/chat/completions 命名。<br>
            如果浏览器 CORS 报错，可把 Base URL 改成 <strong>/moonshot-api</strong>（已配置 dev-server 代理）。
          </div>
        </el-alert>
      </el-form>
    </el-card>

    <el-alert
      class="mar-t-20"
      title="隐私提示"
      type="warning"
      :closable="false"
      show-icon
    >
      API Key 仅保存在浏览器 localStorage；医疗文件内容会发送到 Kimi / Moonshot 服务器进行处理，请确保不上传他人敏感资料。
    </el-alert>

    <el-card class="mar-t-20 upload-card" shadow="never">
      <el-upload
        drag
        action="#"
        :auto-upload="false"
        :show-file-list="false"
        :accept="acceptTypes"
        multiple
        :on-change="handleFileChange"
      >
        <el-icon :size="40"><Upload /></el-icon>
        <div class="el-upload__text">
          将文件拖到此处，或 <em>点击上传</em>
        </div>
        <template #tip>
          <div class="el-upload__tip">{{ uploadTip }}</div>
        </template>
      </el-upload>

      <div class="batch-actions mar-t-20">
        <el-button
          type="primary"
          :disabled="!canProcess"
          @click="processAll"
        >
          <el-icon><MagicStick /></el-icon> 开始识别
        </el-button>
        <el-button :disabled="!hasResult" @click="copyAllNames">
          <el-icon><DocumentCopy /></el-icon> 复制全部建议名
        </el-button>
        <el-button :disabled="!hasResult" @click="downloadAll">
          <el-icon><Download /></el-icon> 全部下载
        </el-button>
        <el-button :disabled="!tasks.length" @click="clearTasks">
          <el-icon><Delete /></el-icon> 清空列表
        </el-button>
      </div>
    </el-card>

    <el-card v-show="tasks.length" class="mar-t-20 result-card" shadow="never">
      <template #header>
        <div>识别结果</div>
      </template>
      <el-table :data="tasks" border stripe>
        <el-table-column type="index" label="序号" width="50" align="center" />
        <el-table-column label="原文件名" prop="name" min-width="160" show-overflow-tooltip />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="识别摘要" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.summary">{{ row.summary }}</span>
            <span v-else-if="row.error" class="error-text">{{ row.error }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="建议文件名" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.suggestedName" class="suggested-name">{{ row.suggestedName }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'success'"
              link
              size="small"
              @click="viewContent(row)"
            >内容</el-button>
            <el-button
              v-if="row.status === 'success'"
              link
              size="small"
              @click="copyName(row.suggestedName)"
            >复制</el-button>
            <el-button
              v-if="row.status === 'success'"
              link
              size="small"
              @click="downloadFile(row)"
            >下载</el-button>
            <el-button
              v-if="row.status === 'error'"
              link
              size="small"
              @click="retryTask(row)"
            >重试</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      v-model="contentDialogVisible"
      title="识别内容"
      width="70%"
    >
      <div v-if="currentTask">
        <p><strong>原文件：</strong>{{ currentTask.name }}</p>
        <p><strong>建议名：</strong>{{ currentTask.suggestedName }}</p>
        <el-divider />
        <pre class="content-pre">{{ currentTask.content || '（无识别内容）' }}</pre>
        <template v-if="currentTask.images && currentTask.images.length">
          <el-divider content-position="left">PDF 渲染图（用于排查模型是否能看到这些字段）</el-divider>
          <div class="debug-images">
            <div
              v-for="(img, idx) in currentTask.images"
              :key="idx"
              class="debug-image-item"
            >
              <p class="debug-image-title">第 {{ idx + 1 }} 页</p>
              <img :src="img" alt="PDF 渲染图">
            </div>
          </div>
        </template>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Upload,
  MagicStick,
  DocumentCopy,
  Download,
  Delete,
  ArrowUp,
  ArrowDown
} from '@element-plus/icons-vue'
import type { UploadFile } from 'element-plus'
import {
  loadSettings,
  saveSettings as persistSettings,
  recognizeFile,
  type RenameSettings
} from '@/utils/fileRename'

const DEFAULT_SETTINGS: RenameSettings = {
  baseUrl: 'https://api.moonshot.cn/v1',
  apiKey: '',
  model: 'kimi-k2-turbo-preview'
}

interface Task {
  id: string
  name: string
  size: number
  ext: string
  raw: File
  status: string
  summary: string
  content: string
  suggestedName: string
  error: string
  images?: string[]
}

const showSettings = ref(true)
const settings = reactive<RenameSettings>({ ...DEFAULT_SETTINGS })
const tasks = ref<Task[]>([])
const processing = ref(false)
const contentDialogVisible = ref(false)
const currentTask = ref<Task | null>(null)

const CONCURRENCY = 3

const canProcess = computed(() => settings.apiKey && !processing.value && tasks.value.length > 0)
const hasResult = computed(() => tasks.value.some(item => item.status === 'success'))
const isKimiCode = computed(() => /kimi(-api|\.com\/coding)/i.test(settings.baseUrl || ''))
const acceptTypes = computed(() => '.pdf,.png,.jpg,.jpeg')
const uploadTip = computed(() => {
  return isKimiCode.value
    ? 'Kimi Code 端点会把 PDF 在浏览器内逐页渲染成图片，再发给模型识别'
    : '支持 pdf / png / jpg / jpeg，可一次选择多个文件'
})

onMounted(() => {
  const saved = loadSettings()
  Object.assign(settings, DEFAULT_SETTINGS, saved)
  if (settings.apiKey) {
    showSettings.value = false
  }
})

function saveSettings() {
  if (!settings.apiKey) {
    ElMessage.warning('请先填写 API Key')
    return
  }
  persistSettings({ ...settings })
  ElMessage.success('设置已保存')
  showSettings.value = false
}

function resetSettings() {
  Object.assign(settings, DEFAULT_SETTINGS)
  persistSettings({ ...settings })
  ElMessage.info('已恢复默认设置')
}

function applyBaseUrl(url: string) {
  settings.baseUrl = url
  ElMessage.success(`已切换 Base URL 为：${url}`)
}

function handleFileChange(file: UploadFile) {
  const raw = file.raw
  if (!raw) return
  const ext = getExt(raw.name)
  const exists = tasks.value.some(
    item => item.name === raw.name && item.size === raw.size
  )
  if (exists) {
    ElMessage.warning(`${raw.name} 已在列表中`)
    return
  }
  tasks.value.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    name: raw.name,
    size: raw.size,
    ext,
    raw,
    status: 'pending',
    summary: '',
    content: '',
    suggestedName: '',
    error: ''
  })
}

function getExt(filename: string) {
  const idx = filename.lastIndexOf('.')
  return idx > -1 ? filename.slice(idx) : ''
}

async function processAll() {
  if (!settings.apiKey) {
    ElMessage.warning('请先填写并保存 API Key')
    showSettings.value = true
    return
  }
  processing.value = true
  // 多文件并发识别，但通过队列限制最大并发数，避免触发接口限制
  const pendingTasks = tasks.value.filter(task => task.status !== 'success')
  await runWithConcurrency(pendingTasks, CONCURRENCY, processTask)
  processing.value = false
}

async function processTask(task: Task) {
  try {
    task.status = 'uploading'
    task.error = ''
    task.summary = ''
    task.content = ''
    task.suggestedName = ''

    const { content, result } = await recognizeFile(
      task.raw,
      task.name,
      task.ext,
      settings
    )

    task.content = (content || result.content || '') as string
    task.images = result._debugImages || []
    task.summary = result.summary || task.content.slice(0, 80).replace(/\s+/g, ' ')
    task.suggestedName = buildSuggestedName(result, task.ext)
    task.status = 'success'
  } catch (e: any) {
    task.status = 'error'
    task.error = e.message || '识别失败'
    ElMessage.error(`${task.name} 处理失败：${task.error}`)
  }
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
) {
  let index = 0
  const workers = Array.from({ length: limit }, async () => {
    while (index < items.length) {
      const i = index++
      await fn(items[i])
    }
  })
  await Promise.all(workers)
}

function buildSuggestedName(result: any, ext: string) {
  const date = result.date || ''
  let base = result.newName || ''
  if (!base) {
    base = result.category || '未识别文件'
  }
  if (date && !base.includes(date)) {
    base = `${base}_${date}`
  }
  return `${sanitizeFilename(base)}${ext}`
}

function sanitizeFilename(name: string): string {
  if (!name) return '未命名文件'
  // Windows / macOS / Linux 不允许的字符
  return name
    .replace(/[\\/:*?"<>|]/g, '_')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim() || '未命名文件'
}

function viewContent(task: Task) {
  currentTask.value = task
  contentDialogVisible.value = true
}

function retryTask(task: Task) {
  processTask(task)
}

function copyName(name: string) {
  if (!name) return
  copyToClipboard(name)
}

function copyAllNames() {
  const names = tasks.value
    .filter(item => item.status === 'success' && item.suggestedName)
    .map(item => item.suggestedName)
    .join('\n')
  if (!names) return
  copyToClipboard(names)
}

function copyToClipboard(text: string) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      ElMessage.success('已复制到剪贴板')
    }).catch(() => {
      fallbackCopy(text)
    })
  } else {
    fallbackCopy(text)
  }
}

function fallbackCopy(text: string) {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    document.execCommand('copy')
    ElMessage.success('已复制到剪贴板')
  } catch (e) {
    ElMessage.error('复制失败，请手动复制')
  }
  document.body.removeChild(textarea)
}

function downloadFile(task: Task) {
  if (!task.raw || !task.suggestedName) return
  const url = URL.createObjectURL(task.raw)
  const link = document.createElement('a')
  link.href = url
  link.download = task.suggestedName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
  ElMessage.success('已开始下载')
}

function downloadAll() {
  const successTasks = tasks.value.filter(
    item => item.status === 'success' && item.suggestedName && item.raw
  )
  if (!successTasks.length) {
    ElMessage.warning('没有可下载的文件')
    return
  }
  successTasks.forEach((task, index) => {
    setTimeout(() => {
      downloadFile(task)
    }, index * 300)
  })
  ElMessage.success(`已开始批量下载 ${successTasks.length} 个文件`)
}

function clearTasks() {
  tasks.value = []
}

function statusText(status: string) {
  const map: Record<string, string> = {
    pending: '待识别',
    uploading: '上传中',
    extracting: '读取中',
    naming: '命名中',
    success: '完成',
    error: '失败'
  }
  return map[status] || status
}

function statusTagType(status: string) {
  const map: Record<string, any> = {
    pending: 'info',
    uploading: '',
    extracting: '',
    naming: '',
    success: 'success',
    error: 'danger'
  }
  return map[status] || 'info'
}
</script>

<style lang="scss" scoped>
.fileRename {
  &-container {
    margin: 30px;
  }
  &-text {
    font-size: 30px;
    line-height: 46px;
  }
  &-desc {
    margin-top: 10px;
    line-height: 1.6;
  }
}
.setting-card {
  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .form-actions {
    text-align: right;
  }
}
.upload-card {
  .batch-actions {
    display: flex;
    gap: 10px;
  }
}
.result-card {
  .suggested-name {
    font-weight: 500;
    color: #409eff;
  }
  .error-text {
    color: #f56c6c;
  }
}
.mar-t-20 {
  margin-top: 20px;
}
.mar-t-10 {
  margin-top: 10px;
}
.quick-select {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  &-label {
    font-size: 13px;
    color: #606266;
  }
}
.content-pre {
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 60vh;
  overflow-y: auto;
  padding: 10px;
  background: #f5f7fa;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1.6;
}
.debug-images {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.debug-image-item {
  text-align: center;
  img {
    max-width: 100%;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
  }
}
.debug-image-title {
  margin: 0 0 8px;
  font-size: 13px;
  color: #606266;
}
</style>
