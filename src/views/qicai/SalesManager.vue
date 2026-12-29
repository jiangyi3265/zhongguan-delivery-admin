<template>
  <div class="sales-manager" v-loading="loading">
    <p>销售员使用独立账号登录后台，只能审核本人名下的 B 端注册申请。客户注册时填写审核码即可自动归属，审核码可设为销售员手机号，也可由管理员分配。</p>
    <el-button type="primary" @click="edit()">新增销售员</el-button>
    <el-table :data="rows" empty-text="暂无销售员，请先创建独立账号" style="margin-top:20px">
      <el-table-column prop="name" label="姓名" min-width="110" /><el-table-column prop="username" label="登录账号" min-width="130" />
      <el-table-column prop="customerCount" label="名下客户" width="100" />
      <el-table-column label="审核码" min-width="245"><template #default="{ row }"><el-input :model-value="row.inviteCode" readonly :aria-label="row.name + '的邀请码'" /></template></el-table-column>
      <el-table-column label="状态" width="90"><template #default="{ row }">{{ row.status === '0' ? '启用' : '停用' }}</template></el-table-column>
      <el-table-column label="操作" width="80"><template #default="{ row }"><el-button link type="primary" @click="edit(row)">编辑</el-button></template></el-table-column>
    </el-table>
    <section v-if="form" class="sales-editor">
      <h3>{{ form.id ? '编辑销售员' : '新增销售员' }}</h3>
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item label="姓名" required><el-input v-model="form.name" maxlength="30" /></el-form-item>
        <el-form-item label="登录账号" required><el-input v-model="form.username" :disabled="!!form.id" maxlength="20" placeholder="4至20位字母、数字或下划线，以字母开头" /></el-form-item>
        <el-form-item :label="form.id ? '重置密码（留空保持原密码）' : '登录密码'" :required="!form.id"><el-input v-model="form.password" type="password" show-password maxlength="20" autocomplete="new-password" placeholder="8至20位" /></el-form-item>
        <el-form-item label="审核码（可填写销售员手机号）"><el-input v-model="form.inviteCode" maxlength="32" placeholder="11位手机号；新增时留空自动生成" /><small>审核码用于客户归属，客户仍需审核通过。修改后旧码失效，已归属客户不变。</small></el-form-item>
        <el-form-item label="状态"><el-switch v-model="form.status" active-value="0" inactive-value="1" active-text="启用" inactive-text="停用" /></el-form-item>
        <el-button type="primary" native-type="submit" :loading="saving">保存销售员</el-button><el-button :disabled="saving" @click="form = null">取消</el-button>
      </el-form>
    </section>
  </div>
</template>
<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import * as api from '@/api/qicai'
const emit = defineEmits(['changed'])
const rows = ref([]), form = ref(null), loading = ref(false), saving = ref(false)
let revision = 0
function edit(row) { form.value = row ? { ...row, password: '' } : { name: '', username: '', password: '', status: '0' } }
async function load() { const current = ++revision; loading.value = true; try { const response = await api.listSales(); if (current === revision) rows.value = response.data || [] } catch (error) { if (!error.qicaiHandled) ElMessage.error(error.message) } finally { if (current === revision) loading.value = false } }
async function save() {
  if (saving.value) return
  const data = { ...form.value, inviteCode: form.value.inviteCode?.trim() || undefined }
  if (data.inviteCode && !/^(1[3-9][0-9]{9}|[a-f0-9]{32})$/.test(data.inviteCode)) return ElMessage.warning('审核码请填写11位手机号或原有32位邀请码')
  if (!data.name?.trim() || (!data.id && !/^[A-Za-z][A-Za-z0-9_]{3,19}$/.test(data.username)) || ((!data.id || data.password) && (data.password.length < 8 || data.password.length > 20))) return ElMessage.warning('请填写姓名、有效账号及8至20位密码')
  saving.value = true
  try { if (data.id) await api.updateSales(data.id, data); else await api.createSales(data); form.value = null; ElMessage.success('销售员已保存'); await load(); emit('changed') } catch (error) { if (!error.qicaiHandled) ElMessage.error(error.message) } finally { saving.value = false }
}
onMounted(load); onBeforeUnmount(() => revision++)
</script>
<style scoped>.sales-manager > p{line-height:1.7;color:#62665c;max-width:75ch;margin:0 0 20px}.sales-editor{margin-top:24px;padding-top:16px;border-top:1px solid #dedbd2;max-width:480px}</style>
