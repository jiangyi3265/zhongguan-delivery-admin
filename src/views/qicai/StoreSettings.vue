<template>
  <section class="surface store-settings" v-loading="loading">
    <p v-if="error" role="alert">{{ error }} <el-button link @click="load">重试</el-button></p>
    <div v-for="entry in entries" :key="entry.key" class="store-settings__row" :data-feature="entry.key">
      <div><h2>{{ entry.title }}</h2><p>{{ entry.description }}</p></div>
      <div class="store-settings__action"><el-tag :type="form[entry.key] ? 'success' : 'info'">{{ form[entry.key] ? (entry.enabledText || '已显示') : (entry.disabledText || '已隐藏') }}</el-tag><el-switch :model-value="form[entry.key]" :disabled="loading || !!saving || !!error" :loading="saving === entry.key" :active-text="entry.activeText || '显示'" :inactive-text="entry.inactiveText || '隐藏'" :aria-label="entry.title" @change="save(entry, $event)" /></div>
    </div>
  </section>
</template>
<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { getStoreSettings, saveStoreSettings } from '@/api/qicai'
const entries=[
  {key:'purchaseEnabled',title:'商品详情与在线购买',description:'关闭后保留商品列表展示，屏蔽商品详情与确认订单页面，暂停下单和发起支付。已有订单仍可查询。准备好所需资质后可开启。',activeText:'开启',inactiveText:'关闭',enabledText:'已开启',disabledText:'已关闭'},
  {key:'businessEntryVisible',title:'企业采购按钮显示',description:'开启后显示小程序的企业采购入口按钮，关闭后隐藏按钮。原有企业采购功能保留。'},
  {key:'courierEntryVisible',title:'配送入口显示',description:'开启后显示小程序的“我是配送员”和“配送员入口”，关闭后隐藏。已有订单和配送数据保留。'}
]
const form=reactive({purchaseEnabled:false,businessEntryVisible:false,courierEntryVisible:false,version:0}),loading=ref(true),saving=ref(''),error=ref('')
async function load(){loading.value=true;error.value='';try{Object.assign(form,(await getStoreSettings()).data)}catch(e){error.value=e.message||'开关读取失败'}finally{loading.value=false}}
async function save(entry,enabled){if(saving.value)return;saving.value=entry.key;try{Object.assign(form,(await saveStoreSettings({...form,[entry.key]:enabled})).data);ElMessage.success(entry.title+'：'+(enabled?(entry.enabledText || '已显示'):(entry.disabledText || '已隐藏')))}catch(e){await load()}finally{saving.value=''}}
onMounted(load)
</script>
<style scoped>.store-settings{margin-bottom:20px}.store-settings__row{display:flex;align-items:center;justify-content:space-between;gap:24px}.store-settings__row+.store-settings__row{margin-top:20px;padding-top:20px;border-top:1px solid var(--el-border-color-lighter)}.store-settings h2{margin:0 0 10px;font-size:18px}.store-settings p{max-width:780px;margin:0;color:#666;line-height:1.7}.store-settings__action{display:flex;align-items:center;gap:20px;white-space:nowrap}@media(max-width:800px){.store-settings__row{align-items:flex-start;flex-direction:column}}</style>
