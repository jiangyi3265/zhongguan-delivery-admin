<template>
  <span v-if="returning != null" class="purchase-badge" :class="{ repeat: Boolean(Number(returning)) }">
    {{ Number(returning) ? '老客户' : '新客户' }}
  </span>
</template>

<script setup>
defineProps({ returning: [Boolean, Number] })
</script>

<style scoped>
.purchase-badge {
  display: inline-block;
  margin-left: 7px;
  padding: 1px 6px;
  border-radius: 4px;
  color: #126447;
  background: #e3f4e9;
  font-size: 12px;
  font-weight: 600;
  line-height: 19px;
  vertical-align: middle;
  white-space: nowrap;
}
.repeat { color: #36528b; background: #e7eefc; }
</style>
