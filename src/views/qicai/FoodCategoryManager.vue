<template>
  <section v-loading="loading">
    <p>先按食品大类选购，再选择品牌和商品。隐藏大类后，该类商品在个人端不可浏览和购买；企业端不受影响。</p>
    <el-table :data="rows">
      <el-table-column label="大类图片" width="88"><template #default="{ row }"><img v-if="row.imageUrl" class="category-thumb" :src="imageSource(row.imageUrl)" :alt="row.name" /><span v-else>—</span></template></el-table-column>
      <el-table-column prop="name" label="食品大类" /><el-table-column prop="sortOrder" label="排序" width="80" /><el-table-column label="展示" width="90"><template #default="{ row }">{{ row.visible ? '显示' : '隐藏' }}</template></el-table-column><el-table-column label="操作" width="90"><template #default="{ row }"><el-button link :disabled="uploading || saving" @click="edit(row)">编辑</el-button></template></el-table-column></el-table>
    <el-form label-position="top" style="margin-top:24px" :disabled="saving"><h3>{{ form.id ? '编辑大类' : '新增大类' }}</h3><el-form-item label="名称"><el-input v-model="form.name" maxlength="40" /></el-form-item><el-form-item label="大类图片">
      <div>
        <img v-if="form.imageUrl" class="category-preview" :src="imageSource(form.imageUrl)" alt="大类图片预览" />
        <el-upload accept="image/jpeg,image/png" :auto-upload="false" :show-file-list="false" :on-change="uploadImage" :disabled="uploading || saving">
          <el-button :loading="uploading">{{ form.imageUrl ? '更换图片' : '上传图片' }}</el-button>
        </el-upload>
        <el-button v-if="form.imageUrl" link :disabled="uploading || saving" @click="form.imageUrl = ''">移除图片</el-button>
        <p class="image-hint">显示在小程序左侧大类名称上方，建议使用正方形 JPG 或 PNG。</p>
      </div>
    </el-form-item>
    <el-form-item label="排序（数字越小越靠前）"><el-input-number v-model="form.sortOrder" :min="0" :max="9999" :precision="0" /></el-form-item><el-form-item label="在个人端显示"><el-switch v-model="form.visible" /></el-form-item><el-button type="primary" :loading="saving" :disabled="uploading" @click="save">保存大类</el-button><el-button :disabled="uploading" @click="edit()">新增大类</el-button></el-form>
  </section>
</template>
<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { listFoodCategories, saveFoodCategory, uploadProductImage } from '@/api/qicai'
const emit = defineEmits(['changed'])
const rows = ref([]), loading = ref(false), saving = ref(false), uploading = ref(false), form = reactive({ name: '', imageUrl: '', sortOrder: 0, visible: true })
let alive = true
const imageSource = url => (import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '') + url
async function uploadImage(file) {
  if (!file.raw || saving.value || uploading.value) return
  uploading.value = true
  try {
    const res = await uploadProductImage(file.raw)
    if (alive) form.imageUrl = res.data.imageUrl
  } catch (error) {
    if (alive && !error.qicaiHandled) ElMessage.error(error.message)
  } finally {
    uploading.value = false
  }
}
function edit(row) { if (saving.value || uploading.value) return; Object.keys(form).forEach(k => delete form[k]); Object.assign(form, row ? { ...row, visible: Boolean(row.visible) } : { name: '', imageUrl: '', sortOrder: 0, visible: true }) }
async function load() { loading.value = true; try { const res = await listFoodCategories(); if (alive) rows.value = res.data } catch(e) { if (!e.qicaiHandled) ElMessage.error(e.message) } finally { loading.value = false } }
async function save() { if (saving.value || uploading.value) return; if (!form.name.trim()) return ElMessage.warning('请填写大类名称'); saving.value = true; try { const res = await saveFoodCategory(form); if (!alive) return; Object.assign(form, res.data, { visible: Boolean(res.data.visible) }); ElMessage.success('食品大类已保存'); emit('changed'); await load() } catch(e) { if (!e.qicaiHandled) ElMessage.error(e.message); await load() } finally { saving.value = false } }
onMounted(load); onBeforeUnmount(() => { alive = false })
</script>

<style scoped>
.category-thumb, .category-preview { width: 42px; height: 42px; object-fit: cover; border-radius: 6px; vertical-align: middle; }
.category-preview { display: block; width: 80px; height: 80px; margin-bottom: 10px; }
.image-hint { font-size: 13px; color: var(--el-text-color-secondary); margin: 6px 0 0; }
</style>
