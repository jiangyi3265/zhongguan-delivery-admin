<template>
  <div class="app-container">
    <div class="heading"><div><h2>订单消息</h2><p>订单支付、配送和退款进度。已读状态只对当前管理员生效。</p></div><div><el-button :loading="loading" @click="load">刷新</el-button><el-button :disabled="!throughId || reading" @click="readAll">全部已读</el-button></div></div>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-checkbox v-model="unreadOnly" @change="filter">只看未读</el-checkbox>
    <el-table v-loading="loading" :data="rows" empty-text="暂无订单消息" @row-click="open">
      <el-table-column label="状态" width="90"><template #default="{ row }"><el-tag :type="row.readAt ? 'info' : 'warning'">{{ row.readAt ? '已读' : '未读' }}</el-tag></template></el-table-column>
      <el-table-column prop="title" label="消息" min-width="180" /><el-table-column prop="content" label="内容" min-width="320" />
      <el-table-column prop="createdAt" label="时间" width="190" /><el-table-column label="操作" width="120"><template #default="{ row }"><el-button link type="primary" :disabled="reading" @click.stop="open(row)">查看订单</el-button></template></el-table-column>
    </el-table>
    <el-pagination v-model:current-page="pageNum" :page-size="20" :total="total" layout="total, prev, pager, next" @current-change="load" />
  </div>
</template>
<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { getToken } from '@/utils/auth'
import useUserStore from '@/store/modules/user'
import * as api from '@/api/qicai'
const router = useRouter(), rows = ref([]), total = ref(0), pageNum = ref(1), unreadOnly = ref(false), loading = ref(false), reading = ref(false), error = ref(''), throughId = ref(0)
let sequence = 0, disposed = false, timer
watch(() => useUserStore().token, () => { sequence++; rows.value = []; total.value = 0; throughId.value = 0; error.value = '' })
async function load() { const current = ++sequence; loading.value = true; error.value = ''; try { const response = await api.listNotices({ pageNum: pageNum.value, pageSize: 20, unread: unreadOnly.value }); if (current !== sequence || disposed) return; rows.value = response.data.rows; total.value = response.data.total; throughId.value = Math.max(0, ...rows.value.map(row => row.id)) } catch (e) { if (!disposed && current === sequence && !e.qicaiSessionChanged) error.value = e.message || '消息加载失败，请重试' } finally { if (current === sequence) loading.value = false } }
function filter() { pageNum.value = 1; load() }
function changed() { window.dispatchEvent(new Event('qicai-notices-read')) }
async function open(row) { if (reading.value) return; const token = getToken(); reading.value = true; try { await api.readNotice(row.id); if (disposed || token !== getToken()) return; changed(); await router.push({ path: '/qicai/orders', query: { orderId: row.orderId } }) } catch (e) { if (!disposed && !e.qicaiSessionChanged) error.value = e.message || '操作失败' } finally { reading.value = false } }
async function readAll() { if (reading.value || !throughId.value) return; reading.value = true; try { await api.readAllNotices(throughId.value); if (disposed) return; changed(); await load() } catch (e) { if (!disposed && !e.qicaiSessionChanged) error.value = e.message || '操作失败' } finally { reading.value = false } }
onMounted(() => { load(); timer = setInterval(() => { if (!document.hidden && pageNum.value === 1 && !reading.value && !loading.value) load() }, 15000) })
onBeforeUnmount(() => { disposed = true; sequence++; clearInterval(timer) })
</script>
<style scoped>.heading { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; }.heading h2 { margin-top:0; }.heading p { color:#606266; line-height:1.7; }.el-checkbox { margin:16px 0; }.el-pagination { margin-top:20px; justify-content:flex-end; }</style>
