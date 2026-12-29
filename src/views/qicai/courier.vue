<template>
  <main class="courier-portal">
    <header><div><p class="eyebrow">中关数字产业 · 配送服务</p><h1>配送员工作台</h1></div><el-button v-if="token" :disabled="busy" @click="logout">退出登录</el-button><router-link v-else to="/login">管理员登录</router-link></header>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon class="alert" />
    <section v-if="!token" class="login-panel">
      <h2>登录查看我的配送任务</h2><p>使用管理员在“配送员管理”中设置的手机号和密码。</p>
      <el-form label-position="top" @submit.prevent="login">
        <el-form-item label="手机号"><el-input v-model="phone" inputmode="tel" maxlength="11" autocomplete="username" /></el-form-item>
        <el-form-item label="密码"><el-input v-model="password" type="password" maxlength="32" show-password autocomplete="current-password" /></el-form-item>
        <el-checkbox v-model="accepted">我已阅读并同意</el-checkbox><el-button link type="primary" @click="policy = 'terms'">用户服务协议</el-button><el-button link type="primary" @click="policy = 'privacy'">隐私政策</el-button>
        <el-button type="primary" size="large" native-type="submit" :loading="busy" class="login-button">登录配送工作台</el-button>
      </el-form>
    </section>
    <template v-else>
      <section class="task-heading"><div><h2>{{ profile.name || '配送员' }}，当前有 {{ summary.assigned || 0 }} 个待取货任务</h2><p>每 20 秒检查新任务；仅显示分配给您的订单。</p></div><el-button :loading="loading" @click="load">刷新任务</el-button></section>
      <section v-if="notices.length" class="notices" aria-label="配送通知"><h3>任务通知</h3><div v-for="notice in notices" :key="notice.id" class="notice"><div><strong>{{ notice.title }}</strong><p>{{ notice.content }}</p></div><el-button :disabled="busy" @click="readNotice(notice)">知道了</el-button></div></section>
      <el-tabs v-model="status" @tab-change="changeFilter"><el-tab-pane label="全部" name="" /><el-tab-pane v-for="(label, key) in labels" :key="key" :label="label" :name="key" /></el-tabs>
      <section class="task-list" v-loading="loading">
        <el-empty v-if="!rows.length && !loading" description="暂无任务，管理员指派后会在这里显示" />
        <article v-for="row in rows" :key="row.id" class="task-row">
          <div>
            <el-tag>{{ labels[row.status] || row.status }}</el-tag>
            <h3>{{ row.deliveryAddress }}</h3>
            <p>{{ row.contactName }} · <a :href="'tel:' + row.contactPhone">{{ row.contactPhone }}</a></p>
            <TaskProducts :items="row.items" />
            <p v-if="row.pickupCode">客户提货码：<strong>{{ row.pickupCode }}</strong><span v-if="!row.pickupCodeValid">（已失效）</span></p>
            <p>订单 {{ row.orderNo }} · {{ row.deliveryWindow || '配送时间待确认' }}</p>
          </div>
          <el-button type="primary" :disabled="busy" @click="openTask(row.id)">查看任务</el-button>
        </article>
      </section>
      <el-pagination v-if="total > 20" v-model:current-page="pageNum" :total="total" :page-size="20" layout="prev, pager, next" @current-change="load" />
    </template>
    <el-drawer v-model="drawer" title="配送任务" size="min(620px, 100%)" :before-close="closeTask">
      <template v-if="task">
        <el-tag>{{ labels[task.status] }}</el-tag><h2>{{ task.deliveryAddress }}</h2><p>{{ task.contactName }} · <a :href="'tel:' + task.contactPhone">{{ task.contactPhone }}</a></p>
        <p>取货仓库：{{ task.warehouseName }}<br />{{ task.warehouseAddress }}</p><p v-if="task.forwardWarehouse">收货前置仓：{{ task.forwardWarehouse.name }}</p><p>订单：{{ task.orderNo }}</p><p v-if="task.pickupCode">客户提货码：<strong>{{ task.pickupCode }}</strong><span v-if="!task.pickupCodeValid">（已失效）</span></p>
        <TaskProducts :items="task.items" />
        <template v-if="['ASSIGNED', 'IN_DELIVERY'].includes(task.status)">
          <h3>{{ task.status === 'ASSIGNED' ? '取货照片' : '送达照片' }}</h3><p>上传 1 至 3 张现场照片，每张不超过 5MB。送达凭证提交成功后自动完成订单，送达满 30 天自动清理。</p>
          <el-upload v-model:file-list="photos" accept="image/jpeg,image/png,image/gif,image/bmp" :auto-upload="false" :limit="3" :disabled="busy" list-type="picture" :on-exceed="tooMany"><el-button :disabled="busy">选择现场照片</el-button></el-upload>
          <el-form v-if="task.status === 'IN_DELIVERY'" label-position="top" class="signature"><el-form-item label="签收人姓名"><el-input v-model="signedName" maxlength="60" :disabled="busy" /></el-form-item><el-checkbox v-model="confirmed" :disabled="busy">收货人已确认货物数量和包装</el-checkbox></el-form>
        </template>
        <el-input v-if="task.status !== 'DELIVERED'" v-model="note" type="textarea" maxlength="255" show-word-limit placeholder="交付备注；上报异常时请说明原因" :disabled="busy" class="note-input" />
        <div class="task-actions">
          <el-button v-if="task.status === 'ASSIGNED'" type="primary" :loading="busy" @click="transition('PICKED_UP')">上传并确认取货</el-button>
          <el-button v-if="task.status === 'PICKED_UP'" type="primary" :loading="busy" @click="transition('IN_DELIVERY')">开始配送</el-button>
          <el-button v-if="task.status === 'IN_DELIVERY'" type="primary" :loading="busy" @click="transition('DELIVERED')">上传并确认送达</el-button>
          <el-button v-if="['ASSIGNED', 'PICKED_UP', 'IN_DELIVERY'].includes(task.status)" :disabled="busy" @click="transition('EXCEPTION')">上报异常</el-button>
          <el-button v-if="task.status === 'EXCEPTION'" type="primary" :loading="busy" @click="resume">异常已解决，恢复配送</el-button>
        </div>
        <p v-if="task.proofsPurgedAt" class="retention-note">送达已满 30 天，照片、签收姓名及配送明细已自动清理。</p><p v-else-if="task.status === 'DELIVERED'">已成功送达，订单自动完成。凭证将保留至送达后 30 天。</p>
        <div v-if="proofImages.length" class="proof-images"><el-image v-for="url in proofImages" :key="url" :src="url" :preview-src-list="proofImages" preview-teleported fit="cover" /></div>
        <h3 v-if="task.events?.length">配送记录</h3><p v-for="event in task.events || []" :key="event.id">{{ labels[event.status] || event.status }} · {{ labels[event.note] || event.note }}</p>
      </template>
    </el-drawer>
    <el-drawer :model-value="!!policy" :title="legalDocuments[policy]?.title" size="min(650px, 100%)" @close="policy = ''"><section v-for="section in legalDocuments[policy]?.sections || []" :key="section[0]"><h3>{{ section[0] }}</h3><p class="policy-copy">{{ section[1] }}</p></section></el-drawer>
  </main>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { legalDocuments } from '@/utils/courier-legal-documents'
import TaskProducts from './TaskProducts.vue'
const key = 'qc_courier_portal_session'
const token = ref(sessionStorage.getItem(key) || ''), phone = ref(''), password = ref(''), accepted = ref(false), policy = ref('')
const profile = ref({}), rows = ref([]), summary = ref({}), notices = ref([]), total = ref(0), status = ref(''), pageNum = ref(1)
const busy = ref(false), loading = ref(false), error = ref(''), drawer = ref(false), task = ref(null), photos = ref([]), signedName = ref(''), confirmed = ref(false), note = ref(''), proofImages = ref([])
const labels = { ASSIGNED: '待取货', PICKED_UP: '已取货', IN_DELIVERY: '配送中', EXCEPTION: '异常', DELIVERED: '已送达' }
let revision = 0, listRevision = 0, detailRevision = 0, timer
const client = axios.create({ baseURL: (import.meta.env.VITE_APP_BASE_API || '') + '/qicai/mobile', timeout: 30000 })
function clearProofs() { proofImages.value.forEach(url => URL.revokeObjectURL(url)); proofImages.value = [] }
function clearSession() { revision++; listRevision++; detailRevision++; token.value = ''; sessionStorage.removeItem(key); profile.value = {}; rows.value = []; notices.value = []; task.value = null; drawer.value = false; photos.value = []; clearProofs() }
async function request(url, options = {}) {
  const current = revision, expected = token.value
  try {
    const response = await client({ url, ...options, headers: { 'Content-Type': options.data instanceof FormData ? undefined : 'application/json', 'X-Qicai-Token': expected, 'X-Qicai-Privacy-Accepted': '1', 'X-Qicai-Privacy-Version': '2026-10-27.1' } })
    if (current !== revision || expected !== token.value) throw new Error('登录已变化，请重试')
    if (response.data.code !== 200) throw new Error(response.data.msg || '操作未成功')
    return response.data.data
  } catch (cause) {
    if (current === revision && cause.response?.status === 401) clearSession()
    throw new Error(cause.response?.data?.msg || cause.message || '连接失败，请重试')
  }
}
async function login() {
  if (busy.value) return
  if (!accepted.value) return ElMessage.warning('请先阅读并同意用户服务协议和隐私政策')
  if (!/^1[3-9]\d{9}$/.test(phone.value.trim()) || !password.value) return ElMessage.warning('请填写正确的手机号和密码')
  busy.value = true; error.value = ''
  try { const data = await request('/courier/login', { method: 'post', data: { phone: phone.value.trim(), password: password.value } }); token.value = data.token; sessionStorage.setItem(key, data.token); profile.value = data.profile; password.value = ''; await load() } catch (cause) { error.value = cause.message } finally { busy.value = false }
}
async function load() {
  if (!token.value) return
  const current = ++listRevision; loading.value = true
  try {
    const [data, messages, account] = await Promise.all([request('/courier/tasks', { params: { status: status.value || undefined, pageNum: pageNum.value, pageSize: 20 } }), request('/notices', { params: { unread: true, pageNum: 1, pageSize: 5 } }), request('/courier/availability')])
    if (current !== listRevision) return
    rows.value = data.rows || []; total.value = data.total; summary.value = data.summary || {}; notices.value = messages.rows || []; profile.value = account; error.value = ''
  } catch (cause) { if (current === listRevision || !token.value) error.value = cause.message } finally { if (current === listRevision || !token.value) loading.value = false }
}
function changeFilter() { pageNum.value = 1; load() }
async function readNotice(notice) { try { await request(`/notices/${notice.id}/read`, { method: 'post' }); await load() } catch (cause) { error.value = cause.message } }
async function openTask(id) {
  const current = ++detailRevision
  try {
    const result = await request(`/courier/tasks/${id}`)
    if (current !== detailRevision) return
    clearProofs(); task.value = result; photos.value = []; signedName.value = result.contactName || ''; confirmed.value = false; note.value = ''; drawer.value = true
    for (const file of [...(result.pickupProofUrls || []), ...(result.deliveryProofUrls || [])]) {
      if (!/^\/profile\/(qicai-proof|upload)\/[\w/.-]+$/.test(file) || file.includes('..')) continue
      const response = await axios.get((import.meta.env.VITE_APP_BASE_API || '') + file, { responseType: 'blob', headers: { 'X-Qicai-Token': token.value } })
      if (current !== detailRevision) return
      proofImages.value.push(URL.createObjectURL(response.data))
    }
  } catch (cause) { if (current === detailRevision) { error.value = cause.message; ElMessage.error(cause.message) } }
}
function closeTask(done) { if (busy.value) return; detailRevision++; clearProofs(); photos.value = []; task.value = null; done() }
function tooMany() { ElMessage.warning('最多选择3张照片') }
async function transition(next) {
  if (busy.value || !task.value) return
  if (['PICKED_UP', 'DELIVERED'].includes(next) && (!photos.value.length || photos.value.some(file => !file.raw || file.raw.size > 5242880 || !['image/png', 'image/jpeg', 'image/gif', 'image/bmp'].includes(file.raw.type)))) return ElMessage.warning('请选择1至3张有效照片，每张不超过5MB')
  if (next === 'DELIVERED' && (!signedName.value.trim() || !confirmed.value)) return ElMessage.warning('请填写签收人并确认货物状态')
  if (next === 'EXCEPTION' && !note.value.trim()) return ElMessage.warning('请填写异常原因')
  const id = task.value.id; busy.value = true
  try {
    const data = { status: next, note: note.value.trim() || undefined }
    if (['PICKED_UP', 'DELIVERED'].includes(next)) {
      const files = []
      for (const photo of photos.value) { if (!photo.uploadedPath) { const form = new FormData(); form.append('file', photo.raw); photo.uploadedPath = (await request('/upload', { method: 'post', data: form })).fileName }; files.push(photo.uploadedPath) }
      data[next === 'DELIVERED' ? 'deliveryProofUrls' : 'pickupProofUrls'] = files
      if (next === 'DELIVERED') data.signedName = signedName.value.trim()
    }
    await request(`/courier/tasks/${id}/status`, { method: 'put', data }); ElMessage.success(next === 'DELIVERED' ? '送达成功，订单已自动完成' : '配送进度已更新'); await openTask(id); await load()
  } catch (cause) { error.value = cause.message; ElMessage.error(cause.message) } finally { busy.value = false }
}
async function resume() { if (busy.value || !task.value) return; busy.value = true; const id = task.value.id; try { await request(`/courier/tasks/${id}/resume`, { method: 'post', data: { version: task.value.version } }); await openTask(id); await load() } catch (cause) { error.value = cause.message } finally { busy.value = false } }
async function logout() { if (busy.value) return; busy.value = true; try { await request('/auth/session', { method: 'delete' }); clearSession(); error.value = ''; accepted.value = false } catch (cause) { error.value = cause.message } finally { busy.value = false } }
onMounted(() => { load(); timer = setInterval(() => { if (token.value && !loading.value && !busy.value && !document.hidden) load() }, 20000) })
onBeforeUnmount(() => { revision++; listRevision++; detailRevision++; clearInterval(timer); clearProofs() })
</script>

<style scoped>
.courier-portal{--ink:#283d32;max-width:1120px;margin:auto;padding:36px 28px;min-height:100vh;color:var(--ink);background:#faf9f5}.courier-portal header,.task-heading,.task-row,.notice{display:flex;align-items:center;justify-content:space-between;gap:24px}.eyebrow{font-size:12px;letter-spacing:.08em;color:#66766c;margin:0 0 8px}h1{font-size:30px;margin:0}h2{font-size:21px;margin:0 0 12px}h3{font-size:17px}p{color:#647167;line-height:1.65}a{color:#37634d}.task-row>div,.notice>div{min-width:0;overflow-wrap:anywhere}.task-row>.el-button,.notice>.el-button{flex-shrink:0}.login-panel{max-width:440px;margin:70px auto;padding:32px;border:1px solid #dce2da;border-radius:16px;background:#fefdf9}.login-panel p{margin-bottom:26px}.login-button{display:block;width:100%;margin:24px 0 0}.alert{margin:24px 0}.task-heading{margin:40px 0 24px}.notices{padding:8px 22px;background:#edf2e9;border-radius:12px;margin-bottom:28px}.notice{padding:14px 0;border-top:1px solid #d9e1d4}.notice p{margin:6px 0 0}.task-row{padding:26px 0;border-bottom:1px solid #dce2da}.task-row h3{margin:12px 0 6px}.task-row p{margin:5px 0}.task-actions{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}.task-actions .el-button{margin:0}.signature,.note-input{margin-top:22px}.proof-images{display:flex;gap:12px;flex-wrap:wrap}.proof-images .el-image{width:100px;height:100px;border-radius:8px}.policy-copy{line-height:1.8}.retention-note{padding:16px;background:#edf2e9;border-radius:8px}@media(max-width:600px){.courier-portal{padding:24px 16px}h1{font-size:25px}.login-panel{margin:38px auto;padding:24px 18px}.task-heading{align-items:flex-start}.task-heading h2{font-size:18px}.task-row{gap:12px}.task-row h3{font-size:16px}.courier-portal header{gap:12px}.notice{align-items:flex-start}.task-heading p{font-size:13px}}
.task-row > div { flex: 1; }
@media (max-width: 600px) {
  .task-row { display: block; }
  .task-row > .el-button { margin-top: 10px; width: 100%; height: 40px; }
}
</style>
