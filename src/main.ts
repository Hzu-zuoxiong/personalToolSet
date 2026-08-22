import { createApp } from 'vue'
import { createPinia } from 'pinia'

import 'normalize.css/normalize.css'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import '@/styles/index.scss'

import App from './App.vue'
import router from './router'
import { createRouterGuard } from './router/guard'

import '@/icons'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(ElementPlus)

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

createRouterGuard(router)

app.mount('#app')
