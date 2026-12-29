<template>
  <ul v-if="items?.length" class="task-products" aria-label="配送商品">
    <li v-for="(item, index) in items" :key="index">
      <span>{{ item.productName }}<small v-if="item.sku && item.sku !== item.productName">型号 {{ item.sku }}</small></span>
      <strong>× {{ item.quantity }} {{ item.unit }}</strong>
    </li>
  </ul>
</template>

<script setup>
defineProps({ items: Array })
</script>

<style scoped>
.task-products { padding: 4px 12px; margin: 12px 0; background: #edf2e9; border-radius: 8px; list-style: none; overflow-wrap: anywhere; }
.task-products li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; line-height: 1.5; }
.task-products li + li { border-top: 1px solid #d9e1d4; }
.task-products small { display: block; color: #536458; }
.task-products strong { flex-shrink: 0; max-width: 36%; }
</style>
