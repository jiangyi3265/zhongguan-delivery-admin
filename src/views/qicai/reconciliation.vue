<template>
  <div class="app-container reconciliation">
    <h2>资金对账</h2>
    <p class="muted">上传微信支付 ALL 交易账单，核对订单、退款和手续费。对账记录保留当时的本地状态，复查会生成新记录。</p>
    <el-form inline class="import-form" @submit.prevent>
      <el-form-item label="账单日期"><el-date-picker v-model="billDate" type="date" value-format="YYYY-MM-DD" placeholder="北京时间的账单日期" :disabled="busy" /></el-form-item>
      <el-form-item label="原始账单"><el-upload accept=".csv,text/csv" :show-file-list="false" :auto-upload="false" :on-change="selectFile" :disabled="busy"><el-button>选择 CSV</el-button></el-upload><span class="filename">{{ file?.name || '未选择文件' }}</span></el-form-item>
      <el-form-item><el-button type="primary" :loading="busy" :disabled="!billDate || !file" @click="importBill">导入并对账</el-button></el-form-item>
    </el-form>
    <p class="muted small">支持微信商户平台下载的 UTF-8 ALL 交易账单，最大 5MB、20000 笔。退款账单保留出账时状态，差异需核查；渠道净额为应结金额减退款及手续费。</p>
    <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
    <div class="section-heading"><h3>对账记录</h3><el-button :loading="loading" @click="load">刷新</el-button></div>
    <el-table v-loading="loading" :data="runs" empty-text="暂无对账记录，请先导入账单">
      <el-table-column prop="id" label="记录" width="80" />
      <el-table-column prop="billDate" label="账单日期" width="125" />
      <el-table-column prop="rowCount" label="核对笔数" width="100" />
      <el-table-column label="差异/待核查" width="125"><template #default="{ row }"><el-tag :type="row.differenceCount ? 'warning' : 'success'">{{ row.differenceCount }}</el-tag></template></el-table-column>
      <el-table-column label="订单金额"><template #default="{ row }">¥{{ money(row.orderAmount) }}</template></el-table-column>
      <el-table-column label="申请退款"><template #default="{ row }">¥{{ money(row.refundAmount) }}</template></el-table-column>
      <el-table-column label="手续费"><template #default="{ row }">¥{{ money(row.feeAmount) }}</template></el-table-column>
      <el-table-column label="渠道净额"><template #default="{ row }">¥{{ money(row.netAmount) }}</template></el-table-column>
      <el-table-column label="操作" width="100"><template #default="{ row }"><el-button link type="primary" @click="open(row)">查看明细</el-button></template></el-table-column>
    </el-table>
    <el-pagination v-model:current-page="pageNum" :page-size="20" :total="total" layout="total, prev, pager, next" @current-change="load" />
    <section v-if="selected.id" class="details" aria-label="对账明细">
      <div class="section-heading"><h3>{{ selected.billDate }} · 对账记录 {{ selected.id }}</h3><div><el-button :loading="busy" @click="rerun">按当前状态重新对账</el-button><el-button :loading="exporting" @click="download">导出明细</el-button></div></div>
      <p class="muted">本次快照：{{ selected.createdAt }}。订单 ¥{{ money(selected.orderAmount) }}，申请退款 ¥{{ money(selected.refundAmount) }}，净额 ¥{{ money(selected.netAmount) }}。</p>
      <el-radio-group v-model="outcome" @change="filterItems"><el-radio-button value="">全部</el-radio-button><el-radio-button value="DIFFERENCE">差异</el-radio-button><el-radio-button value="REVIEW">待核查</el-radio-button><el-radio-button value="MATCH">一致</el-radio-button></el-radio-group>
      <el-table v-loading="detailLoading" :data="items" empty-text="此筛选下没有记录">
        <el-table-column label="类型" width="80"><template #default="{ row }">{{ row.kind === 'PAYMENT' ? '支付' : '退款' }}</template></el-table-column>
        <el-table-column prop="tradeNo" label="商户订单号" min-width="200" show-overflow-tooltip />
        <el-table-column prop="refundNo" label="商户退款单号" min-width="160" show-overflow-tooltip />
        <el-table-column label="本地金额" width="120"><template #default="{ row }">{{ amount(row.localAmount) }}</template></el-table-column>
        <el-table-column label="账单金额" width="120"><template #default="{ row }">{{ amount(row.billAmount) }}</template></el-table-column>
        <el-table-column label="手续费" width="110"><template #default="{ row }">{{ amount(row.feeAmount) }}</template></el-table-column>
        <el-table-column label="结果" width="100"><template #default="{ row }"><el-tag :type="row.outcome === 'MATCH' ? 'success' : row.outcome === 'REVIEW' ? 'info' : 'warning'">{{ labels[row.outcome] }}</el-tag></template></el-table-column>
        <el-table-column prop="message" label="核对说明" min-width="260" />
      </el-table>
      <el-pagination v-model:current-page="itemPage" :page-size="20" :total="itemTotal" layout="total, prev, pager, next" @current-change="loadItems" />
    </section>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { saveAs } from 'file-saver'
import useUserStore from '@/store/modules/user'
import { getToken } from '@/utils/auth'
import * as api from '@/api/qicai'
import { formatReconciliationMoney } from '@/utils/qicai-money'
const billDate = ref(''), file = ref(null), busy = ref(false), exporting = ref(false), error = ref('')
const runs = ref([]), total = ref(0), pageNum = ref(1), loading = ref(false), selected = ref({})
const items = ref([]), itemTotal = ref(0), itemPage = ref(1), outcome = ref(''), detailLoading = ref(false)
const labels = { MATCH: '一致', DIFFERENCE: '差异', REVIEW: '待核查' }
let sequence = 0, detailSequence = 0, disposed = false
watch(() => useUserStore().token, () => { sequence++; detailSequence++; runs.value = []; selected.value = {}; items.value = []; total.value = 0; itemTotal.value = 0; error.value = '' })
const money = formatReconciliationMoney
const amount = (value) => value == null ? '—' : `¥${money(value)}`
const fail = (cause) => { if (!cause?.qicaiSessionChanged && !disposed) error.value = cause.message || '请求失败，请重试' }
function selectFile(upload) { if (upload.raw.size > 5 * 1024 * 1024 || !/\.csv$/i.test(upload.raw.name)) return ElMessage.warning('请选择5MB以内的CSV文件'); file.value = upload.raw }
async function load() { const current = ++sequence; loading.value = true; error.value = ''; try { const r = await api.listReconciliation({ pageNum: pageNum.value, pageSize: 20 }); if (current === sequence && !disposed) { runs.value = r.data.rows; total.value = r.data.total } } catch (e) { fail(e) } finally { if (current === sequence) loading.value = false } }
async function open(row) { selected.value = row; outcome.value = ''; itemPage.value = 1; await loadItems() }
async function loadItems() { const current = ++detailSequence; const id = selected.value.id; if (!id) return; detailLoading.value = true; items.value = []; try { const r = await api.listReconciliationItems(id, { outcome: outcome.value, pageNum: itemPage.value, pageSize: 20 }); if (current === detailSequence && !disposed) { items.value = r.data.rows; itemTotal.value = r.data.total } } catch (e) { fail(e) } finally { if (current === detailSequence) detailLoading.value = false } }
async function filterItems() { itemPage.value = 1; await loadItems() }
async function execute(action) { if (busy.value) return; busy.value = true; error.value = ''; try { const token = getToken(); const r = await action(); if (disposed || token !== getToken()) return; pageNum.value = 1; await load(); await open(r.data); ElMessage.success('对账记录已保存') } catch (e) { fail(e) } finally { busy.value = false } }
async function importBill() { if (file.value && billDate.value) await execute(() => api.importReconciliation(file.value, billDate.value)) }
async function rerun() { await execute(() => api.rerunReconciliation(selected.value.billId)) }
async function download() { if (exporting.value) return; exporting.value = true; try { const id = selected.value.id; const blob = await api.exportReconciliation(id); if (disposed) return; if (blob.type.includes('json')) { const body = JSON.parse(await blob.text()); throw new Error(body.msg || '导出失败') } saveAs(blob, `对账-${id}.csv`) } catch (e) { fail(e) } finally { exporting.value = false } }
onMounted(load)
onBeforeUnmount(() => { disposed = true; sequence++; detailSequence++ })
</script>

<style scoped>
.reconciliation h2 { margin-top: 0; }.muted { color: #606266; line-height: 1.7; }.small { font-size: 13px; }.import-form { margin-top: 24px; }.filename { display: inline-block; max-width: 200px; overflow: hidden; text-overflow: ellipsis; margin-left: 12px; }.section-heading { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }.details { margin-top:32px; padding-top:20px; border-top:1px solid #dcdfe6; }.el-pagination { margin-top:18px; justify-content:flex-end; }.el-radio-group { margin-bottom:16px; }
</style>
