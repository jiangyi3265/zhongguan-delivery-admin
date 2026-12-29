import axios from 'axios'
import { ElNotification, ElMessage, ElLoading } from 'element-plus'
import { getToken } from '@/utils/auth'
import errorCode from '@/utils/errorCode'
import { tansParams, blobValidate } from '@/utils/ruoyi'
import cache from '@/plugins/cache'
import { saveAs } from 'file-saver'
import useUserStore from '@/store/modules/user'

let downloadLoadingInstance
// 是否显示重新登录
export let isRelogin = { show: false }
let expiredRedirectPending = false

axios.defaults.headers['Content-Type'] = 'application/json;charset=utf-8'
// 创建axios实例
const service = axios.create({
  // axios中请求配置有baseURL选项，表示请求URL公共部分
  baseURL: import.meta.env.VITE_APP_BASE_API,
  // 超时
  timeout: 10000
})

function sessionChanged() { const error = new Error('登录会话已变化，请重新进入页面'); error.qicaiSessionChanged = true; error.qicaiHandled = true; return error }
function stale(config) { return config?.qicaiSessionToken !== undefined && config.qicaiSessionToken !== (getToken() || '') }
function unauthorized(config, message) {
  const error = new Error('登录已过期，请重新登录')
  error.status = 401
  error.qicaiHandled = true
  if (config?.qicaiSessionToken === undefined) {
    error.message = message || '登录未成功，请重试'
    if (!config?.qicaiSilent) ElMessage.error(error.message)
    return Promise.reject(error)
  }
  error.qicaiAuthExpired = true
  // Clear locally: an expired token must not depend on a successful /logout.
  if (useUserStore().clearSession(config.qicaiSessionToken) && !expiredRedirectPending) {
    isRelogin.show = false
    expiredRedirectPending = true
    const path = location.pathname + location.search + location.hash
    const target = location.pathname === '/login' ? '/index' : path
    location.replace('/login?expired=1&redirect=' + encodeURIComponent(target))
  }
  return Promise.reject(error)
}
// request拦截器
service.interceptors.request.use(config => {
  // 是否需要设置 token
  const isToken = (config.headers || {}).isToken === false
  // 是否需要防止数据重复提交
  const isRepeatSubmit = (config.headers || {}).repeatSubmit === false
  // 间隔时间(ms)，小于此时间视为重复提交
  const interval = (config.headers || {}).interval || 1000
  const token = getToken() || ''
  if (!isToken && useUserStore().token !== undefined && (useUserStore().token || '') !== token) {
    ElMessage({ message: '登录账号已变化，请刷新页面后继续', type: 'warning' })
    return Promise.reject(sessionChanged())
  }
  if (config.expectedSessionToken !== undefined && config.expectedSessionToken !== token) return Promise.reject(sessionChanged())
  if (!isToken) { config.qicaiSessionToken = token; if (token) config.headers['Authorization'] = 'Bearer ' + token }
  // get请求映射params参数
  if (config.method === 'get' && config.params) {
    let url = config.url + '?' + tansParams(config.params)
    url = url.slice(0, -1)
    config.params = {}
    config.url = url
  }
  if (!isRepeatSubmit && (config.method === 'post' || config.method === 'put')) {
    const requestObj = {
      url: config.url,
      data: typeof config.data === 'object' ? JSON.stringify(config.data) : config.data,
      time: new Date().getTime()
    }
    const requestSize = Object.keys(JSON.stringify(requestObj)).length // 请求数据大小
    const limitSize = 5 * 1024 * 1024 // 限制存放数据5M
    if (requestSize >= limitSize) {
      console.warn(`[${config.url}]: ` + '请求数据大小超出允许的5M限制，无法进行防重复提交验证。')
      return config
    }
    const sessionObj = cache.session.getJSON('sessionObj')
    if (sessionObj === undefined || sessionObj === null || sessionObj === '') {
      cache.session.setJSON('sessionObj', requestObj)
    } else {
      const s_url = sessionObj.url                // 请求地址
      const s_data = sessionObj.data              // 请求数据
      const s_time = sessionObj.time              // 请求时间
      if (s_data === requestObj.data && requestObj.time - s_time < interval && s_url === requestObj.url) {
        const message = '数据正在处理，请勿重复提交'
        console.warn(`[${s_url}]: ` + message)
        return Promise.reject(new Error(message))
      } else {
        cache.session.setJSON('sessionObj', requestObj)
      }
    }
  }
  return config
}, error => {
    console.log(error)
    return Promise.reject(error)
})

// 响应拦截器
service.interceptors.response.use(res => {
    if (stale(res.config)) return Promise.reject(sessionChanged())
    // 未设置状态码则默认成功状态
    const code = res.data.code || 200
    // 获取错误信息
    const msg = errorCode[code] || res.data.msg || errorCode['default']
    // 二进制数据则直接返回
    if (res.request.responseType ===  'blob' || res.request.responseType ===  'arraybuffer') {
      return res.data
    }
    if (code === 401) {
      return unauthorized(res.config, res.data.msg)
    }
    if (code !== 200 && res.config.qicaiSilent) { const error = new Error(msg); error.status = code; return Promise.reject(error) }
    if (code === 500) {
      ElMessage({ message: msg, type: 'error' })
      return Promise.reject(new Error(msg))
    } else if (code === 601) {
      ElMessage({ message: msg, type: 'warning' })
      return Promise.reject(new Error(msg))
    } else if (code !== 200) {
      ElNotification.error({ title: msg })
      return Promise.reject('error')
    } else {
      return  Promise.resolve(res.data)
    }
  },
  error => {
    if (error.qicaiSessionChanged || stale(error.config)) return Promise.reject(sessionChanged())
    if (error.response?.status === 401) return unauthorized(error.config, error.response?.data?.msg)
    // A tab resuming after sleep can lose its first connection. Retry reads once;
    // never repeat an order, assignment, payment or other write automatically.
    const config = error.config
    if (config?.method === 'get' && config.url?.startsWith('/qicai/') && !config.qicaiReadRetried &&
        (error.code === 'ECONNABORTED' || error.code === 'ERR_NETWORK' || error.response?.status === 504)) {
      return service({ ...config, qicaiReadRetried: true, timeout: Math.max(config.timeout || 10000, 15000) })
    }
    console.log('err' + error)
    let { message } = error
    const detail = error.response?.data?.msg
    if (error.config?.url?.startsWith('/qicai/') && typeof detail === 'string' && detail.length <= 200) { message = detail; error.message = detail }
    if (message == "Network Error") {
      message = "后端接口连接异常"
    } else if (message.includes("timeout")) {
      message = "网络响应超时，请稍后重试；提交类操作请先刷新核对结果"
    } else if (message.includes("Request failed with status code")) {
      message = "系统接口" + message.slice(-3) + "异常"
    }
    if (!error.config?.qicaiSilent) ElMessage({ message: message, type: 'error', duration: 5 * 1000 })
    return Promise.reject(error)
  }
)

// 通用下载方法
export function download(url, params, filename, config) {
  downloadLoadingInstance = ElLoading.service({ text: "正在下载数据，请稍候", background: "rgba(0, 0, 0, 0.7)", })
  return service.post(url, params, {
    transformRequest: [(params) => { return tansParams(params) }],
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    responseType: 'blob',
    ...config
  }).then(async (data) => {
    const isBlob = blobValidate(data)
    if (isBlob) {
      const blob = new Blob([data])
      saveAs(blob, filename)
    } else {
      const resText = await data.text()
      const rspObj = JSON.parse(resText)
      const errMsg = errorCode[rspObj.code] || rspObj.msg || errorCode['default']
      ElMessage.error(errMsg)
    }
    downloadLoadingInstance.close()
  }).catch((r) => {
    console.error(r)
    ElMessage.error('下载文件出现错误，请联系管理员！')
    downloadLoadingInstance.close()
  })
}

export default service
