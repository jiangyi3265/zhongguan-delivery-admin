<template>
  <el-dialog title="新建今日拼团" :model-value="true" append-to-body align-center
    width="min(820px, 96vw)" :close-on-click-modal="false" :close-on-press-escape="!saving"
    :show-close="!saving" @close="emit('cancel')">
    <div v-loading="loading" class="scope-body">
      <el-alert v-if="loadError" type="error" :closable="false" title="未能加载前置仓和商品">
        <el-button link type="primary" @click="load">重新加载</el-button>
      </el-alert>
      <el-form v-else label-position="top" :disabled="loading || saving" @submit.prevent>
        <div class="scope-grid">
          <el-form-item label="参与前置仓" required>
            <el-radio-group v-model="siteMode" aria-label="前置仓范围">
              <el-radio-button value="all">全部启用仓 ({{ sites.length }})</el-radio-button>
              <el-radio-button value="some">指定前置仓</el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="今日截止时间（北京时间）" required>
            <el-time-picker v-model="cutoff" format="HH:mm" value-format="HH:mm" placeholder="选择时间" />
          </el-form-item>
        </div>
        <el-form-item v-if="siteMode==='some'" label="选择区县和前置仓" required>
          <el-cascader v-model="siteIds" class="site-picker" popper-class="group-site-options"
            :options="siteOptions" :props="{ multiple: true, emitPath: false }"
            clearable filterable :filter-method="matchSite" separator=" · " collapse-tags collapse-tags-tooltip :max-collapse-tags="3"
            aria-label="选择前置仓" placeholder="先选区县，再选仓点，可跨区多选">
            <template #default="{ data }">
              <span :title="data.address || data.label">{{ data.label }}</span>
              <small v-if="data.children" class="site-count">{{ data.children.length }} 个仓</small>
            </template>
          </el-cascader>
        </el-form-item>
        <div v-if="!loading && !sites.length" class="warning">请先在前置仓管理中启用仓点。</div>
        <el-form-item label="活动商品" required>
          <el-radio-group v-model="productMode" aria-label="活动商品范围" :disabled="!warehouseIds.length">
            <el-radio-button value="some">指定商品</el-radio-button>
            <el-radio-button value="all">全部可选商品 ({{ eligible.length }})</el-radio-button>
          </el-radio-group>
          <el-select v-if="productMode==='some'" v-model="productIds" multiple clearable filterable
            :disabled="!warehouseIds.length" collapse-tags collapse-tags-tooltip :max-collapse-tags="3"
            :reserve-keyword="false" aria-label="选择活动商品" class="product-select"
            placeholder="按商品名或 SKU 搜索，可多选" no-data-text="暂无可选商品">
            <el-option v-for="p in products" :key="p.id" :value="p.id" :disabled="blocked.has(p.id)"
              :label="p.name+' · '+p.sku+(blocked.has(p.id)?'（已有活动）':'')" />
          </el-select>
        </el-form-item>
        <p class="hint" v-if="warehouseIds.length">
          可选商品为已上架、C 端可见且会员价大于零的商品。每个商品在每个仓单独成团。
          <span v-if="blocked.size" class="warning">有 {{ blocked.size }} 个商品在所选仓已开团，不能重复开启。</span>
        </p>
        <p v-else class="hint">请先选择一个或多个前置仓。</p>
        <div v-if="items.length>1" class="bulk">
          <label>会员价折扣
            <el-input-number v-model="discount" :controls="false" :min="0.01" :max="10" :precision="2"
              placeholder="如 8.5" aria-label="会员价折扣" /> 折
          </label>
          <label>每仓成团
            <el-input-number v-model="target" :controls="false" :min="1" :max="99999999" :precision="0"
              placeholder="份数" aria-label="批量成团份数" /> 份
          </label>
          <el-button @click="applyBatch" :disabled="!discount && !target">批量填入</el-button>
          <small>只填其中一项即可单独修改。填入后可逐行调整。</small>
        </div>
        <div v-if="items.length" class="lines">
          <div class="line headings"><span>商品 / 库存</span><span>会员价</span><span>拼团价（元）</span><span>每仓成团份数</span></div>
          <div v-for="p in items" :key="p.id" class="line">
            <div class="identity">
              <strong>{{ p.name }}</strong>
              <small>{{ p.sku }} · 库存 {{ p.stock }} {{ p.unit }}</small>
              <span v-if="blocked.has(p.id)" class="warning">所选仓已有活动，请移除此商品或重新选仓</span>
            </div>
            <span class="money">¥{{ Number(p.memberPrice).toFixed(2) }} / {{ p.unit }}</span>
            <label><span class="mobile-label">拼团价（元）</span>
              <el-input-number v-model="p.groupPrice" :controls="false" :min="0.01" :precision="2"
                :aria-label="p.sku+' 拼团价'" placeholder="输入拼团价" />
              <small v-if="p.groupPrice>p.memberPrice" class="warning">不能高于会员价</small>
            </label>
            <label><span class="mobile-label">每仓成团份数</span>
              <el-input-number v-model="p.targetQty" :min="1" :max="99999999" :precision="0"
                :aria-label="p.sku+' 每仓成团份数'" />
            </label>
          </div>
        </div>
        <p class="hint">确认后立即开启，价格、份数和截止时间锁定。未成团全额原路退款。</p>
      </el-form>
    </div>
    <template #footer>
      <div class="actions">
        <strong>已选 {{ warehouseIds.length }} 个仓 · {{ items.length }} 个商品</strong>
        <el-button :disabled="saving" @click="emit('cancel')">取消</el-button>
        <el-button type="primary" :disabled="loading || loadError || !items.length || !warehouseIds.length"
          :loading="saving" @click="create">确认开启</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as api from '@/api/qicai'
import { groupWarehouses } from './warehouseDistrict'

const emit=defineEmits(['cancel','created'])
const loading=ref(true), saving=ref(false), loadError=ref(false)
const sites=ref([]), products=ref([]), occupied=ref([])
const siteMode=ref('all'), productMode=ref('some'), siteIds=ref([]), productIds=ref([])
const cutoff=ref(''), discount=ref(), target=ref()
const warehouseIds=computed(()=>siteMode.value==='all' ? sites.value.map(s=>s.id) : siteIds.value)
const siteOptions=computed(()=>groupWarehouses(sites.value).map(group=>({
  value:'district:'+group.name, label:group.name,
  children:group.rows.map(site=>({value:site.id,label:site.name,address:site.address}))
})))
function matchSite(node,keyword){
  return [...node.pathLabels,node.data.address].join(' ').toLowerCase().includes(keyword.trim().toLowerCase())
}
const blocked=computed(()=>{
  const ids=new Set(warehouseIds.value)
  return new Set(occupied.value.filter(o=>ids.has(o.warehouseId)).map(o=>o.productId))
})
const eligible=computed(()=>warehouseIds.value.length ? products.value.filter(p=>!blocked.value.has(p.id)) : [])
const items=computed(()=>{
  if(productMode.value==='all')return eligible.value
  const ids=new Set(productIds.value)
  return products.value.filter(p=>ids.has(p.id))
})
async function load(){
  loading.value=true
  loadError.value=false
  try {
    const {data}=await api.groupOptions()
    sites.value=data.warehouses
    occupied.value=data.occupied
    products.value=data.products.map(p=>({...p,memberPrice:Number(p.memberPrice),groupPrice:undefined,targetQty:20}))
  } catch { loadError.value=true }
  finally { loading.value=false }
}
function applyBatch(){
  if(!discount.value && !target.value)return
  for(const p of items.value){
    if(discount.value){
      const cents=Math.round(p.memberPrice*100)
      const scaled=Math.round(discount.value*100)
      p.groupPrice=Math.max(1,Math.round(cents*scaled/1000))/100
    }
    if(target.value)p.targetQty=target.value
  }
}
async function create(){
  if(saving.value || loading.value || loadError.value)return
  if(!warehouseIds.value.length)return ElMessage.warning('请选择前置仓')
  if(!items.value.length)return ElMessage.warning('请选择活动商品')
  if(!cutoff.value)return ElMessage.warning('请选择今日截止时间')
  for(const p of items.value){
    if(blocked.value.has(p.id))return ElMessage.warning(p.sku+' 在所选仓已有活动')
    if(!(p.groupPrice>0) || !Number.isInteger(p.targetQty) || p.targetQty<1)return ElMessage.warning('请完整填写 '+p.sku+' 的拼团价和成团份数')
    if(p.groupPrice>p.memberPrice)return ElMessage.warning(p.sku+' 的拼团价不能高于会员价')
  }
  saving.value=true
  try {
    const {data}=await api.createGroupBuy({
      cutoff:cutoff.value, warehouseIds:[...warehouseIds.value],
      items:items.value.map(p=>({productId:p.id,groupPrice:p.groupPrice.toFixed(2),targetQty:p.targetQty}))
    })
    ElMessage.success('已为 '+items.value.length+' 个商品开启拼团')
    emit('created',data.campaignId)
  } catch { /* 校验失败时保留所填的价格，接口错误由请求层提示。 */ }
  finally { saving.value=false }
}
onMounted(load)
</script>

<style scoped>
.scope-body{min-height:160px;max-height:calc(100dvh - 172px);overflow:auto;padding:2px 10px 4px 2px}
.scope-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}
.scope-body :deep(.site-picker){flex:1;min-width:0;width:100%}
.scope-body :deep(.site-picker .el-input){width:100%}
.site-count{margin-left:10px;color:var(--el-text-color-secondary)}
:global(.group-site-options .el-cascader-menu){min-width:0;max-width:min(400px,55vw)}
:global(.group-site-options .el-cascader-menu:first-child){max-width:min(240px,35vw)}
:global(.group-site-options .el-cascader-node){height:auto;min-height:36px;line-height:1.45;padding:8px 26px 8px 12px}
:global(.group-site-options .el-cascader-node__label){white-space:normal;overflow-wrap:anywhere;padding:0 6px}
.product-select{margin-top:10px}
.hint,.identity small,.bulk small{color:var(--el-text-color-secondary);font-size:13px;line-height:1.6}
.hint{margin:0 0 12px}
.warning,.identity small.warning{color:var(--el-color-danger)}
.bulk,.actions{display:flex;align-items:center;gap:10px 16px;flex-wrap:wrap}
.bulk{background:var(--el-fill-color-light);padding:12px 14px;margin-bottom:12px;border-radius:6px}
.bulk label{display:flex;gap:7px;align-items:center}
.bulk .el-input-number{width:96px}
.bulk small{flex-basis:100%}
.lines{border:1px solid var(--el-border-color-lighter);border-radius:6px;overflow:auto;max-height:320px;margin-bottom:14px}
.line{display:grid;grid-template-columns:minmax(0,1fr) 125px 125px 148px;gap:12px;align-items:center;padding:12px;border-bottom:1px solid var(--el-border-color-lighter)}
.line:last-child{border-bottom:0}
.headings{position:sticky;top:0;z-index:3;background:var(--el-fill-color-light);font-size:13px}
.identity{overflow-wrap:anywhere}
.identity strong,.identity small,.line label small{display:block}
.money{font-variant-numeric:tabular-nums}
.line .el-input-number{width:100%}
.mobile-label{display:none}
.actions strong{margin-right:auto;font-size:14px;font-weight:500}
.actions .el-button{margin-left:0}
@media(max-width:730px){
  :global(.group-site-options .site-count){display:none}
  :global(.group-site-options .el-cascader-menu:first-child){width:35vw}
  :global(.group-site-options .el-cascader-node){padding:8px 16px 8px 8px}
  :global(.group-site-options .el-cascader-node__postfix){right:4px}
  .scope-grid{display:block}
  .line{grid-template-columns:1fr 1fr}
  .headings{display:none}
  .mobile-label{display:block;font-size:12px;margin-bottom:6px}
  .money{text-align:right}
  .actions{gap:8px}
  .scope-body{max-height:calc(100dvh - 190px)}
}
</style>
