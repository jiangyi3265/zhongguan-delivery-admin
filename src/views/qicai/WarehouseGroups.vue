<template>
  <div v-if="!enabled"><slot :rows="rows" /></div>
  <section v-else class="districts">
    <GroupDirectory v-if="!selected" :groups="groups" title="区县" unit="仓"
      :empty="filter ? '没有匹配的区县或仓点' : '暂无前置仓'" @open="selected = $event.name">
      <el-input v-model="query" clearable :prefix-icon="Search" :placeholder="mode === 'accounts' ? '搜索区县、前置仓或账号' : '搜索区县、仓点名称或地址'" />
    </GroupDirectory>
    <template v-else>
      <div class="breadcrumb">
        <el-button link type="primary" :icon="ArrowLeft" @click="selected = null">返回区县</el-button>
        <strong>{{ selected }}</strong>
        <span>{{ current.length }} 个仓点 · {{ summary(current) }}</span>
        <el-input v-model="query" clearable :prefix-icon="Search" :placeholder="mode === 'accounts' ? '搜索前置仓或账号' : '搜索仓点名称或地址'" />
      </div>
      <slot :rows="current" />
    </template>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { Search, ArrowLeft } from '@element-plus/icons-vue'
import GroupDirectory from './GroupDirectory.vue'
import { groupWarehouses } from './warehouseDistrict'
import { money } from './commissionFormat'

const props = defineProps({
  rows: { type: Array, default: () => [] }, mode: String, enabled: { type: Boolean, default: true }
})
const selected = defineModel({ type: String, default: null })
const query = defineModel('query', { type: String, default: '' })
const filter = computed(() => query.value.trim().toLowerCase())
function summary(rows) {
  const count = fn => rows.filter(fn).length
  const sum = field => rows.reduce((s,row) => s + Number(row[field] || 0),0)
  const amount = field => money(rows.reduce((s,row) => s + Math.round(Number(row[field] || 0)*100),0)/100)
  switch (props.mode) {
    case 'accounts': return '已开通 ' + count(row=>row.username) + ' · 已启用 ' + count(row=>row.enabled)
    case 'sales': return sum('total') + ' 笔订单 · ' + amount('salesAmount')
    case 'orders': return sum('total') + ' 笔订单 · 待发货 ' + sum('pendingShipment') + ' · 已完成 ' + sum('completed')
    case 'commissions': return sum('orderCount') + ' 笔订单 · ' + amount('amount')
    default: return '启用 ' + count(row=>row.status==='ACTIVE') + ' · 停用 ' + count(row=>row.status==='INACTIVE')
  }
}
const groups = computed(() => groupWarehouses(props.rows).map(group => {
  const rows = group.rows.filter(row => [group.name,row.name,row.address,row.reference,row.username]
    .join(' ').toLowerCase().includes(filter.value))
  return { ...group, rows, total: rows.length, summary: summary(rows) }
}).filter(group=>group.total))
const current = computed(() => groups.value.find(g=>g.name===selected.value)?.rows || [])
</script>

<style scoped>
.districts { min-width: 0; margin-top: 16px; }
.breadcrumb { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 14px; }
.breadcrumb strong { font-size: 17px; overflow-wrap: anywhere; }
.breadcrumb span { color: #617365; font-size: 13px; }
.el-input { width: min(100%, 280px); margin-left: auto; }
@media(max-width: 600px) { .el-input { width: 100%; } }
</style>
