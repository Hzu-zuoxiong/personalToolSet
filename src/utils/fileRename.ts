import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js'

const STORAGE_KEY = 'kimi_file_rename_settings'

export interface RenameSettings {
  baseUrl: string
  apiKey: string
  model: string
}

interface RecognizeResult {
  category?: string
  date?: string
  institution?: string
  summary?: string
  content?: string
  newName?: string
  _debugImages?: string[]
}

export function loadSettings(): RenameSettings {
  const raw = localStorage.getItem(STORAGE_KEY)
  const defaults: RenameSettings = {
    baseUrl: 'https://api.moonshot.cn/v1',
    apiKey: '',
    model: 'kimi-k2-turbo-preview'
  }
  if (!raw) return defaults
  try {
    return { ...defaults, ...JSON.parse(raw) }
  } catch (e) {
    return defaults
  }
}

export function saveSettings(settings: RenameSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}

function normalizeBaseUrl(url: string) {
  return (url || '').replace(/\/$/, '')
}

function authHeaders(config: RenameSettings) {
  return {
    Authorization: `Bearer ${config.apiKey}`,
    Accept: 'application/json'
  }
}

function isVisionEndpoint(config: RenameSettings) {
  return /kimi(-api|\.com\/coding)/i.test(config.baseUrl || '')
}

function isImageFile(file: File) {
  return /^image\//.test(file.type || '')
}

function isPdfFile(file: File) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('读取本地文件失败'))
    reader.readAsDataURL(file)
  })
}

interface FetchOptions extends RequestInit {
  timeout?: number
}

async function fetchWithTimeout(input: RequestInfo | URL, options: FetchOptions = {}): Promise<Response> {
  const { timeout = 120000, ...rest } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    return await fetch(input, { ...rest, signal: controller.signal })
  } catch (e: any) {
    if (e.name === 'AbortError') {
      throw new Error('请求超时，请检查网络或稍后重试')
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

export async function recognizeFile(file: File, originalName: string, ext: string, config: RenameSettings) {
  if (isVisionEndpoint(config)) {
    if (isImageFile(file)) {
      const dataUrl = await readFileAsBase64(file)
      const result = await suggestFilenameByVision(dataUrl, originalName, ext, config)
      return { result }
    }

    if (isPdfFile(file)) {
      const { images, text } = await renderPdfToImagesAndText(file)
      const result = await suggestFilenameByVisionMultiple(
        images,
        text,
        originalName,
        ext,
        config
      )
      return { result }
    }

    throw new Error('Kimi Code 端点仅支持图片与 PDF 文件')
  }

  const fileObject = await uploadFile(file, config)
  const content = await getFileContent(fileObject.id, config)
  const result = await suggestFilenameByText(content, originalName, ext, config)
  return { content, result }
}

async function renderPdfToImagesAndText(file: File) {
  let pdf: pdfjsLib.PDFDocumentProxy

  // 使用本地 worker，避免跨域导致 cmaps 路径解析错误
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.js'

  // cMapUrl 必须是绝对路径，否则 pdf.js worker 会基于 worker 脚本地址解析
  const cMapUrl = `${window.location.origin}/cmaps/`

  try {
    const buffer = await file.arrayBuffer()
    pdf = await pdfjsLib.getDocument({
      data: buffer,
      cMapUrl,
      cMapPacked: true
    }).promise
  } catch (e: any) {
    throw new Error(`解析 PDF 失败：${e.message || '未知错误'}`)
  }

  const images: string[] = []
  const pageTexts: string[] = []
  for (let i = 1; i <= pdf.numPages; i++) {
    try {
      const page = await pdf.getPage(i)

      // 1) 提取该页原始文字层
      const textContent = await page.getTextContent()
      const pageText = textContent.items
        .map((item: any) => item.str)
        .filter((str: string) => str.trim())
        .join(' ')
      if (pageText) {
        pageTexts.push(`--- 第 ${i} 页文字 ---\n${pageText}`)
      }

      // 2) 渲染成图片
      const scale = 3
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) continue
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvasContext: ctx, viewport }).promise
      images.push(canvas.toDataURL('image/jpeg', 0.95))
    } catch (e) {
      // 单页失败跳过，继续渲染后续页
    }
  }

  if (!images.length) {
    throw new Error('PDF 渲染失败，没有成功渲染出任何一页')
  }

  return {
    images,
    text: pageTexts.join('\n\n')
  }
}

export async function uploadFile(file: File, config: RenameSettings) {
  const baseUrl = normalizeBaseUrl(config.baseUrl)
  const formData = new FormData()
  formData.append('file', file)
  formData.append('purpose', 'file-extract')

  const res = await fetchWithTimeout(`${baseUrl}/files`, {
    method: 'POST',
    headers: authHeaders(config),
    body: formData,
    timeout: 300000
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error?.message || `上传文件失败：HTTP ${res.status}`)
  }
  if (!data.id) {
    throw new Error('上传文件后未返回文件 ID')
  }
  return data as { id: string }
}

export async function getFileContent(fileId: string, config: RenameSettings) {
  const baseUrl = normalizeBaseUrl(config.baseUrl)
  const res = await fetchWithTimeout(`${baseUrl}/files/${fileId}/content`, {
    method: 'GET',
    headers: authHeaders(config),
    timeout: 120000
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error?.message || `读取文件内容失败：HTTP ${res.status}`)
  }
  return data.content || ''
}

async function suggestFilenameByText(content: string, originalName: string, ext: string, config: RenameSettings) {
  const prompt = buildNamingPrompt(originalName, ext, content)
  const messages = [
    {
      role: 'system',
      content: '你是一名医疗文件整理助手，擅长从病历、发票、证明等文件中提取关键信息并生成规范的中文文件名。回答必须且只能返回 JSON，不要加任何解释。'
    },
    {
      role: 'user',
      content: prompt
    }
  ]
  return requestCompletion(messages, config)
}

async function suggestFilenameByVision(dataUrl: string, originalName: string, ext: string, config: RenameSettings) {
  const prompt = buildNamingPrompt(originalName, ext, '', true)
  const messages = [
    {
      role: 'system',
      content: '你是一名医疗文件整理助手，擅长查看医疗文件图片并生成规范的中文文件名。回答必须且只能返回 JSON，不要加任何解释。'
    },
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: dataUrl }}
      ]
    }
  ]
  return requestCompletion(messages, config)
}

async function suggestFilenameByVisionMultiple(dataUrls: string[], pageText: string, originalName: string, ext: string, config: RenameSettings) {
  const prompt = buildNamingPrompt(originalName, ext, pageText, true, dataUrls.length)
  const images = dataUrls.map(url => ({ type: 'image_url', image_url: { url: url }}))
  const messages = [
    {
      role: 'system',
      content: '你是一名医疗文件整理助手，擅长查看医疗文件图片并生成规范的中文文件名。回答必须且只能返回 JSON，不要加任何解释。'
    },
    {
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        ...images
      ]
    }
  ]
  const result = await requestCompletion(messages, config)
  result._debugImages = dataUrls
  return result
}

async function requestCompletion(messages: any[], config: RenameSettings): Promise<RecognizeResult> {
  const baseUrl = normalizeBaseUrl(config.baseUrl)
  const res = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      ...authHeaders(config),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 1
    }),
    timeout: 180000
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error?.message || `命名请求失败：HTTP ${res.status}`)
  }

  const text = data.choices?.[0]?.message?.content || ''
  const parsed = extractJson(text)
  if (!parsed || !parsed.newName) {
    throw new Error('模型未返回有效的文件名 JSON')
  }
  return parsed
}

function buildNamingPrompt(originalName: string, ext: string, content: string, isVision = false, pageCount = 1) {
  const sourceHint = isVision
    ? `以下医疗文件图片（共 ${pageCount} 页）`
    : '以下医疗文件内容'

  return `请根据${sourceHint}，判断文件类型并给出规范的中文文件名（不含扩展名）。

命名规则（必须严格遵守）：
- 病历：【病历】医院名_YYYY-MM-DD
- 发票：【发票】医院名_YYYY-MM-DD
- 诊断证明、出院证明、结算单、检查报告等：文件名称_YYYY-MM-DD
- newName 中应尽量包含文件内出现的日期，格式为 _YYYY-MM-DD；如果文件中确实找不到日期，则不要编造日期，留空即可
- 日期统一使用 YYYY-MM-DD 格式
- 如果无法识别医院/机构，使用"未知机构"

必须返回 JSON（不要加 markdown 标记，不要解释）：
{
  "category": "文件类别，如病历/发票/出院患者疾病证明书/结算单",
  "date": "YYYY-MM-DD 或空字符串（仅使用文件内出现的日期）",
  "institution": "医院/机构名，识别不到为空字符串",
  "summary": "一句话摘要",
  "content": "优先使用已提取的文件文字内容；如果文字内容不完整，再对照页面图片补充。请列出所有能识别的字段和对应值，常见字段包括：开票日期、就诊日期、缴费日期、结算日期、医院/机构名称、姓名、金额、病历号、发票代码、发票号码、门诊号、业务流水号、科室等。如果能看到类似 2025-05-21 的日期或金额数字，必须原样写出。例如：开票日期: 2025-05-21；医院: 中山大学附属第一医院；姓名: 张三；金额: 123.45 元。只要图片或文字里能看到字，就必须列出字段名和值，不要写'未填写'、'无法识别'、'未见填写内容'。如果某个字段标签下确实为空，可写'XXX:（空白）'。",
  "newName": "最终建议的文件名（不含扩展名），仅使用文件内识别出的日期"
}

原文件名：${originalName}
文件扩展名：${ext}
${content ? `\n已提取的文件文字内容（可能只包含模板/标签，手写或打印填写的实际值可能在图片里，请以图片为准）：\n${content}` : '（未提取到文字内容）'}`
}

function extractJson(text: string): RecognizeResult | null {
  if (!text) return null
  const codeBlock = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const jsonText = codeBlock ? codeBlock[1].trim() : text.trim()
  try {
    return JSON.parse(jsonText)
  } catch (e) {
    return null
  }
}
