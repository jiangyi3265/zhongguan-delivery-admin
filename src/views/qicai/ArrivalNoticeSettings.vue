<template>
 <section class="surface arrival-settings" v-loading="loading">
  <h2>微信到仓提醒</h2><p>客户同意订阅后，配送员确认送达前置仓时发送提货提醒。未添加微信订阅模板时保持关闭，站内到仓消息仍正常发送。</p>
  <el-alert v-if="error" :title="error" type="error" :closable="false" />
  <el-collapse><el-collapse-item title="配置订阅模板与查看发送记录" name="config"><el-form label-width="150px" :disabled="saving || !!error">
   <el-form-item label="开通到仓提醒"><el-switch v-model="form.enabled" /><el-tag style="margin-left:16px">{{ form.credentialsReady ? '服务器微信凭据已配置' : '服务器微信凭据未配置' }}</el-tag></el-form-item>
   <el-form-item label="订阅模板 ID"><el-input v-model="form.templateId" maxlength="128" placeholder="从微信公众平台的订阅消息中复制" /></el-form-item>
   <el-form-item label="前置仓名称字段"><el-input v-model="form.warehouseField" maxlength="40" placeholder="例如 thing1，以实际模板编号为准" /></el-form-item>
   <el-form-item label="提货码字段"><el-input v-model="form.codeField" maxlength="40" placeholder="例如 number3 或 character_string2，以模板为准" /></el-form-item>
   <el-form-item label="营业时间字段"><el-input v-model="form.hoursField" maxlength="40" placeholder="例如 thing3" /></el-form-item>
   <el-form-item label="提醒内容字段"><el-input v-model="form.remarkField" maxlength="40" placeholder="可选，例如 thing4" /></el-form-item>
   <el-form-item label="消息跳转版本"><el-select v-model="form.miniState"><el-option label="正式版" value="formal" /><el-option label="体验版" value="trial" /><el-option label="开发版" value="developer" /></el-select></el-form-item>
   <p>模板须包含仓点、提货码、营业时间。文字字段最多20字，较长名称或营业时间会提示进入订单查看完整信息。</p>
   <el-button type="primary" :loading="saving" @click="save">保存通知设置</el-button><el-button @click="load">刷新</el-button>
  </el-form><h3>最近发送记录</h3><el-table :data="jobs" empty-text="暂无发送记录"><el-table-column prop="orderNo" label="订单" min-width="200" /><el-table-column label="状态" width="110"><template #default="{ row }">{{ labels[row.status] || row.status }}</template></el-table-column><el-table-column prop="lastError" label="说明" min-width="240" /><el-table-column prop="updatedAt" label="更新时间" min-width="180" /></el-table></el-collapse-item></el-collapse>
 </section>
</template>
<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { getArrivalNotice, saveArrivalNotice, arrivalNoticeJobs } from '@/api/qicai'
const form=reactive({enabled:false,templateId:'',warehouseField:'',codeField:'',hoursField:'',remarkField:'',miniState:'formal',version:0}),loading=ref(false),saving=ref(false),error=ref(''),jobs=ref([])
const labels={WAITING:'待发送',SENDING:'发送中',SENT:'已发送',FAILED:'发送失败',UNKNOWN:'结果待核实',SKIPPED:'已跳过'}
let alive=true
async function load(){loading.value=true;error.value='';try{const [c,j]=await Promise.all([getArrivalNotice(),arrivalNoticeJobs()]);if(alive){Object.assign(form,c.data);jobs.value=j.data}}catch(e){error.value=e.message||'通知设置读取失败'}finally{loading.value=false}}
async function save(){if(saving.value)return;saving.value=true;try{const res=await saveArrivalNotice(form);if(alive)Object.assign(form,res.data);ElMessage.success('微信到仓提醒设置已保存')}catch(e){if(!e.qicaiHandled)ElMessage.error(e.message)}finally{saving.value=false}}
onMounted(load);onBeforeUnmount(()=>{alive=false})
</script>
<style scoped>.arrival-settings{margin-bottom:20px}.arrival-settings h2{font-size:18px}.arrival-settings p{color:#666;line-height:1.7}.arrival-settings .el-form{max-width:850px;padding:20px 0}</style>
