<template>
  <div class="warehouse-manager">
    <div v-show="!editing">
      <div class="warehouse-actions">
        <el-button type="primary" :disabled="saving" @click="edit()">新增前置仓</el-button>
        <el-button :loading="loading" @click="load">刷新</el-button>
      </div>
      <p v-if="loadError" role="alert">{{ loadError }}</p>
      <WarehouseGroups v-model="district" :key="listVersion" v-loading="loading" :rows="points" mode="manage" v-slot="{ rows }">
        <el-table :data="rows" empty-text="暂无匹配仓点" class="warehouse-list" @row-click="edit">
          <el-table-column label="仓点名称 / 地址" min-width="190">
            <template #default="{ row }"><strong>{{ row.name }}</strong><div class="hint">{{ row.address }}</div></template>
          </el-table-column>
          <el-table-column label="营业时间" prop="openingHours" min-width="130" />
          <el-table-column label="状态" width="92">
            <template #default="{ row }"><el-tag :type="row.status === 'ACTIVE' ? 'success' : 'info'">{{ row.status === 'ACTIVE' ? '已启用' : '已停用' }}</el-tag></template>
          </el-table-column>
          <el-table-column label="操作" width="68" fixed="right">
            <template #default="{ row }"><el-button link type="primary" @click.stop="edit(row)">编辑</el-button></template>
          </el-table-column>
        </el-table>
      </WarehouseGroups>
    </div>
    <el-form v-if="editing" class="warehouse-form" label-position="top" :disabled="saving" @submit.prevent="save">
      <el-button link type="primary" @click="back">← {{ district ? '返回仓点' : '返回区县' }}</el-button>
      <h2>{{ form.id ? '编辑前置仓' : '新增前置仓' }}</h2>
      <el-alert v-if="conflict" title="仓点已被修改，请刷新列表并重新选择仓点后保存。当前输入已保留。" type="warning" :closable="false" />
      <el-form-item label="仓点名称" required><el-input v-model="form.name" maxlength="80" placeholder="例如：城南收货仓" /></el-form-item>
      <el-form-item label="详细地址" required><el-input v-model="form.address" maxlength="255" placeholder="城市、街道、门牌号及取货位置" /></el-form-item>
      <el-form-item label="所属区县">
        <el-autocomplete v-model="form.district" :fetch-suggestions="suggestDistricts" clearable maxlength="40"
          :placeholder="detected ? '自动识别为' + detected : '例如：成华区'" />
        <div class="hint district-hint">留空时{{ detected ? '按地址或名称归入「' + detected + '」' : '归入「未分区」' }}。手动填写可调整分组，不影响配送地址。</div>
      </el-form-item>
      <section class="coordinate-import" aria-label="高德坐标回填">
        <div class="coordinate-import-heading"><strong>用高德查找商家位置</strong><el-link :href="AMAP_PICKER_URL" target="_blank" rel="noopener noreferrer" type="primary">打开高德坐标拾取器 ↗</el-link></div>
        <p class="hint">在高德搜索商家或地址，点选实际位置并复制坐标，再粘贴到下方。顺序为经度、纬度。</p>
        <div class="coordinate-import-controls"><el-input v-model="coordinateText" aria-label="高德经纬度" placeholder="粘贴高德坐标，例如 104.100000,30.670000" maxlength="100" clearable @input="coordinateError = ''" @keydown.enter.prevent="applyCoordinates" /><el-button :disabled="!coordinateText.trim()" @click="applyCoordinates">填入经纬度</el-button></div>
        <p v-if="coordinateError" class="coordinate-error" role="alert">{{ coordinateError }}</p>
        <p class="hint">高德仅显示两位小数时，请先登录并完成开发者认证，再复制精确坐标。填入后仍需点击“保存仓点”。</p>
      </section>
      <p class="hint">也可在下方地图中缩放并点击实际仓点，或手动填写高德、微信地图坐标。详细地址需填写，并与选点核对一致。</p>
      <div ref="mapElement" class="warehouse-map" aria-label="前置仓位置地图"></div>
      <div v-if="mapState !== 'ready'" class="map-status" role="status" aria-live="polite"><span>{{ mapState === 'loading' ? '正在加载地图…' : '地图加载失败，已填写的仓点信息仍保留。可以重试，也可以用高德查坐标后回填。' }}</span><el-button v-if="mapState === 'error'" :disabled="saving" @click="initMap">重新加载地图</el-button></div>
      <div class="coordinate-fields"><el-form-item label="纬度（GCJ-02）" required><el-input-number v-model="form.latitude" :precision="7" :step="0.0000001" :min="-90" :max="90" :controls="false" @change="showPosition" /></el-form-item><el-form-item label="经度（GCJ-02）" required><el-input-number v-model="form.longitude" :precision="7" :step="0.0000001" :min="-180" :max="180" :controls="false" @change="showPosition" /></el-form-item><el-button :disabled="!validPosition" @click="showPosition">定位到坐标</el-button></div>
      <el-form-item label="营业时间"><el-input v-model="form.openingHours" maxlength="120" placeholder="例如：周一至周日 09:00–18:00" /></el-form-item>
      <div class="coordinate-fields"><el-form-item label="显示顺序"><el-input-number v-model="form.sortOrder" :min="0" :max="9999" :precision="0" /></el-form-item><el-form-item label="仓点状态"><el-select v-model="form.status" style="width:180px"><el-option label="启用，可供个人下单选择" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select></el-form-item></div>
      <p class="hint">保存后小程序重新进入下单页即可读取。停用或修改仓点不改变已提交订单的收货地点。</p>
      <el-button type="primary" native-type="submit" :loading="saving" :disabled="conflict">保存仓点</el-button>
    </el-form>
  </div>
</template>
<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { createWarehouseMap } from '@/utils/warehouseMap'
import { AMAP_PICKER_URL, parseAmapCoordinates } from '@/utils/warehouseCoordinates'
import * as api from '@/api/qicai'
import WarehouseGroups from './WarehouseGroups.vue'
import { detectDistrict, districtOf, unassigned } from './warehouseDistrict'
const emit = defineEmits(['changed'])
const district = ref(null), editing = ref(false), listVersion = ref(0)
const empty = () => ({ district: '', name: '', address: '', latitude: undefined, longitude: undefined, openingHours: '', sortOrder: 0, status: 'INACTIVE', coordinateSystem: 'GCJ-02' })
const form = reactive(empty()), points = ref([]), loading = ref(false), saving = ref(false), conflict = ref(false), loadError = ref(''), mapState = ref('loading'), mapElement = ref(null)
const validPosition = computed(() => Number.isFinite(form.latitude) && Number.isFinite(form.longitude))
const coordinateText = ref(''), coordinateError = ref('')
let alive = true, readSequence = 0, map, observer
const detected = computed(() => detectDistrict(form))
function suggestDistricts(text, done) {
  const labels = [...new Set(points.value.map(districtOf))]
  done(labels.filter(name => name !== unassigned && name.includes(text.trim())).map(value => ({ value })))
}
async function edit(point) {
  if (saving.value) return
  conflict.value = false
  coordinateText.value = ''
  coordinateError.value = ''
  Object.keys(form).forEach(key => delete form[key])
  Object.assign(form, empty(), point || {})
  form.district = point ? point.district || '' : (district.value === unassigned ? '' : district.value || '')
  editing.value = true
  await nextTick()
  if (!alive || !mapElement.value) return
  initMap()
  observer = new ResizeObserver(() => map?.resize())
  observer.observe(mapElement.value)
}
function back() {
  observer?.disconnect()
  map?.destroy()
  map = null
  editing.value = false
  if (conflict.value) load()
}
function applyCoordinates() {
  if (saving.value) return
  coordinateError.value = ''
  try {
    const position = parseAmapCoordinates(coordinateText.value)
    Object.assign(form, position)
    showPosition()
    ElMessage.success('经纬度已填入，请核对地址后保存仓点')
  } catch (error) { coordinateError.value = error.message }
}
function showPosition() { map?.showPosition(validPosition.value ? { latitude: form.latitude, longitude: form.longitude } : null) }
function initMap() {
  map?.destroy(); map = null; mapState.value = 'loading'
  try {
    map = createWarehouseMap(mapElement.value, {
      position: validPosition.value ? { latitude: form.latitude, longitude: form.longitude } : null,
      onState: state => { if (alive) mapState.value = state },
      onSelect: value => { if (!saving.value && alive) { Object.assign(form, value); showPosition() } }
    })
  } catch { mapState.value = 'error' }
}
async function load() { const sequence = ++readSequence; loading.value = true; loadError.value = ''; try { const response = await api.listForwardWarehouses(); if (alive && sequence === readSequence) points.value = response.data } catch (e) { if (alive) loadError.value = e.message || '仓点加载失败，请重试' } finally { if (alive && sequence === readSequence) loading.value = false } }
async function save() {
  if (saving.value || conflict.value) return
  if (!form.name.trim() || !form.address.trim() || !validPosition.value) return ElMessage.warning('请填写仓点名称、详细地址并选择地图位置')
  saving.value = true
  try {
    const response = form.id ? await api.updateForwardWarehouse(form.id, { ...form }) : await api.createForwardWarehouse({ ...form })
    if (!alive) return
    const updated = response.data
    district.value = districtOf(updated)
    listVersion.value++
    ElMessage.success('仓点已保存')
    back()
    emit('changed')
    await load()
  }
  catch (e) { if (alive && e?.response?.status === 409) conflict.value = true; if (!e?.qicaiHandled && alive) ElMessage.error(e.message || '保存失败，请重试') }
  finally { if (alive) saving.value = false }
}
onMounted(load)
onBeforeUnmount(() => { alive = false; readSequence++; observer?.disconnect(); map?.destroy(); map = null })
</script>
<style scoped>
.coordinate-import { padding:16px; margin:16px 0; border:1px solid #e4ddd4; border-radius:8px; background:#faf7f1; }
.coordinate-import-heading,.coordinate-import-controls { display:flex; align-items:center; gap:12px; }
.coordinate-import-heading { flex-wrap:wrap; justify-content:space-between; }
.coordinate-import-controls .el-input { flex:1; min-width:0; }
.coordinate-import .hint { margin:10px 0 0; }
.coordinate-import-controls { margin-top:12px; }
.coordinate-error { margin:10px 0 0; color:#b8453a; font-size:13px; line-height:1.6; }
@media(max-width:600px) { .coordinate-import-controls { flex-direction:column; align-items:stretch; } }
.map-status { display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:16px; color:#69645e; font-size:13px; }
.warehouse-actions { display: flex; align-items: center; }
.warehouse-list :deep(.el-table__row) { cursor: pointer; }
.warehouse-form { max-width: 860px; margin: auto; }
.warehouse-form h2 { margin: 18px 0 24px; font-size: 22px; }
.district-hint { flex-basis: 100%; margin-top: 4px; }
.hint { color:#69645e; font-size:13px; line-height:1.7; }.warehouse-map { width:100%; height:320px; border:1px solid #d9d4cb; margin:16px 0; z-index:0; }.coordinate-fields { display:flex; flex-wrap:wrap; align-items:center; gap:16px; }.coordinate-fields :deep(.el-input-number) { width:185px; } @media(max-width:800px) { .warehouse-map { height:280px; } }
</style>
