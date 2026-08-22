# 医疗文件智能命名 — PDF 日期识别问题排查总结

> 记录从“上传失败/识别不到日期”到最终解决的全过程。

## 背景

在 `src/views/tools/fileRename/index.vue` 中实现了“医疗文件智能命名”功能：用户上传病历/发票/证明等文件，前端把文件内容发给 Kimi / Moonshot 大模型，模型返回规范的中文文件名。

项目使用：Vue 2 + Element UI + pdfjs-dist 2.16.105。

测试文件：`/Users/xiong/Downloads/1_44060125_0249763005_副本.pdf`（广东省医疗门诊收费票据）。

---

## 问题清单

### 问题 1：Kimi Code 端点上传 PDF 404 / CORS 报错

**现象**
- 使用 Base URL `/kimi-api`（代理到 `https://api.kimi.com/coding/v1`）时，上传 PDF 到 `/v1/files` 报 404 或 CORS 错误。

**原因**
- Kimi Code（coding）端点不是标准的 OpenAI 文件接口，不支持 `POST /v1/files` 进行文件内容抽取。
- 该端点只支持 `/v1/chat/completions`，且能接受图片 base64 作为视觉输入。

**解决方案**
- 在 `src/utils/fileRename.js` 中增加 `isVisionEndpoint` 判断：
  - 若 Base URL 匹配 `kimi-api` 或 `api.kimi.com/coding`，则视为 Kimi Code 端点。
  - 图片文件：转 base64 直接走 vision。
  - PDF 文件：在浏览器内用 pdf.js 渲染成图片，再一起发给 `/v1/chat/completions`。
- Moonshot 端点保持原逻辑：上传文件 → 提取内容 → 命名。

**为什么这样解决**
- 这是两条不同的 API 路径，必须分别处理。Kimi Code 端点没有文件抽取能力，只能用视觉方式处理 PDF。

---

### 问题 2：PDF 渲染后模型仍识别不到“开票日期、金额、姓名”

**现象**
- 模型能识别出模板文字（“广东省医疗门诊收费票据”、“中山大学附属第一医院”），但说所有字段值“未填写”。
- 建议文件名缺少日期，例如：`【发票】中山大学附属第一医院.pdf`。

**第一次尝试：提高渲染质量 + 强化 Prompt**

**原因猜测**
- 发票字段字体较小，pdf.js 默认渲染分辨率不够，模型看不清。
- Prompt 没有明确要求模型逐字段读取图片里的手写/打印值。

**解决方案**
- 将 pdf.js 渲染 scale 从默认值提升到 `3`，JPEG 质量设为 `0.95`。
- 在 Prompt 中明确列出要识别的字段：开票日期、就诊日期、缴费日期、结算日期、医院、姓名、金额等。
- 要求模型不要写“未填写/无法识别”，只要看到字就必须列出字段名和值。

**为什么还没成功**
- 模型回复仍然显示“均未填写具体内容”。
- 后续排查发现：浏览器渲染出来的 PDF 图片本身就是空白的，不是模型看不清，而是 pdf.js 根本没把中文字段值渲染出来。

---

### 问题 3：PDF 文字层提取乱码 / 空白

**现象**
- 在“识别内容”弹窗里查看 pdf.js 提取的文字，发现字段值部分是乱码或完全缺失。
- 用 PyPDF2/pdfplumber 单独测试同一份 PDF，却能提取出正确内容：
  - 开票日期：`2025-05-21`
  - 姓名：`吴作雄`
  - 金额：`739.60`
  - 医院：`中山大学附属第一医院`

**原因**
- 该 PDF 使用了 CID 中文字体（`/UniGB-UTF16-H`）。
- pdf.js 需要对应的 `.bcmap` 文件才能把字形解码成可读文字。
- 项目里缺少 `public/cmaps/` 目录，导致 pdf.js 加载 CMap 失败：
  ```
  Unable to load binary CMap at: /cmaps/UniGB-UTF16-H.bcmap
  ```

**解决方案尝试**
- 把 `node_modules/pdfjs-dist/cmaps` 复制到 `public/cmaps/`。
- 配置 `cMapUrl: '/cmaps/'`。

**为什么还没成功**
- 复制到 `public/cmaps/` 后，在 Node 环境中测试通过，文字能正确提取。
- 但在浏览器中刷新页面后，渲染图仍然是空白的，文字仍然缺失。

---

### 问题 4：本地 Node 测试通过，浏览器中仍然失败

**现象**
- 同样的代码、同样的 cmaps，Node 里能读出日期，浏览器里读不出。
- 浏览器控制台没有新的 CMap 404 报错，但渲染图里字段值仍然空白。

**真正原因**
- pdf.js 的 worker 脚本配置为从 CDN 加载：
  ```js
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js'
  ```
- `cMapUrl` 配置的是相对路径 `'/cmaps/'`。
- 当 worker 需要加载 CMap 时，会把 `'/cmaps/xxx.bcmap'` 解析成**相对于 worker 脚本地址**的绝对 URL：
  ```
  https://cdnjs.cloudflare.com/cmaps/UniGB-UTF16-H.bcmap
  ```
- 这个 URL 显然不存在，导致 CMap  silently 加载失败（没有显式报错是因为跨域/404 被吞掉），中文字体无法解码，渲染图和文字提取都失败。

**为什么这样解决**
- 必须让 worker 和 cmaps 处于同一个 origin，并且使用绝对路径，才能避免路径解析歧义。

**最终解决方案**
1. **worker 改从本地加载**：
   ```js
   pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.js'
   ```
2. **cmaps 使用绝对路径**：
   ```js
   const cMapUrl = `${window.location.origin}/cmaps/`
   ```
3. **自动复制资源**：
   - 在 `package.json` 中增加 `postinstall` 脚本，每次 `npm install` 后自动把 `pdf.worker.js`、`pdf.worker.min.js` 和 `cmaps/` 从 `node_modules/pdfjs-dist` 复制到 `public/`。
4. **忽略生成文件**：
   - 在 `.gitignore` 中忽略 `public/cmaps/`、`public/pdf.worker.js`、`public/pdf.worker.min.js`，避免把 1.6MB+ 的生成文件提交到仓库。
5. **Prompt 调整**：
   - 明确“优先使用已提取的文件文字内容；文字不完整时再对照页面图片补充”，避免模型被空白图片误导。

---

## 最终结果

强制刷新浏览器（清除缓存的 CDN worker）后重新上传测试 PDF：
- pdf.js 正确渲染出字段值。
- 模型正确识别出开票日期 `2025-05-21`、姓名、金额等信息。
- 建议文件名变为：`【发票】中山大学附属第一医院_2025-05-21.pdf`。

---

## 关键结论

1. **不要依赖相对路径配置 pdf.js cmaps**，当 worker 来自 CDN 时会被解析到错误域。
2. **worker 和 cmaps 最好都从本地加载**，既避免跨域，又避免路径歧义。
3. **排查视觉识别问题时，先确认“渲染出来的图本身是否正确”**，再怀疑模型能力。
4. **电子发票 PDF 常用 CID 字体**，必须配置好 CMap，否则文字层会乱码/空白。

---

## 相关文件

- `src/utils/fileRename.js`：PDF 渲染、API 调用、Prompt 构建。
- `src/views/tools/fileRename/index.vue`：页面交互与结果展示。
- `vue.config.js`：devServer 代理配置。
- `package.json`：`postinstall` 脚本。
- `.gitignore`：忽略生成的 pdfjs 资源。
