<template>
  <section v-loading="loading">
    <div class="tools">
      <el-button @click="load">刷新</el-button>
      <router-link to="/warehouse-partner" target="_blank" rel="noopener">打开合作方登录页 ↗</router-link>
    </div>
    <p>每个前置仓可开通一个合作方账号，用于查看本仓收款和分成。停用账号不会影响仓点接单，修改账号或密码后需重新登录。</p>
    <el-alert v-if="failed" type="error" title="账号列表加载失败，请刷新重试" :closable="false" />
    <WarehouseGroups :rows="rows" mode="accounts" v-slot="{ rows: warehouses }">
    <el-table :data="warehouses" empty-text="未找到前置仓">
      <el-table-column label="前置仓" min-width="200">
        <template #default="{ row }"><strong>{{ row.name }}</strong><small>{{ row.address }}</small></template>
      </el-table-column>
      <el-table-column label="登录账号" min-width="130"><template #default="{ row }">{{ row.username || '—' }}</template></el-table-column>
      <el-table-column label="账号状态" width="105">
        <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'">{{ !row.username ? '未开通' : row.enabled ? '已启用' : '已停用' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="操作" width="165" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" :disabled="saving" @click="edit(row)">{{ row.username ? '编辑 / 重置' : '开通账号' }}</el-button>
          <el-button v-if="row.username" link :type="row.enabled ? 'danger' : 'primary'" :disabled="saving" @click="toggle(row)">{{ row.enabled ? '停用' : '启用' }}</el-button>
        </template>
      </el-table-column>
    </el-table>
    </WarehouseGroups>
    <el-dialog v-model="visible" :title="selected?.username ? '编辑合作方账号' : '开通合作方账号'"
      width="min(440px, 94%)" :close-on-click-modal="false" :show-close="!saving" :close-on-press-escape="!saving" destroy-on-close @closed="password = ''">
      <h3>{{ selected?.name }}</h3><small>{{ selected?.address }}</small>
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item label="登录账号" required>
          <el-input v-model.trim="username" maxlength="32" autocomplete="off" placeholder="2至32位汉字、字母、数字、下划线或短横线" />
        </el-form-item>
        <el-form-item :label="needsPassword ? '设置密码' : '重置密码（不修改请留空）'" :required="needsPassword">
          <el-input v-model="password" type="password" show-password autocomplete="new-password" maxlength="32" placeholder="8至32位" />
        </el-form-item>
        <el-switch v-model="enabled" active-text="启用账号" />
        <p>该账号可查看此仓收款、历史及今后的客户姓名、联系方式、商品型号、数量和前置仓分成。</p>
        <footer><el-button :disabled="saving" @click="visible = false">取消</el-button><el-button native-type="submit" type="primary" :loading="saving">保存账号</el-button></footer>
      </el-form>
    </el-dialog>
  </section>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { listPartners, savePartner } from '@/api/qicai'
import WarehouseGroups from './WarehouseGroups.vue'

const rows = ref([]), loading = ref(false), failed = ref(false), saving = ref(false)
const visible = ref(false), selected = ref(null), username = ref(''), password = ref(''), enabled = ref(true)
const needsPassword = computed(() => !selected.value?.username || username.value.toLowerCase() !== selected.value.username)

async function load() {
  loading.value = true
  failed.value = false
  try { rows.value = (await listPartners()).data }
  catch { failed.value = true; rows.value = [] }
  finally { loading.value = false }
}
function edit(row) {
  selected.value = row
  username.value = row.username || ''
  password.value = ''
  enabled.value = !row.username || !!row.enabled
  visible.value = true
}
async function apply(row, body) {
  if (saving.value) return
  saving.value = true
  try {
    await savePartner(row.warehouseId, { version: row.version ?? -1, ...body })
    visible.value = false
    ElMessage.success(body.enabled ? '合作方账号已保存并启用' : '账号已停用，原登录已失效')
    await load()
  } catch (error) {
    if (error.response?.status === 409) {
      await load()
      // Close a stale edit after another admin changes the account. Keep the
      // form open for a duplicate username so it can be corrected in place.
      const latest = rows.value.find(item => item.warehouseId === row.warehouseId)
      if (!latest || latest.version !== row.version) visible.value = false
    }
  } finally { saving.value = false }
}
function save() {
  if (username.value.length < 2) return ElMessage.warning('请填写至少2位的登录账号')
  if ((needsPassword.value || password.value) && password.value.length < 8) return ElMessage.warning('请填写8至32位密码')
  const body = { username: username.value, enabled: enabled.value }
  if (password.value) body.password = password.value
  return apply(selected.value, body)
}
async function toggle(row) {
  const action = row.enabled ? '停用' : '启用'
  try {
    await ElMessageBox.confirm('确定' + action + '「' + row.name + '」的账号 ' + row.username + ' 吗？' +
      (row.enabled ? '该账号将无法继续查看数据。' : '可查看本仓收款、历史客户联系方式和分成。'), action + '合作方账号',
      { confirmButtonText: action, cancelButtonText: '取消' })
  } catch { return }
  await apply(row, { username: row.username, enabled: !row.enabled })
}
onMounted(load)
</script>

<style scoped>
.tools, footer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.tools a { margin-left: auto; color: #366643; }
footer { justify-content: flex-end; }
p, small { display: block; font-size: 13px; line-height: 1.7; color: #637167; }
h3 { margin: 0; }
.el-form { margin-top: 20px; }
</style>
