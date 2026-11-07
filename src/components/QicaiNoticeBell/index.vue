<template><router-link v-if="user.roles.includes('admin')" to="/qicai/notices" class="notice-link" aria-label="订单消息"><el-badge :value="unread" :max="99" :hidden="!unread"><span>消息</span></el-badge></router-link></template>
<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { ElNotification } from 'element-plus'
import { useRouter } from 'vue-router'
import { noticeSummary } from '@/api/qicai'
import { getToken } from '@/utils/auth'
import useUserStore from '@/store/modules/user'
const user = useUserStore(), router = useRouter(), unread = ref(0)
let timer, pending = false, token = '', latest, blocked = false, disposed = false
async function refresh() {
  if (pending || disposed || document.hidden || !user.roles.includes('admin')) return
  const current = getToken() || ''
  if (current !== user.token) { unread.value = 0; return }
  if (current !== token) { token = current; latest = undefined; blocked = false; unread.value = 0 }
  if (!current || blocked) return
  pending = true
  try { const response = await noticeSummary(); if (disposed || current !== getToken()) return
    const data = response.data; unread.value = data.unread
    if (data.unread && (latest === undefined || data.latestId > latest) && router.currentRoute.value.path !== '/qicai/notices') ElNotification({ title: '新订单消息', message: `有${data.unread}条未读消息，点击查看`, duration: 5000, onClick: () => { if (current === getToken()) router.push('/qicai/notices') } })
    latest = data.latestId
  } catch (e) { if (e.status === 401 && current === getToken()) { blocked = true; unread.value = 0 } }
  finally { pending = false }
}
watch(() => user.token, () => { unread.value = 0; latest = undefined; token = ''; refresh() })
onMounted(() => { refresh(); timer = setInterval(refresh, 15000); document.addEventListener('visibilitychange', refresh); window.addEventListener('qicai-notices-read', refresh) })
onBeforeUnmount(() => { disposed = true; clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('qicai-notices-read', refresh) })
</script>
<style scoped>.notice-link { display:inline-flex; align-items:center; height:50px; padding:0 22px; color:inherit; font-size:14px; }.notice-link:focus-visible { outline:2px solid var(--el-color-primary); outline-offset:-4px; }</style>
