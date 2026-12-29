<template>
  <main class="partner">
    <header>
      <div><p>中关数字产业 · 前置仓合作方</p><h1>{{ token ? '本仓收款与分成' : '合作方登录' }}</h1></div>
      <el-button v-if="token" @click="logout">退出登录</el-button>
      <router-link v-else to="/login">返回登录页</router-link>
    </header>
    <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
    <el-form v-if="!token" label-position="top" class="sign-in" @submit.prevent="login">
      <el-form-item label="合作方账号">
        <el-input v-model.trim="username" maxlength="32" autocomplete="username" placeholder="请输入管理员为本仓开通的账号" />
      </el-form-item>
      <el-form-item label="登录密码">
        <el-input v-model="password" type="password" maxlength="32" autocomplete="current-password" show-password />
      </el-form-item>
      <el-button type="primary" size="large" native-type="submit" :loading="busy">登录查看收款与分成</el-button>
      <p>账号和密码由管理员设置。请妥善保管客户信息，仅用于本仓业务核对。</p>
    </el-form>
    <section v-else>
      <StockReceipts :key="token" :fetch-rows="stockList" @expired="sessionExpired" @changed="load(true)" />
      <div class="controls">
        <el-radio-group v-model="period" aria-label="统计时段" @change="firstPage">
          <el-radio-button value="today">当日</el-radio-button>
          <el-radio-button value="month">按月</el-radio-button>
          <el-radio-button value="all">历史累计</el-radio-button>
        </el-radio-group>
        <el-date-picker v-if="period === 'month'" v-model="month" type="month" format="YYYY 年 MM 月"
          value-format="YYYY-MM" :clearable="false" :editable="false" style="width:160px" @change="firstPage" />
        <el-button :loading="loading" @click="load()">刷新</el-button>
      </div>
      <div v-loading="loading" class="report">
        <div class="amount">
          <span>{{ period === 'today' ? '当日' : period === 'month' ? month : '历史累计' }} · 分成合计</span>
          <strong>{{ report ? money(report.amount) : '—' }}</strong>
        </div>
        <p>本仓分成按北京时间统计，订送按送达时间，现货按付款完成时间。未设置提成的商品暂不计入合计。</p>
        <table v-if="report">
          <thead><tr><th>客户<small>联系方式</small></th><th>商品<small>型号</small></th><th>销售数量<small>单位提成</small></th><th>提成金额</th></tr></thead>
          <tbody>
            <tr v-for="(row, index) in report.rows" :key="index">
              <td>{{ row.customer }}<small><a :href="'tel:' + row.phone">{{ row.phone }}</a></small></td>
              <td>{{ row.productName }}<small>{{ row.sku }}</small></td>
              <td>{{ row.quantity }} {{ row.unit }}<small>{{ row.unitRate == null ? '未设置' : money(row.unitRate) + ' / ' + row.unit }}</small></td>
              <td><strong>{{ row.unitRate == null ? '—' : money(row.amount) }}</strong></td>
            </tr>
            <tr v-if="!report.rows.length"><td colspan="4" class="empty">该时段暂无已完成的商品</td></tr>
          </tbody>
        </table>
        <el-pagination v-if="report && report.total > 20" v-model:current-page="page" :total="report.total" :page-size="20"
          :pager-count="5" layout="prev, pager, next" @current-change="load()" />
      </div>
    </section>
  </main>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import { useSessionKeepAlive } from '@/utils/sessionKeepAlive'
import StockReceipts from './StockReceipts.vue'
import { money, beijingDate } from './commissionFormat'

const client = axios.create({ baseURL: (import.meta.env.VITE_APP_BASE_API || '') + '/qicai/partner', timeout: 15000 })
const key = 'qc_partner_session'
const token = ref(sessionStorage.getItem(key) || ''), username = ref(''), password = ref('')
const period = ref('today'), month = ref(beijingDate().slice(0, 7)), page = ref(1)
const report = ref(null), error = ref(''), busy = ref(false), loading = ref(false)
let revision = 0, timer
function headers() { return { 'X-Warehouse-Session': token.value } }
useSessionKeepAlive(
  () => token.value,
  session => client.get('/session', { headers: { 'X-Warehouse-Session': session } }),
  sessionExpired
)
async function stockList(params) {
  const result = await client.get('/stock-receipts', { params, headers:headers() })
  return result.data.data
}
function sessionExpired(message) {
  clear()
  error.value = message || '登录已失效，请重新登录'
}
function clear() {
  revision++
  token.value = ''
  password.value = ''
  username.value = ''
  sessionStorage.removeItem(key)
  report.value = null
  period.value = 'today'
  month.value = beijingDate().slice(0, 7)
  page.value = 1
  loading.value = false
  error.value = ''
}
async function login() {
  if (busy.value) return
  if (!username.value || !password.value) { error.value = '请填写账号和密码'; return }
  const current = ++revision
  busy.value = true
  error.value = ''
  try {
    const res = await client.post('/login', { username: username.value, password: password.value })
    if (current !== revision) return
    if (!res.data?.data?.token) { error.value = '登录未成功，请重试'; return }
    password.value = ''
    token.value = res.data.data.token
    sessionStorage.setItem(key, token.value)
    await load()
  } catch (e) {
    if (current === revision) error.value = e.response?.data?.msg || '登录失败，请检查网络后重试'
  } finally { busy.value = false }
}
async function load(silent = false) {
  if (!token.value) return
  if (!navigator.onLine) return offline()
  const current = ++revision
  if (!silent) { report.value = null; loading.value = true }
  try {
    const res = await client.get('/commissions', { headers: headers(),
      params: { period: period.value, month: period.value === 'month' ? month.value : undefined, page: page.value } })
    if (current !== revision) return
    if (res.data.code !== 200) throw new Error()
    if (page.value > 1 && !res.data.data.rows.length) { firstPage(); return }
    report.value = res.data.data
    error.value = ''
  } catch (e) {
    if (current !== revision) return
    report.value = null
    if (e.response?.status === 401) clear()
    error.value = e.response?.data?.msg || '分成数据加载失败，请刷新重试'
  } finally { if (current === revision) loading.value = false }
}
function firstPage() { page.value = 1; load() }
function logout() {
  const session = headers()
  clear()
  client.delete('/session', { headers: session }).catch(() => {})
}
function refresh() { if (token.value && !loading.value && !document.hidden) load(true) }
function offline() {
  if (!token.value) return
  revision++
  loading.value = false
  report.value = null
  error.value = '网络已断开，恢复连接后会自动重新核对本仓数据。'
}
function visibility() {
  if (document.hidden) {
    revision++
    loading.value = false
    report.value = null
  } else refresh()
}
onMounted(() => {
  load()
  timer = setInterval(refresh, 30000)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('offline', offline)
  window.addEventListener('online', refresh)
})
onBeforeUnmount(() => {
  revision++
  clearInterval(timer)
  document.removeEventListener('visibilitychange', visibility)
  window.removeEventListener('offline', offline)
  window.removeEventListener('online', refresh)
})
</script>

<style scoped>
.partner { max-width: 1050px; min-height: 100vh; margin: auto; padding: 38px 28px; color: #243d2e; background: #fafaf6; --el-color-primary: #395e47; }
header, .controls, .amount { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
header { margin-bottom: 28px; }
h1 { font-size: 28px; margin: 0; }
p, small { font-size: 13px; margin: 6px 0; color: #5f7065; line-height: 1.65; }
small { display: block; font-weight: 400; }
a { color: #306346; }
.sign-in { max-width: 410px; padding: 26px; margin: 60px auto; border: 1px solid #dce3da; border-radius: 14px; background: white; }
.sign-in .el-button { width: 100%; margin: 10px 0; }
.controls { flex-wrap: wrap; justify-content: flex-start; margin-bottom: 16px; }
.controls .el-button { margin-left: auto; }
.report { min-height: 200px; }
.amount { padding: 20px; color: white; background: #355841; border-radius: 10px; margin: 16px 0 10px; flex-wrap: wrap; }
.amount strong { font-size: 26px; }
table { table-layout: fixed; width: 100%; border-collapse: collapse; margin: 18px 0; font-variant-numeric: tabular-nums; }
th, td { text-align: left; vertical-align: top; padding: 15px 10px; overflow-wrap: anywhere; border-bottom: 1px solid #dce3da; font-size: 15px; line-height: 1.5; }
th { background: #ecf1e9; }
th:nth-child(2) { width: 38%; }
th:nth-child(n+3), td:nth-child(n+3) { text-align: right; }
.empty { padding: 38px 0; text-align: center; }
@media(max-width:600px) {
  .partner { padding: 20px 12px; }
  h1 { font-size: 23px; }
  .sign-in { margin: 30px auto; padding: 18px; }
  .amount { padding: 15px; }
  .amount strong { font-size: 22px; }
  th, td { padding: 11px 3px; font-size: 13px; }
  th:first-child { width: 27%; }
  th:nth-child(2) { width: 29%; }
  th:nth-child(3) { width: 23%; }
  small { font-size: 12px; }
}
</style>
