<template>
  <div class="brand-manager">
    <div class="brand-manager__list">
      <el-button type="primary" @click="edit()">新增品牌</el-button>
      <el-button :loading="loading" @click="load">刷新</el-button>
      <p v-if="!brands.length" class="muted">还没有品牌，请先添加。</p>
      <button v-for="brand in brands" :key="brand.id" class="brand-manager__option" :class="{ selected: form.id === brand.id }" @click="edit(brand)"><img v-if="brand.logoUrl" :src="imageSource(brand.logoUrl)" alt="" /><span>{{ brand.name }}<small>{{ brand.status === 'ACTIVE' ? '展示中' : '已停用' }}</small></span></button>
    </div>
    <el-form class="brand-manager__form" label-position="top" :disabled="saving">
      <h2>{{ form.id ? '编辑品牌' : '新增品牌' }}</h2>
      <el-alert v-if="conflict" title="品牌已被其他管理员修改。输入已保留，请刷新列表并重新选择品牌核对。" type="warning" :closable="false" />
      <el-form-item label="品牌名称" required><el-input v-model="form.name" maxlength="60" show-word-limit /></el-form-item>
      <el-form-item label="品牌图标"><div class="brand-manager__image"><img v-if="form.logoUrl" :src="imageSource(form.logoUrl)" alt="品牌图标预览" /><el-upload :auto-upload="false" :show-file-list="false" accept="image/jpeg,image/png" :disabled="uploading" :on-change="file => upload(file, 'logo')"><el-button :loading="uploading">{{ form.logoUrl ? '更换图标' : '上传图标' }}</el-button></el-upload><el-button v-if="form.logoUrl" link :disabled="uploading" @click="form.logoUrl = ''">移除</el-button></div></el-form-item>
      <el-form-item label="品牌简介"><el-input v-model="form.description" type="textarea" :rows="2" maxlength="240" show-word-limit /></el-form-item>
      <el-form-item label="介绍图片（最多 4 张，按顺序左右滑动）"><div class="brand-manager__slides"><div v-for="(slide, index) in form.slides" :key="index" class="brand-manager__slide"><img :src="imageSource(slide.imageUrl)" :alt="'介绍图 ' + (index + 1)" /><div><el-input v-model="slide.caption" placeholder="图片说明（可留空）" maxlength="80" /><div class="brand-manager__slide-actions"><span>第 {{ index + 1 }} 张</span><el-button :disabled="index === 0 || uploading" @click="move(index, -1)">上移</el-button><el-button :disabled="index === form.slides.length - 1 || uploading" @click="move(index, 1)">下移</el-button><el-button type="danger" link :disabled="uploading" @click="form.slides.splice(index, 1)">移除</el-button></div></div></div><el-upload v-if="form.slides.length < 4" :auto-upload="false" :show-file-list="false" accept="image/jpeg,image/png" :disabled="uploading" :on-change="file => upload(file, 'slide')"><el-button :loading="uploading">添加介绍图</el-button></el-upload><p class="muted">静态 JPEG / PNG，单张最大20MB，上传时自动缩放压缩。横向介绍图建议比例 2:1，图文放在图片内，保存后生效。</p></div></el-form-item>
      <div class="brand-manager__settings"><el-form-item label="显示顺序"><el-input-number v-model="form.sortOrder" :min="0" :max="9999" :precision="0" /><small class="muted">数字越小越靠前</small></el-form-item><el-form-item label="状态"><el-select v-model="form.status"><el-option label="展示" value="ACTIVE" /><el-option label="停用" value="INACTIVE" /></el-select></el-form-item></div>
      <p class="muted">商品归属请在“编辑商品 → 所属品牌”中设置。停用品牌会隐藏品牌入口，商品仍按自身上架状态展示。</p>
      <el-button type="primary" :loading="saving" :disabled="uploading || conflict" @click="save">保存品牌</el-button>
    </el-form>
  </div>
</template>
<script setup>
import { onBeforeUnmount, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import * as api from '@/api/qicai'
const emit = defineEmits(['changed'])
const brands = ref([]), loading = ref(false), saving = ref(false), uploading = ref(false), conflict = ref(false)
const form = reactive({ name: '', description: '', logoUrl: '', sortOrder: 0, status: 'ACTIVE', slides: [] })
let sequence = 0, readSequence = 0, alive = true
const imageSource = url => url.startsWith('/static/brands/') ? url : `${String(import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '')}${url}`
function handle(error) { if (!error?.qicaiHandled) throw error }
function edit(brand) { if (saving.value || uploading.value) return; sequence++; conflict.value = false; Object.keys(form).forEach(k => delete form[k]); Object.assign(form, brand ? JSON.parse(JSON.stringify(brand)) : { name: '', description: '', logoUrl: '', sortOrder: 0, status: 'ACTIVE', slides: [] }) }
async function load() { const current = ++readSequence; loading.value = true; try { const response = await api.listBrands(); if (alive && current === readSequence) brands.value = response.data } catch (e) { handle(e) } finally { if (current === readSequence) loading.value = false } }
async function upload(file, target) {
  if (uploading.value) return
  const raw = file.raw
  if (!raw) return
  const current = sequence; uploading.value = true
  try { const response = await api.uploadProductImage(raw); if (!alive || current !== sequence) return; if (target === 'logo') form.logoUrl = response.data.imageUrl; else if (form.slides.length < 4) form.slides.push({ imageUrl: response.data.imageUrl, caption: '' }) }
  catch (e) { handle(e) } finally { uploading.value = false }
}
function move(index, step) { const next = index + step; if (next < 0 || next >= form.slides.length) return; const item = form.slides.splice(index, 1)[0]; form.slides.splice(next, 0, item) }
async function save() {
  if (saving.value || uploading.value || conflict.value) return
  if (!form.name.trim()) return ElMessage.warning('请填写品牌名称')
  saving.value = true; const current = sequence
  try { const response = form.id ? await api.updateBrand(form.id, form) : await api.createBrand(form); if (!alive || current !== sequence) return; Object.assign(form, response.data); ElMessage.success('品牌已保存'); emit('changed'); await load() }
  catch (e) { if (e?.response?.status === 409 && alive && current === sequence) conflict.value = true; handle(e) }
  finally { saving.value = false }
}
onBeforeUnmount(() => { alive = false; sequence++; readSequence++ })
load()
</script>
<style scoped>
.brand-manager { display:grid;grid-template-columns:190px minmax(0,1fr);gap:28px; }.brand-manager__list { border-right:1px solid #e4ddd4;padding-right:16px; }.brand-manager__option { display:flex;align-items:center;gap:10px;width:100%;margin-top:14px;padding:12px 8px;border:1px solid #e4ddd4;border-radius:8px;background:#faf7f1;text-align:left;cursor:pointer;color:#39352f; }.brand-manager__option.selected { background:#eee1de;border-color:#b98b90; }.brand-manager__option img { width:42px;height:42px;object-fit:contain; }.brand-manager__option small { display:block;color:#7c746f;margin-top:4px; }.brand-manager__form h2 { margin:0 0 24px;font-size:22px; }.brand-manager__image { display:flex;align-items:center;gap:12px; }.brand-manager__image img { width:76px;height:76px;object-fit:contain;border:1px solid #e4ddd4; }.brand-manager__slides { width:100%; }.brand-manager__slide { display:flex;gap:14px;margin-bottom:16px; }.brand-manager__slide img { width:128px;height:80px;object-fit:contain;background:#f4eee7; }.brand-manager__slide>div { flex:1;min-width:0; }.brand-manager__slide-actions { display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px; }.brand-manager__settings { display:flex;gap:24px; }.brand-manager__settings small { display:block; }.muted { font-size:12px;color:#746d66;line-height:1.6; } @media(max-width:700px) { .brand-manager { grid-template-columns:1fr; }.brand-manager__list { border-right:0; }.brand-manager__slide { flex-wrap:wrap; } }
</style>
