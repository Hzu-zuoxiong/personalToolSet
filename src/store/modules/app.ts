import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import Cookies from 'js-cookie'

export const useAppStore = defineStore('app', () => {
  const savedSidebarStatus = Cookies.get('sidebarStatus')
  const sidebarOpened = ref(savedSidebarStatus ? !!+savedSidebarStatus : true)
  const sidebarWithoutAnimation = ref(false)
  const device = ref('desktop')

  const sidebar = computed(() => ({
    opened: sidebarOpened.value,
    withoutAnimation: sidebarWithoutAnimation.value
  }))

  function toggleSideBar() {
    sidebarOpened.value = !sidebarOpened.value
    sidebarWithoutAnimation.value = false
    Cookies.set('sidebarStatus', sidebarOpened.value ? '1' : '0')
  }

  function closeSideBar(withoutAnimation = false) {
    sidebarOpened.value = false
    sidebarWithoutAnimation.value = withoutAnimation
    Cookies.set('sidebarStatus', '0')
  }

  function toggleDevice(newDevice: string) {
    device.value = newDevice
  }

  return {
    sidebar,
    device,
    toggleSideBar,
    closeSideBar,
    toggleDevice
  }
})
