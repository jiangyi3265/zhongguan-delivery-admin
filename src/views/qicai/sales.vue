<template>
  <main class="sales-page" v-loading="loading">
    <header><h1>我的客户审核</h1><p>仅显示归属本人、等待审核的 B 端注册申请。</p></header>
    <template v-if="isAdmin"><p>管理员可在客户与审核中处理全部客户申请、分配客户归属和管理销售员。</p><el-button type="primary" @click="$router.push('/qicai/customers')">前往客户与审核</el-button></template>
    <template v-else>
      <div class="sales-invite"><label for="sales-invite">我的审核码</label><el-input id="sales-invite" v-model="inviteCode" maxlength="32" :disabled="busy" placeholder="填写11位手机号" /><el-button :loading="busy" @click="saveCode">保存手机号审核码</el-button><span>客户在企业注册时填写此审核码，申请将归属到你名下。修改不影响已归属的客户。</span></div>
      <div class="sales-toolbar"><el-input v-model="keyword" clearable placeholder="企业名称或联系人" @keyup.enter="search" /><el-button type="primary" @click="search">查询</el-button><el-button @click="load">刷新</el-button></div>
      <el-table :data="rows" empty-text="暂无待审核的客户申请">
        <el-table-column prop="companyName" label="企业名称" min-width="190" /><el-table-column prop="contactName" label="联系人" min-width="100" /><el-table-column prop="phone" label="联系电话" min-width="135" />
        <el-table-column prop="taxId" label="纳税识别码" min-width="180" /><el-table-column prop="address" label="企业地址" min-width="200" show-overflow-tooltip />
        <el-table-column label="申请时间" min-width="170"><template #default="{ row }">{{ String(row.createdAt).replace('T', ' ') }}</template></el-table-column>
        <el-table-column label="操作" width="115" fixed="right"><template #default="{ row }"><el-button link type="success" :disabled="busy" @click="approve(row)">审核通过</el-button></template></el-table-column>
      </el-table>
      <pagination v-show="total > 0" :total="total" v-model:page="pageNum" v-model:limit="pageSize" @pagination="load" />
    </template>
  </main>
</template>
<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import useUserStore from '@/store/modules/user'
import { mySalesCustomers, approveSalesCustomer, updateMySalesCode } from '@/api/qicai'
const isAdmin = computed(() => useUserStore().roles.includes('admin'))
const rows = ref([]), inviteCode = ref(''), keyword = ref(''), pageNum = ref(1), pageSize = ref(20), total = ref(0), loading = ref(false), busy = ref(false)
let revision = 0
const inviteVersion = ref(-1)
async function saveCode() {
  if (busy.value || loading.value) return
  if (!/^1[3-9]\d{9}$/.test(inviteCode.value.trim())) return ElMessage.warning('请填写11位手机号作为审核码')
  busy.value = true
  try { await updateMySalesCode({ inviteCode: inviteCode.value.trim(), version: inviteVersion.value }); ElMessage.success('审核码已更新'); await load() }
  catch (error) { if (!error.qicaiHandled) ElMessage.error(error.message) }
  finally { busy.value = false }
}
async function load() { if (isAdmin.value) return; const current = ++revision; loading.value = true; try { const response = await mySalesCustomers({ keyword: keyword.value, pageNum: pageNum.value, pageSize: pageSize.value }); if (current === revision) { rows.value = response.data.rows; total.value = response.data.total; inviteCode.value = response.data.inviteCode; inviteVersion.value = response.data.inviteVersion } } catch (error) { if (!error.qicaiHandled) ElMessage.error(error.message) } finally { if (current === revision) loading.value = false } }
function search() { pageNum.value = 1; load() }
async function approve(row) {
  if (busy.value) return
  busy.value = true
  try { await ElMessageBox.confirm(`确认通过“${row.companyName}”的注册申请？通过后该客户可以使用B端商品及价格下单。`, '审核客户注册', { confirmButtonText: '审核通过', cancelButtonText: '取消', type: 'warning' }); await approveSalesCustomer(row.id, row.version); ElMessage.success('注册申请已通过'); await load() }
  catch (error) { if (error !== 'cancel' && error !== 'close') { if (!error.qicaiHandled) ElMessage.error(error.message); await load() } } finally { busy.value = false }
}
onMounted(load); onBeforeUnmount(() => revision++)
</script>
<style scoped>.sales-page{padding:28px;background:#fbfaf6;min-height:calc(100vh - 84px)}h1{font-size:26px;margin:0 0 10px}header p,.sales-invite span{color:#62665c;line-height:1.6}.sales-invite{margin:24px 0;max-width:700px;display:grid;gap:10px}.sales-invite .el-input{max-width:370px}.sales-toolbar{display:flex;gap:12px;margin:24px 0}.sales-toolbar>.el-input{max-width:300px}@media(max-width:600px){.sales-page{padding:18px}.sales-toolbar{flex-wrap:wrap}}</style>
