<template>
  <el-dialog
    title="登录后使用工具"
    :visible.sync="visible"
    width="400px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <el-form
      ref="loginForm"
      :model="loginForm"
      :rules="loginRules"
      label-position="top"
      size="small"
      @submit.native.prevent
    >
      <el-form-item prop="username" label="账号">
        <el-input
          v-model="loginForm.username"
          placeholder="请输入账号"
          prefix-icon="el-icon-user"
          clearable
        />
      </el-form-item>
      <el-form-item prop="password" label="密码">
        <el-input
          v-model="loginForm.password"
          type="password"
          placeholder="请输入密码"
          prefix-icon="el-icon-lock"
          clearable
          @keyup.enter.native="handleLogin"
        />
      </el-form-item>
    </el-form>

    <div slot="footer" class="dialog-footer">
      <el-button size="small" @click="handleClose">取消</el-button>
      <el-button
        type="primary"
        size="small"
        :loading="loading"
        @click="handleLogin"
      >登录</el-button>
    </div>
  </el-dialog>
</template>

<script>
import { validUsername } from '@/utils/validate'

export default {
  name: 'LoginModal',
  data() {
    const validateUsername = (rule, value, callback) => {
      if (!validUsername(value)) {
        callback(new Error('请输入账号'))
      } else {
        callback()
      }
    }
    const validatePassword = (rule, value, callback) => {
      if (value.length < 1) {
        callback(new Error('请输入密码'))
      } else {
        callback()
      }
    }
    return {
      loginForm: {
        username: 'admin',
        password: 'admin'
      },
      loginRules: {
        username: [{ required: true, trigger: 'blur', validator: validateUsername }],
        password: [{ required: true, trigger: 'blur', validator: validatePassword }]
      },
      loading: false
    }
  },
  computed: {
    visible: {
      get() {
        return this.$store.getters.showLoginModal
      },
      set(val) {
        if (!val) {
          this.$store.commit('user/HIDE_LOGIN_MODAL')
        }
      }
    },
    redirect() {
      return this.$store.getters.loginRedirect
    }
  },
  methods: {
    handleClose() {
      this.$store.commit('user/HIDE_LOGIN_MODAL')
      this.$refs.loginForm && this.$refs.loginForm.resetFields()
    },
    handleLogin() {
      this.$refs.loginForm.validate(valid => {
        if (!valid) return
        this.loading = true
        this.$store.dispatch('user/login', this.loginForm).then(() => {
          this.loading = false
          this.$message.success('登录成功')
          if (this.redirect) {
            this.$router.push({ path: this.redirect })
          }
        }).catch((error) => {
          this.loading = false
          this.$message.error(error.message || '登录失败')
        })
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
