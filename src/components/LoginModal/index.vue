<template>
  <el-dialog
    v-model="visible"
    title="登录后使用工具"
    width="400px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <el-form
      ref="loginFormRef"
      :model="loginForm"
      :rules="loginRules"
      label-position="top"
      size="small"
      @submit.prevent
    >
      <el-form-item prop="username" label="账号">
        <el-input
          v-model="loginForm.username"
          placeholder="请输入账号"
          :prefix-icon="User"
          clearable
        />
      </el-form-item>
      <el-form-item prop="password" label="密码">
        <el-input
          v-model="loginForm.password"
          type="password"
          placeholder="请输入密码"
          :prefix-icon="Lock"
          clearable
          @keyup.enter="handleLogin"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button size="small" @click="handleClose">取消</el-button>
        <el-button
          type="primary"
          size="small"
          :loading="loading"
          @click="handleLogin"
        >登录</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/modules/user'
import { validUsername } from '@/utils/validate'
import type { FormInstance, FormRules } from 'element-plus'

const userStore = useUserStore()
const router = useRouter()

const loginFormRef = ref<FormInstance>()
const loading = ref(false)

const loginForm = reactive({
  username: '',
  password: ''
})

const validateUsername = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (!validUsername(value)) {
    callback(new Error('请输入账号'))
  } else {
    callback()
  }
}

const validatePassword = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (value.length < 1) {
    callback(new Error('请输入密码'))
  } else {
    callback()
  }
}

const loginRules = reactive<FormRules>({
  username: [{ required: true, trigger: 'blur', validator: validateUsername }],
  password: [{ required: true, trigger: 'blur', validator: validatePassword }]
})

const visible = computed({
  get() {
    return userStore.showLoginModal
  },
  set(val) {
    if (!val) {
      userStore.hideLogin()
    }
  }
})

const redirect = computed(() => userStore.loginRedirect)

function handleClose() {
  userStore.hideLogin()
  loginFormRef.value?.resetFields()
}

function handleLogin() {
  loginFormRef.value?.validate((valid) => {
    if (!valid) return
    loading.value = true
    userStore.login(loginForm).then(() => {
      loading.value = false
      ElMessage.success('登录成功')
      if (redirect.value) {
        router.push({ path: redirect.value })
      }
    }).catch((error) => {
      loading.value = false
      ElMessage.error(error.message || '登录失败')
    })
  })
}
</script>

<style lang="scss" scoped>
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
