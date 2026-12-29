import { onMounted, onBeforeUnmount, onActivated, onDeactivated, watch } from 'vue'

// Fetch fresh rows in place. A hidden or cached page retains its UI but does no
// work until the operator comes back. Never schedule a form submission here.
export function useLiveRefresh(read, intervalMs, loading) {
  let timer, active = false, running = false, queued = false
  // A reconnect or a payment can arrive during a previous request. Coalesce
  // these events into a single follow-up, after the current view has settled.
  async function refresh() {
    if (!active || document.hidden || !navigator.onLine) return
    if (running || loading.value) { queued = true; return }
    queued = false
    running = true
    try { await read() } finally {
      running = false
      if (queued) refresh()
    }
  }
  watch(loading, busy => { if (!busy && queued && !running) refresh() })
  function start() {
    if (active) return
    active = true
    timer = window.setInterval(refresh, intervalMs)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
  }
  function stop() {
    active = false
    queued = false
    clearInterval(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('online', refresh)
    window.removeEventListener('pageshow', refresh)
  }
  onMounted(start)
  onActivated(() => { if (!active) { start(); refresh() } })
  onDeactivated(stop)
  onBeforeUnmount(stop)
  return refresh
}
