import { defineStore } from 'pinia'
import { ref } from 'vue'
import defaultSettings from '@/settings'

export const useSettingsStore = defineStore('settings', () => {
  const showSettings = ref(defaultSettings.showSettings ?? true)
  const fixedHeader = ref(defaultSettings.fixedHeader ?? false)
  const sidebarLogo = ref(defaultSettings.sidebarLogo ?? false)

  function changeSetting(payload: { key: string; value: any }) {
    const map: Record<string, any> = { showSettings, fixedHeader, sidebarLogo }
    if (Object.prototype.hasOwnProperty.call(map, payload.key)) {
      map[payload.key].value = payload.value
    }
  }

  return {
    showSettings,
    fixedHeader,
    sidebarLogo,
    changeSetting
  }
})
