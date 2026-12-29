<template>
  <section class="counter">
    <div class="counter-head">
      <div class="counter-title">
        <h2>仓内现货收款</h2>
        <span v-if="report" class="amount-badge">共 {{ report.total }} 笔</span>
        <small role="status">{{ status }}</small>
      </div>
      <el-button size="small" @click="reload">刷新</el-button>
    </div>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <template v-else-if="report">
      <div class="receipt-list" v-if="report.rows.length">
        <article class="ticket" v-for="row in report.rows" :key="row.id">
          <div>
            <b>{{ row.warehouseName }}</b>
            <small>手机尾号 {{ row.phoneTail }} · {{ formatTime(row.paidAt) }}</small>
            <small>订单 {{ row.orderNo }}</small>
          </div>
          <div class="goods">
            <div v-for="item in row.items" :key="item.sku">
              {{ item.name }} · {{ item.sku }} <b>× {{ item.quantity }} {{ item.unit }}</b>
            </div>
          </div>
          <div class="paid">
            <strong>{{ money(row.amount) }}</strong>
            <small :class="{ settled: row.paymentStatus === 'PAID' }">{{ row.paymentStatus === 'PAID' ? '现场提货已付款' : '现场提货 · 无需付款' }}</small>
          </div>
          <div class="share">
            本单分成 <b>{{ money(row.commission) }}</b>
            <small v-if="row.unpriced" class="unpriced">{{ row.unpriced }} 件未设分成</small>
          </div>
        </article>
      </div>
      <p class="empty" v-else>暂无现货收款</p>
      <el-pagination v-if="report.total > 10" v-model:current-page="page" :page-size="10" :total="Number(report.total)"
        :pager-count="5" layout="prev, pager, next" @current-change="reload" />
    </template>
  </section>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount, onActivated, onDeactivated } from 'vue'
import { ElMessage } from 'element-plus'
import { money } from './commissionFormat'

const props = defineProps({ fetchRows: { type: Function, required: true } })
const emit = defineEmits(['expired', 'changed'])
const page = ref(1), report = ref(null)
const updated = ref(''), error = ref('')
const status = computed(() => error.value ? '更新中断' : updated.value ? '每 3 秒更新 · ' + updated.value : '正在核对付款…')
const formatTime = t => t ? new Date(Number(t)).toLocaleString('zh-CN', { timeZone:'Asia/Shanghai', hour12:false }) : ''
let generation = 0, active = false, timer, previous = null
function first() { page.value = 1; reload() }
function reload() { report.value = null; refresh() }
function stop() {
  active = false
  generation++
  clearTimeout(timer)
  report.value = null
  updated.value = ''
}
function expired(e) {
  if ((e.response?.status || e.status) !== 401) return false
  stop()
  emit('expired', e.response?.data?.msg || e.message)
  return true
}
async function refresh() {
  if (!active || document.hidden) return
  if (!navigator.onLine) return offline()
  clearTimeout(timer)
  const n = ++generation
  try {
    const result = await props.fetchRows({ page: page.value, state: 'ALL' })
    if (n !== generation) return
    if (!Array.isArray(result?.rows)) throw new Error()
    if (!result.rows.length && page.value > 1) { first(); return }
    const added = previous && (result.total > previous.total || result.latestId > previous.latestId)
    if (added && page.value > 1) { first(); return }
    if (added) {
      const current = result.rows[0]
      if (current?.paymentStatus === 'PAID' && current.id !== previous.firstId) {
        ElMessage.success('现场提货已付款 · ' + current.warehouseName + ' · ' + money(current.amount))
      }
    }
    if (previous && (added || result.total !== previous.total)) emit('changed')
    previous = { total: result.total, latestId: result.latestId, firstId: result.rows[0]?.id }
    report.value = result
    updated.value = new Date().toLocaleTimeString('zh-CN', { timeZone:'Asia/Shanghai', hour12:false })
    error.value = ''
  } catch (e) {
    if (n !== generation || expired(e)) return
    report.value = null
    error.value = '暂时无法核对收款，请勿交货。网络恢复后将自动刷新。'
  } finally {
    if (n === generation && active) timer = setTimeout(refresh, 3000)
  }
}
function start() { if (!active) { active = true; refresh() } }
function offline() {
  if (!active) return
  stop()
  active = true
  error.value = '网络已断开，暂时无法核对收款，请勿交货。'
}
function visibility() {
  if (!active) return
  if (document.hidden) { stop(); active = true }
  else refresh()
}
onMounted(() => {
  start()
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('offline', offline)
  window.addEventListener('online', refresh)
})
onActivated(start)
onDeactivated(stop)
onBeforeUnmount(() => {
  stop()
  document.removeEventListener('visibilitychange', visibility)
  window.removeEventListener('offline', offline)
  window.removeEventListener('online', refresh)
})
defineExpose({ reload })
</script>

<style scoped>
.counter { margin-bottom:22px;padding:18px 20px;border:1px solid #d9e6df;border-radius:12px;background:#fff;color:#253c36; }
.counter-head,.counter-title { display:flex;align-items:center;flex-wrap:wrap;gap:10px; }
.counter-head { justify-content:space-between; }
.counter h2 { margin:0;font-size:18px;line-height:28px; }
.counter small { display:block;color:#65736f;line-height:1.65;font-size:12px; }
.amount-badge { padding:3px 9px;border-radius:6px;font-size:13px;background:#edf2ef; }
.counter .unpriced { color:#905209; }
.receipt-list { max-height:330px;overflow:auto;margin-top:12px; }
.ticket { display:grid;grid-template-columns:minmax(160px,1.2fr) minmax(145px,1.6fr) minmax(110px,.65fr) minmax(120px,.72fr);gap:14px;align-items:center;padding:14px 0;border-top:1px solid #e5ebe8;font-size:14px;line-height:1.7;overflow-wrap:anywhere; }
.paid strong { font-size:19px;color:#166447;font-variant-numeric:tabular-nums; }
.counter .settled { font-weight:600;color:#166447; }
.share b { color:#274b40;white-space:nowrap;font-variant-numeric:tabular-nums; }
.goods b { color:#234839;white-space:nowrap; }
.counter .empty { margin:14px 0 0;color:#6b7673;font-size:14px; }
@media(max-width:900px) {
  .counter { padding:14px; }
  .counter-head { flex-wrap:nowrap;align-items:flex-start; }
  .counter-title { row-gap:0; }
  .counter-title small { width:100%; }
  .ticket { grid-template-columns:minmax(0,1fr) auto;gap:8px; }
  .goods { grid-row:2;grid-column:1 / -1; }
  .share { grid-column:1 / -1; }
}
</style>
