<template>
  <section>
    <header class="bar">
      <div>
        <h3>拼团总开关　<el-switch :model-value="enabled" :disabled="!config || saving" active-text="开启" inactive-text="关闭" inline-prompt @change="switchAll"/></h3>
        <p v-if="config && !config.paymentsReady" class="warning">微信支付或自动退款任务未启用，暂时不能发起拼团。</p>
        <p v-else-if="config && !config.purchaseEnabled" class="warning">商城在线购买已关闭，开启在线购买后客户才能看到拼团。</p>
        <p v-if="config && !enabled">总开关已关闭，小程序不展示拼团。重新开启后，未暂停且未截止的活动会恢复展示。</p>
        <p>可按仓点和商品批量开团。每个商品在每个仓独立累计已付款份数，满份后仍可继续参团。</p>
        <p>暂停只停止新参团。已提交订单按原规则结算，未成团自动全额原路退款。</p>
      </div>
      <el-button type="primary" :disabled="!enabled" @click="creating=true">新建拼团</el-button>
    </header>
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <el-table :data="rows" v-loading="busy" empty-text="暂无活动，可点击新建拼团" highlight-current-row
      row-key="campaignId" :current-row-key="active?.campaignId" @row-click="select">
      <el-table-column label="活动商品" min-width="200"><template #default="{row}">
        <strong>{{ row.name }}</strong><p>#{{ row.campaignId }} · {{ row.sku }}</p>
      </template></el-table-column>
      <el-table-column label="拼团价" width="122"><template #default="{row}">¥{{ Number(row.groupPrice).toFixed(2) }}/{{ row.unit }}</template></el-table-column>
      <el-table-column label="每仓目标" width="100"><template #default="{row}">{{ row.targetQty }} {{ row.unit }}</template></el-table-column>
      <el-table-column label="截止（北京时间）" width="160"><template #default="{row}">{{ displayTime(row.cutoffAt) }}</template></el-table-column>
      <el-table-column label="已成团仓数" width="110"><template #default="{row}">{{ row.won }} / {{ row.warehouses }}</template></el-table-column>
      <el-table-column label="活动开关" width="100"><template #default="{row}">
        <span v-if="ended(row)">已截止</span>
        <el-switch v-else :model-value="!!Number(row.enabled)" :disabled="saving || (!enabled && !Number(row.enabled))" inline-prompt active-text="开启" inactive-text="暂停" @click.stop @change="toggle(row,$event)" />
      </template></el-table-column>
      <el-table-column width="96" fixed="right"><template #default="{row}"><el-button link type="primary" @click.stop="select(row)">查看各仓</el-button></template></el-table-column>
    </el-table>
    <div class="bar pager">
      <el-button :disabled="busy || page===1" @click="changePage(-1)">上一页</el-button>
      <span>第 {{ page }} 页</span>
      <el-button :disabled="busy || rows.length<20" @click="changePage(1)">下一页</el-button>
    </div>
    <header class="bar">
      <h3>{{ active ? active.name + ' · 各仓进度' : '各仓进度' }}</h3>
      <el-button :loading="busy" @click="refresh()">刷新</el-button>
    </header>
    <template v-if="active">
      <p>每 10 秒更新。已拼为活动累计付款份数，待备货仅含已成团且待发货的有效份数。请在订单管理中指派配送、核查退款。</p>
      <div v-if="milestones.length" class="milestones" role="status">
        <strong>拼团进度提醒</strong>
        <el-tag v-for="row in milestones" :key="row.warehouseId" :type="row.state==='WON'?'success':'warning'">
          {{ row.name }} · {{ progress(row) }}
        </el-tag>
      </div>
      <el-table :data="rounds" max-height="460" empty-text="暂无仓点">
        <el-table-column label="前置仓" min-width="180"><template #default="{row}">{{ row.name }}<p>{{ row.district }}</p></template></el-table-column>
        <el-table-column label="已拼 / 目标" min-width="152"><template #default="{row}">
          {{ row.paidQty }} / {{ active.targetQty }} {{ active.unit }}
          <el-progress :percentage="Math.min(100, Math.floor(100*row.paidQty/active.targetQty))" :show-text="false" :status="row.state==='WON'?'success':undefined" />
        </template></el-table-column>
        <el-table-column label="进度" min-width="116"><template #default="{row}">
          <el-tag :type="row.state==='WON'?'success':row.state==='LOST'?'info':'warning'">{{ progress(row) }}</el-tag>
        </template></el-table-column>
        <el-table-column label="群分享" width="108">
          <template #default="{row}">
            <el-button link type="primary" :disabled="!canShare(row) || busy || saving" @click="copyProgress(row)">复制进度</el-button>
          </template>
        </el-table-column>
        <el-table-column label="待备货" width="105"><template #default="{row}"><b>{{ row.prepareQty }} {{ active.unit }}</b></template></el-table-column>
        <el-table-column prop="unpaid" label="待付款单" width="92"/>
        <el-table-column prop="refunding" label="退款中" width="86"/>
        <el-table-column prop="refunded" label="已退款" width="86"/>
        <el-table-column label="需核查" width="86"><template #default="{row}"><span :class="{warning:Number(row.issues)}">{{ row.issues }}</span></template></el-table-column>
      </el-table>
    </template>
    <el-dialog v-model="showCopy" title="请手动复制以下拼团进度" width="min(470px, 92vw)" append-to-body>
      <el-input type="textarea" :rows="5" readonly :model-value="fallbackText" />
    </el-dialog>
    <GroupBuyForm v-if="creating" @cancel="creating=false" @created="onCreated" />
  </section>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import GroupBuyForm from './GroupBuyForm.vue'
import * as api from '@/api/qicai'
const config=ref(null)
const enabled=computed(()=>!!Number(config.value?.enabled))
const rows=ref([]), rounds=ref([]), active=ref(null), page=ref(1), error=ref('')
const saving=ref(false), busy=ref(false), creating=ref(false)
let timer, sequence=0
const ended = row => Number(row.cutoffAt)<=Number(row.serverTime)
const displayTime = at => new Date(Number(at)+8*3600000).toISOString().slice(0,16).replace('T',' ')
function progress(row) {
  if (row.state==='WON') return '已成团'
  if (row.state==='LOST') return '未成团'
  return ended(active.value) ? '核对付款中' : '差 '+(active.value.targetQty-row.paidQty)+' '+active.value.unit
}
const showCopy=ref(false), fallbackText=ref('')
function canShare(row) {
  return !error.value && enabled.value && config.value?.purchaseEnabled && config.value?.paymentsReady &&
    Number(active.value?.enabled) && !ended(active.value) && Number(row.canShare) === 1 && row.state !== 'LOST' &&
    Number(row.serverTime) < Number(active.value.cutoffAt)
}
function milestone(row) {
  if(!canShare(row) || !Number(row.paidQty))return ''
  if(row.state==='WON')return 'won'
  const left=Number(active.value.targetQty)-Number(row.paidQty)
  return left<=1 ? 'one' : left<=5 ? 'five' : left<=10 ? 'ten' : ''
}
const milestones=computed(()=>rounds.value.filter(row=>milestone(row)))
function shareText(row) {
  const item=active.value
  const result=row.state==='WON'?'已成团':'还'+progress(row)+'成团'
  const terms=displayTime(item.cutoffAt).slice(-5)+' 截止'+(row.state==='WON'?'':' · 未成团全额原路退款')
  return row.name+'｜'+item.name+' ¥'+Number(item.groupPrice).toFixed(2)+'/'+item.unit+
    '\n已拼 '+row.paidQty+' '+item.unit+'，'+result+'（'+displayTime(row.serverTime)+' 更新）\n'+terms
}
async function copyProgress(row) {
  const id=active.value?.campaignId
  if(!id || busy.value || saving.value || !canShare(row))return
  await refresh(false,id)
  const latest=rounds.value.find(r=>r.warehouseId===row.warehouseId)
  if(busy.value || active.value?.campaignId!==id || !latest || !canShare(latest)) {
    ElMessage.warning('活动状态已变化，请核对当前进度')
    return
  }
  const text=shareText(latest)
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('本仓进度已复制，可粘贴到微信群')
  } catch {
    fallbackText.value=text
    showCopy.value=true
  }
}
async function refresh(silent=false, id=active.value?.campaignId) {
  const n=++sequence
  busy.value=!silent
  try {
    const [list,settings]=await Promise.all([api.listGroupBuys(page.value),api.groupSwitch()])
    const data=list.data || []
    if(n!==sequence)return
    if(!data.length && page.value>1){ page.value--; return refresh() }
    const selected=data.find(r=>r.campaignId===id) || data[0]
    const detail=selected ? (await api.groupRounds(selected.campaignId)).data : []
    if(n!==sequence)return
    const prior = silent && selected && selected.campaignId===active.value?.campaignId
      ? new Map(rounds.value.map(row=>[row.warehouseId, milestone(row)])) : null
    config.value=settings.data; rows.value=data; active.value=selected; rounds.value=detail; error.value=''
    if(prior) {
      const changes=milestones.value.filter(row=>prior.get(row.warehouseId)!==milestone(row))
      if(changes.length) ElMessage.info(changes.map(row=>row.name+' '+progress(row)).slice(0,3).join('，')+
        (changes.length>3?' 等 '+changes.length+' 个仓有进展':''))
    }
  } catch { if(n===sequence)error.value='刷新失败，当前进度可能已过期，请重试。' }
  finally { if(n===sequence)busy.value=false }
}
function changePage(delta){ page.value+=delta; refresh() }
function select(row){ refresh(false,row.campaignId) }
function onCreated(id) {
  creating.value=false
  page.value=1
  refresh(false,id)
}
async function switchAll(value){
  if(saving.value || !config.value)return
  saving.value=true
  try {
    config.value=(await api.saveGroupSwitch({enabled:value,version:config.value.version})).data
    ElMessage.success(value?'已开启前置仓拼团':'已停止所有新参团，原订单继续结算')
  } catch { /* API displays validation errors */ }
  finally { saving.value=false; refresh(false) }
}
async function toggle(row,enabled){
  if(saving.value)return
  saving.value=true
  try { await api.toggleGroupBuy(row.campaignId,enabled); ElMessage.success(enabled?'已恢复参团':'已暂停新参团') }
  catch { /* API displays validation errors */ }
  finally { saving.value=false; refresh(false,row.campaignId) }
}
onMounted(()=>{refresh();timer=setInterval(()=>{if(!busy.value&&!saving.value&&!document.hidden)refresh(true)},10000)})
onBeforeUnmount(()=>{sequence++;clearInterval(timer)})
</script>
<style scoped>
.milestones{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0;font-size:14px}
.bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.bar h3{font-size:17px;margin:2px 0 6px;color:var(--el-text-color-primary)}
p{font-size:13px;line-height:1.65;color:var(--el-text-color-secondary);margin:4px 0}
.pager{justify-content:flex-end;margin:14px 0 26px;font-size:13px}
.warning{color:var(--el-color-danger);font-weight:700}
.el-progress{margin:6px 0}
</style>
