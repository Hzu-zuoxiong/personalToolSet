<template>
  <div class="fileRename-container">
    <h1 class="fileRename-text fg-text-title">医疗文件智能命名</h1>
    <div class="fileRename-desc fg-text-primary">
      上传病历、发票、出院证明等医疗文件，由 Kimi 大模型识别内容并生成规范文件名。所有文件内容均通过你的 API Key 直接请求 Kimi 服务，不经过本站后端。
    </div>

    <el-card class="setting-card mar-t-20" shadow="never">
      <div slot="header" class="card-header">
        <span>API 设置</span>
        <el-button type="text" @click="showSettings = !showSettings">
          {{ showSettings ? '收起' : '展开' }}
          <i :class="showSettings ? 'el-icon-arrow-up' : 'el-icon-arrow-down'" />
        </el-button>
      </div>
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
          <el-button size="mini" @click="applyBaseUrl('/kimi-api')">Kimi Code 本地代理</el-button>
          <el-button size="mini" @click="applyBaseUrl('https://api.kimi.com/coding/v1')">Kimi Code 直连</el-button>
          <el-button size="mini" @click="applyBaseUrl('/moonshot-api')">Moonshot 本地代理</el-button>
          <el-button size="mini" @click="applyBaseUrl('https://api.moonshot.cn/v1')">Moonshot 直连</el-button>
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
        <i class="el-icon-upload" />
        <div class="el-upload__text">
          将文件拖到此处，或 <em>点击上传</em>
        </div>
        <div slot="tip" class="el-upload__tip">{{ uploadTip }}</div>
      </el-upload>

      <div class="batch-actions mar-t-20">
        <el-button
          type="primary"
          :disabled="!canProcess"
          @click="processAll"
        >
          <i class="el-icon-magic-stick" /> 开始识别
        </el-button>
        <el-button :disabled="!hasResult" @click="copyAllNames">
          <i class="el-icon-document-copy" /> 复制全部建议名
        </el-button>
        <el-button :disabled="!hasResult" @click="downloadAll">
          <i class="el-icon-download" /> 全部下载
        </el-button>
        <el-button :disabled="!tasks.length" @click="clearTasks">
          <i class="el-icon-delete" /> 清空列表
        </el-button>
      </div>
    </el-card>

    <el-card v-show="tasks.length" class="mar-t-20 result-card" shadow="never">
      <div slot="header">识别结果</div>
      <el-table :data="tasks" border stripe>
        <el-table-column type="index" label="序号" width="50" align="center" />
        <el-table-column label="原文件名" prop="name" min-width="160" show-overflow-tooltip />
        <el-table-column label="状态" width="100" align="center">
          <template slot-scope="{ row }">
            <el-tag :type="statusTagType(row.status)" size="mini">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="识别摘要" min-width="180" show-overflow-tooltip>
          <template slot-scope="{ row }">
            <span v-if="row.summary">{{ row.summary }}</span>
            <span v-else-if="row.error" class="error-text">{{ row.error }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="建议文件名" min-width="200" show-overflow-tooltip>
          <template slot-scope="{ row }">
            <span v-if="row.suggestedName" class="suggested-name">{{ row.suggestedName }}</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template slot-scope="{ row }">
            <el-button
              v-if="row.status === 'success'"
              type="text"
              size="small"
              @click="viewContent(row)"
            >内容</el-button>
            <el-button
              v-if="row.status === 'success'"
              type="text"
              size="small"
              @click="copyName(row.suggestedName)"
            >复制</el-button>
            <el-button
              v-if="row.status === 'success'"
              type="text"
              size="small"
              @click="downloadFile(row)"
            >下载</el-button>
            <el-button
              v-if="row.status === 'error'"
              type="text"
              size="small"
              @click="retryTask(row)"
            >重试</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      :visible.sync="contentDialogVisible"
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

<script>
import {
  loadSettings,
  saveSettings as persistSettings,
  recognizeFile
} from '@/utils/fileRename'

const DEFAULT_SETTINGS = {
  baseUrl: 'https://api.moonshot.cn/v1',
  apiKey: '',
  model: 'kimi-k2-turbo-preview'
}

export default {
  name: 'FileRename',
  data() {
    return {
      showSettings: true,
      settings: { ...DEFAULT_SETTINGS },
      tasks: [],
      processing: false,
      contentDialogVisible: false,
      currentTask: null
    }
  },
  computed: {
    canProcess() {
      return this.settings.apiKey && !this.processing && this.tasks.length > 0
    },
    hasResult() {
      return this.tasks.some(item => item.status === 'success')
    },
    isKimiCode() {
      return /kimi(\-api|\.com\/coding)/i.test(this.settings.baseUrl || '')
    },
    acceptTypes() {
      return '.pdf,.png,.jpg,.jpeg'
    },
    uploadTip() {
      return this.isKimiCode
        ? 'Kimi Code 端点会把 PDF 在浏览器内逐页渲染成图片，再发给模型识别'
        : '支持 pdf / png / jpg / jpeg，可一次选择多个文件'
    }
  },
  created() {
    this.settings = { ...DEFAULT_SETTINGS, ...loadSettings() }
    if (this.settings.apiKey) {
      this.showSettings = false
    }
  },
  methods: {
    saveSettings() {
      if (!this.settings.apiKey) {
        this.$message.warning('请先填写 API Key')
        return
      }
      persistSettings({ ...this.settings })
      this.$message.success('设置已保存')
      this.showSettings = false
    },
    resetSettings() {
      this.settings = { ...DEFAULT_SETTINGS }
      persistSettings({ ...this.settings })
      this.$message.info('已恢复默认设置')
    },
    applyBaseUrl(url) {
      this.settings.baseUrl = url
      this.$message.success(`已切换 Base URL 为：${url}`)
    },
    handleFileChange(file) {
      const raw = file.raw
      if (!raw) return
      const ext = this.getExt(raw.name)
      const exists = this.tasks.some(
        item => item.name === raw.name && item.size === raw.size
      )
      if (exists) {
        this.$message.warning(`${raw.name} 已在列表中`)
        return
      }
      this.tasks.push({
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
    },
    getExt(filename) {
      const idx = filename.lastIndexOf('.')
      return idx > -1 ? filename.slice(idx) : ''
    },
    async processAll() {
      if (!this.settings.apiKey) {
        this.$message.warning('请先填写并保存 API Key')
        this.showSettings = true
        return
      }
      this.processing = true
      for (const task of this.tasks) {
        if (task.status === 'success') continue
        await this.processTask(task)
      }
      this.processing = false
    },
    // 任务对象在当前组件内唯一，且 processAll 里是顺序 await，不存在真正的竞态；
    // 关闭 eslint 的误报。
    /* eslint-disable require-atomic-updates */
    async processTask(task) {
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
          this.settings
        )

        task.content = content || result.content || ''
        task.images = result._debugImages || []
        task.summary = result.summary || task.content.slice(0, 80).replace(/\s+/g, ' ')
        task.suggestedName = this.buildSuggestedName(result, task.ext)
        task.status = 'success'
      } catch (e) {
        task.status = 'error'
        task.error = e.message || '识别失败'
        this.$message.error(`${task.name} 处理失败：${task.error}`)
      }
    },
    /* eslint-enable require-atomic-updates */
    buildSuggestedName(result, ext) {
      const date = result.date || ''
      let base = result.newName || ''
      if (!base) {
        base = result.category || '未识别文件'
      }
      if (date && !base.includes(date)) {
        base = `${base}_${date}`
      }
      return `${base}${ext}`
    },
    viewContent(task) {
      this.currentTask = task
      this.contentDialogVisible = true
    },
    retryTask(task) {
      this.processTask(task)
    },
    copyName(name) {
      if (!name) return
      this.copyToClipboard(name)
    },
    copyAllNames() {
      const names = this.tasks
        .filter(item => item.status === 'success' && item.suggestedName)
        .map(item => item.suggestedName)
        .join('\n')
      if (!names) return
      this.copyToClipboard(names)
    },
    copyToClipboard(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
          this.$message.success('已复制到剪贴板')
        }).catch(() => {
          this.fallbackCopy(text)
        })
      } else {
        this.fallbackCopy(text)
      }
    },
    fallbackCopy(text) {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        this.$message.success('已复制到剪贴板')
      } catch (e) {
        this.$message.error('复制失败，请手动复制')
      }
      document.body.removeChild(textarea)
    },
    downloadFile(task) {
      if (!task.raw || !task.suggestedName) return
      const url = URL.createObjectURL(task.raw)
      const link = document.createElement('a')
      link.href = url
      link.download = task.suggestedName
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      this.$message.success('已开始下载')
    },
    downloadAll() {
      const successTasks = this.tasks.filter(
        item => item.status === 'success' && item.suggestedName && item.raw
      )
      if (!successTasks.length) {
        this.$message.warning('没有可下载的文件')
        return
      }
      successTasks.forEach((task, index) => {
        setTimeout(() => {
          this.downloadFile(task)
        }, index * 300)
      })
      this.$message.success(`已开始批量下载 ${successTasks.length} 个文件`)
    },
    clearTasks() {
      this.tasks = []
    },
    statusText(status) {
      const map = {
        pending: '待识别',
        uploading: '上传中',
        extracting: '读取中',
        naming: '命名中',
        success: '完成',
        error: '失败'
      }
      return map[status] || status
    },
    statusTagType(status) {
      const map = {
        pending: 'info',
        uploading: '',
        extracting: '',
        naming: '',
        success: 'success',
        error: 'danger'
      }
      return map[status] || 'info'
    }
  }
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
