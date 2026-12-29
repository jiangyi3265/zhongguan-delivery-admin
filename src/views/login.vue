<template>
  <div class="login">
    <el-form ref="loginRef" :model="loginForm" :rules="loginRules" class="login-form">
      <h3 class="title">{{ title }}</h3>
      <el-alert v-if="route.query.expired === '1'" title="登录已过期，请重新登录" type="info" :closable="false" show-icon style="margin-bottom: 20px" />
      <el-form-item prop="username">
        <el-input
          v-model="loginForm.username"
          type="text"
          size="large"
          autocomplete="username"
          placeholder="账号"
        >
          <template #prefix><svg-icon icon-class="user" class="el-input__icon input-icon" /></template>
        </el-input>
      </el-form-item>
      <el-form-item prop="password">
        <el-input
          v-model="loginForm.password"
          type="password"
          size="large"
          autocomplete="current-password"
          placeholder="密码"
          @keyup.enter="handleLogin"
        >
          <template #prefix><svg-icon icon-class="password" class="el-input__icon input-icon" /></template>
        </el-input>
      </el-form-item>
      <el-form-item prop="code" v-if="captchaEnabled">
        <el-input
          v-model="loginForm.code"
          size="large"
          auto-complete="off"
          placeholder="验证码"
          style="width: 63%"
          @keyup.enter="handleLogin"
        >
          <template #prefix><svg-icon icon-class="validCode" class="el-input__icon input-icon" /></template>
        </el-input>
        <div class="login-code">
          <img :src="codeUrl" @click="getCode" class="login-code-img"/>
        </div>
      </el-form-item>
      <el-checkbox v-model="loginForm.rememberMe" style="margin:0px 0px 25px 0px;">记住账号</el-checkbox>
      <el-form-item style="width:100%;">
        <el-button
          :loading="loading"
          size="large"
          type="primary"
          style="width:100%;"
          @click.prevent="handleLogin"
        >
          <span v-if="!loading">登 录</span>
          <span v-else>登 录 中...</span>
        </el-button>
        <div style="float: right;" v-if="register">
          <router-link class="link-type" :to="'/register'">立即注册</router-link>
        </div>
      </el-form-item>
      <div class="workbench-links">
        <router-link to="/courier-workbench" class="link-type">配送员登录 →</router-link>
        <router-link to="/warehouse-partner" class="link-type">前置仓合作方登录 →</router-link>
      </div>
    </el-form>
    <!--  底部  -->
    <div class="el-login-footer">
      <span>{{ footerContent }}</span>
    </div>
  </div>
</template>

<script setup>
import { getCodeImg } from "@/api/login"
import Cookies from "js-cookie"
import useUserStore from '@/store/modules/user'
import defaultSettings from '@/settings'
import { checkAdminUpdate } from '@/utils/adminUpdate'

const title = import.meta.env.VITE_APP_TITLE
const footerContent = defaultSettings.footerContent
const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
const { proxy } = getCurrentInstance()

const loginForm = ref({
  username: "",
  password: "",
  rememberMe: false,
  code: "",
  uuid: ""
})

const loginRules = {
  username: [{ required: true, trigger: "blur", message: "请输入您的账号" }],
  password: [{ required: true, trigger: "blur", message: "请输入您的密码" }],
  code: [{ required: true, trigger: "change", message: "请输入验证码" }]
}

const codeUrl = ref("")
const loading = ref(false)
// 验证码开关
const captchaEnabled = ref(true)
// 注册开关
const register = ref(false)
const captchaRefreshing = ref(false)
let captchaExpiresAt = 0, captchaTimer, captchaSequence = 0, disposed = false
function refreshExpiredCaptcha() {
  if (!document.hidden && !loading.value && captchaEnabled.value && captchaExpiresAt && Date.now() >= captchaExpiresAt) getCode()
}
onMounted(() => { captchaTimer = setInterval(refreshExpiredCaptcha, 15000); document.addEventListener('visibilitychange', refreshExpiredCaptcha) })
onBeforeUnmount(() => { disposed = true; captchaSequence++; clearInterval(captchaTimer); document.removeEventListener('visibilitychange', refreshExpiredCaptcha) })

function handleLogin() {
  if (loading.value || captchaRefreshing.value) return
  if (captchaEnabled.value && (!loginForm.value.uuid || !captchaExpiresAt || Date.now() >= captchaExpiresAt)) { getCode(); proxy.$modal.msgWarning('验证码已过期，已刷新，请重新填写'); return }
  proxy.$refs.loginRef.validate(valid => {
    if (valid) {
      loading.value = true
      // 只记住账号；同时清理旧版本可恢复的密码 Cookie。
      Cookies.remove("password")
      if (loginForm.value.rememberMe) {
        Cookies.set("username", loginForm.value.username, { expires: 30 })
        Cookies.set("rememberMe", loginForm.value.rememberMe, { expires: 30 })
      } else {
        // 否则移除
        Cookies.remove("username")
        Cookies.remove("rememberMe")
      }
      // 调用action的登录方法
      userStore.login(loginForm.value).then(() => {
        const { redirect, expired, ...extraQuery } = route.query
        const internalPath = typeof redirect === 'string' && /^\/(?!\/)[^\\\t\r\n]*$/.test(redirect)
        const target = router.resolve(internalPath ? redirect : '/')
        router.push({ path: target.path, query: { ...extraQuery, ...target.query }, hash: target.hash }).then(() => checkAdminUpdate())
      }).catch(() => {
        loading.value = false
        // 重新获取验证码
        if (captchaEnabled.value) {
          getCode()
        }
      })
    }
  })
}

function getCode() {
  if (captchaRefreshing.value || loading.value) return
  captchaRefreshing.value = true
  const sequence = ++captchaSequence
  return getCodeImg().then(res => {
    if (disposed || sequence !== captchaSequence) return
    captchaEnabled.value = res.captchaEnabled === undefined ? true : res.captchaEnabled
    if (captchaEnabled.value) {
      codeUrl.value = "data:image/gif;base64," + res.img
      loginForm.value.uuid = res.uuid
      loginForm.value.code = ''
      captchaExpiresAt = Date.now() + Math.max(10, (Number(res.expiresIn) || 120) - 5) * 1000
    }
  }).catch(() => { loginForm.value.uuid = ''; captchaExpiresAt = Date.now() + 15000 }).finally(() => { captchaRefreshing.value = false })
}

function getCookie() {
  const username = Cookies.get("username")
  Cookies.remove("password")
  const rememberMe = Cookies.get("rememberMe")
  loginForm.value = {
    ...loginForm.value,
    username: username === undefined ? loginForm.value.username : username,
    password: "",
    rememberMe: rememberMe === "true"
  }
}

getCode()
getCookie()
</script>

<style lang='scss' scoped>
.login {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  background-image: url("../assets/images/login-background.jpg");
  background-size: cover;
}
.title {
  margin: 0px auto 30px auto;
  text-align: center;
  color: #707070;
}

.workbench-links { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; padding-bottom: 14px; }
.login-form {
  border-radius: 6px;
  background: #ffffff;
  width: 400px;
  padding: 25px 25px 5px 25px;
  z-index: 1;
  .el-input {
    height: 40px;
    input {
      height: 40px;
    }
  }
  .input-icon {
    height: 39px;
    width: 14px;
    margin-left: 0px;
  }
}
.login-tip {
  font-size: 13px;
  text-align: center;
  color: #bfbfbf;
}
.login-code {
  width: 33%;
  height: 40px;
  float: right;
  img {
    cursor: pointer;
    vertical-align: middle;
  }
}
.el-login-footer {
  height: 40px;
  line-height: 40px;
  position: fixed;
  bottom: 0;
  width: 100%;
  text-align: center;
  color: #fff;
  font-family: Arial;
  font-size: 12px;
  letter-spacing: 1px;
}
.login-code-img {
  height: 40px;
  padding-left: 12px;
}
</style>
