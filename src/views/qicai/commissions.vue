<template>
  <main class="commission-page">
    <header>
      <h1>分成统计</h1>
      <router-link to="/qicai/products">设置商品分成 →</router-link>
    </header>
    <el-tabs v-model="group" @tab-change="load">
      <el-tab-pane label="前置仓" name="warehouse" />
      <el-tab-pane label="配送员" name="courier" />
      <el-tab-pane label="合作方账号" name="partners" />
    </el-tabs>
    <PartnerAccounts v-if="group === 'partners'" />
    <section v-else>
      <div class="filters">
        <el-date-picker :model-value="range" type="daterange" value-format="YYYY-MM-DD" start-placeholder="开始日期"
          end-placeholder="结束日期" range-separator="至" unlink-panels @update:model-value="pickRange" />
        <el-button-group>
          <el-button v-for="(title, key) in presets" :key="key" :type="period === key ? 'primary' : 'default'" @click="select(key)">{{ title }}</el-button>
        </el-button-group>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
      <p>按北京时间统计已完成的个人订单，含起止当日。订送按送达时间，仓内现货按付款完成时间且只计前置仓分成。取消、退款和已删除的订单不计入。点“商品明细”核对各型号的单价和数量。</p>
      <el-alert v-if="failed" type="error" title="统计加载失败，请刷新重试" :closable="false" />
      <template v-if="report">
        <div class="sum"><span>全部{{ label }}分成合计</span><strong>{{ money(report.amount) }}</strong><span>{{ range?.length ? range.join(' 至 ') : '历史累计' }}</span></div>
        <el-alert v-if="report.unpriced" type="warning" :closable="false" title="部分商品尚未设置分成，合计只包含已设置的商品。" />
        <WarehouseGroups v-model="district" :enabled="group === 'warehouse'" :rows="report.rows" mode="commissions" v-slot="{ rows }">
        <el-table :data="rows" empty-text="该时段暂无已完成的个人订单">
          <el-table-column :label="label" min-width="200">
            <template #default="{ row }"><b>{{ row.name }}</b><small>{{ row.reference }}</small></template>
          </el-table-column>
          <el-table-column prop="orderCount" label="订单数" align="right" width="100" />
          <el-table-column prop="quantityLabel" label="销售数量" align="right" min-width="145" />
          <el-table-column label="分成合计" align="right" min-width="145">
            <template #default="{ row }"><strong>{{ money(row.amount) }}</strong><small v-if="row.unpriced">部分未设置</small></template>
          </el-table-column>
          <el-table-column label="操作" width="110" fixed="right" align="center">
            <template #default="{ row }"><el-button link type="primary" @click="open(row)">商品明细</el-button></template>
          </el-table-column>
        </el-table>
        </WarehouseGroups>
      </template>
      <div v-else-if="loading" v-loading="true" style="height:140px"></div>
    </section>
    <el-dialog v-model="visible" :title="selected?.name + ' · 商品明细'" width="min(920px, 96%)" destroy-on-close>
      <div v-if="detail" class="sum"><span>{{ range?.length ? range.join(' 至 ') : '历史累计' }}</span><strong>{{ money(detail.amount) }}</strong></div>
      <el-table v-loading="pending" :data="detail?.rows || []" empty-text="暂无商品明细">
        <el-table-column label="商品 / 型号" min-width="190">
          <template #default="{ row }">{{ row.productName }}<small>{{ row.sku }}</small></template>
        </el-table-column>
        <el-table-column label="销售数量" align="right" min-width="100"><template #default="{ row }">{{ row.quantity }} {{ row.unit }}</template></el-table-column>
        <el-table-column label="单位分成" align="right" min-width="135"><template #default="{ row }">{{ row.unitRate == null ? '未设置' : money(row.unitRate) + ' / ' + row.unit }}</template></el-table-column>
        <el-table-column label="分成金额" align="right" min-width="120"><template #default="{ row }">{{ row.unitRate == null ? '—' : money(row.amount) }}</template></el-table-column>
      </el-table>
      <p>同一商品的计价单位或分成单价有变化时，分别列出。</p>
    </el-dialog>
  </main>
</template>
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useLiveRefresh } from '@/utils/liveRefresh'
import { useRoute } from 'vue-router'
import { listCommissions } from '@/api/qicai'
import PartnerAccounts from './PartnerAccounts.vue'
import WarehouseGroups from './WarehouseGroups.vue'
import { money, beijingDate } from './commissionFormat'

const group = ref(useRoute().query.tab === 'partners' ? 'partners' : 'warehouse')
const district = ref(null)
const label = computed(() => group.value === 'warehouse' ? '前置仓' : '配送员')
const presets = { today: '今日', month: '本月', all: '历史累计' }
const range = ref(null), report = ref(null), loading = ref(false), failed = ref(false)
const detail = ref(null), selected = ref(null), visible = ref(false), pending = ref(false)
// A manual range stays fixed, even when it coincides with today or this month.
const period = ref('all')
let sequence = 0
function select(key) {
  period.value = key
  load()
}
function pickRange(value) {
  range.value = value
  period.value = value?.length ? 'custom' : 'all'
  load()
}
useLiveRefresh(() => {
  if (visible.value || group.value === 'partners') return
  return load(true)
}, 30000, loading)
function params() { return { group: group.value, start: range.value?.[0], end: range.value?.[1] } }
async function load(silent = false) {
  const current = ++sequence
  const background = silent === true
  if (!background) {
    visible.value = false
    report.value = null
    failed.value = false
  }
  if (group.value === 'partners') { loading.value = false; return }
  if (period.value !== 'custom') {
    const today = beijingDate()
    range.value = period.value === 'all' ? null : [period.value === 'today' ? today : today.slice(0,8) + '01', today]
  }
  if (!background) loading.value = true
  try {
    const res = await listCommissions(params(), background)
    if (current === sequence) { report.value = res.data; failed.value = false }
  } catch {
    if (current === sequence) { failed.value = true; report.value = null }
  } finally {
    if (current === sequence) loading.value = false
  }
}
async function open(row) {
  const current = ++sequence
  selected.value = row
  visible.value = true
  pending.value = true
  detail.value = null
  try {
    const res = await listCommissions({ ...params(), targetId: row.targetId })
    if (current === sequence) detail.value = res.data
  } catch {
    if (current === sequence) visible.value = false
  } finally {
    if (current === sequence) pending.value = false
  }
}
onMounted(() => load())
onBeforeUnmount(() => { ++sequence })
</script>
<style scoped>
.commission-page { padding: 28px; color: #283d32; }
header, .filters, .sum { display: flex; align-items: center; flex-wrap: wrap; gap: 14px; }
header { justify-content: space-between; }
h1 { margin: 0 0 8px; font-size: 26px; }
a { color: #366643; }
.filters { margin-top: 10px; }
.filters :deep(.el-date-editor) { max-width: 370px; width: 100%; flex: 0 1 370px; }
p, small { display: block; line-height: 1.7; font-size: 13px; color: #69766d; }
.sum { padding: 18px 20px; margin: 18px 0; background: #eff4ed; border-radius: 8px; }
.sum strong { font-size: 24px; font-variant-numeric: tabular-nums; }
.sum span:last-child { margin-left: auto; font-size: 14px; }
@media(max-width:600px) { .commission-page { padding: 16px; } .sum span:last-child { margin-left: 0; } }
</style>
