<template>
  <div class="directory" :aria-label="title">
    <div class="head">
      <h3>{{ title }} <small>{{ groups.length }}</small></h3>
      <slot />
    </div>
    <el-empty v-if="!groups.length" :description="empty" :image-size="64" />
    <button v-for="group in groups" :key="group.id" type="button" class="entry" @click="$emit('open',group)">
      <span class="symbol" aria-hidden="true">
        <el-icon><Location v-if="unit === '仓'"/><FolderOpened v-else /></el-icon>
        <img v-if="group.image" :key="group.image" :src="group.image" loading="lazy" alt="" @error="$event.target.hidden = true" />
      </span>
      <span class="name">{{ group.name }}<small v-if="group.hidden">C 端隐藏</small></span>
      <span class="count">{{ group.total }} <span>{{ unit }}</span></span>
      <span class="summary">{{ group.summary }}</span>
      <el-icon class="arrow"><ArrowRight /></el-icon>
    </button>
  </div>
</template>

<script setup>
import { ArrowRight, FolderOpened, Location } from '@element-plus/icons-vue'
defineProps({ title: String, groups: Array, unit: String, empty: String })
defineEmits(['open'])
</script>

<style scoped>
.directory { container-type: inline-size; color: #26382e; }
.head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
h3 { font-size: 18px; margin: 0; }
h3 small { margin-left: 5px; color: #68746a; font-size: 14px; font-weight: 500; }
.entry { display: grid; align-items: center; width: 100%; grid-template-columns: 42px minmax(0,1fr) minmax(75px,14%) minmax(210px,30%) 16px; text-align: left; gap: 16px; padding: 15px 12px; border: 0; border-top: 1px solid #e2e6de; background: transparent; font: inherit; color: inherit; cursor: pointer; font-variant-numeric: tabular-nums; }
.entry:hover, .entry:focus-visible { background: #f1f5ed; }
.entry:focus-visible { outline: 2px solid #58745a; outline-offset: -2px; }
.symbol { background: #e7eee3; display: grid; place-items: center; width: 42px; height: 42px; border-radius: 9px; color: #41654b; font-size: 21px; overflow: hidden; }
.symbol { position: relative; }
.symbol img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.name { font-size: 16px; font-weight: 650; overflow-wrap: anywhere; }
.name small { display: inline-block; font-size: 12px; color: #805d35; padding-left: 8px; font-weight: 500; }
.count { font-weight: 650; font-size: 16px; text-align: right; }
.summary, .count span { color: #5a685f; font-weight: 400; font-size: 14px; }
.summary { text-align: right; overflow-wrap: anywhere; }
.arrow { color: #647967; transition: transform .15s; }
.entry:hover .arrow { transform: translateX(3px); }
@container (max-width: 610px) {
  .entry { grid-template-columns: 38px minmax(0,1fr) auto 14px; gap: 5px 10px; padding: 12px 3px; }
  .symbol { width: 38px; height: 38px; grid-row: 1 / 3; }
  .summary { grid-column: 2 / 4; text-align: left; font-size: 13px; }
  .arrow { grid-column: 4; grid-row: 1 / 3; }
}
</style>
