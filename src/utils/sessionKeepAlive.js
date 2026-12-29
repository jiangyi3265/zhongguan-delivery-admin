import { onMounted, onBeforeUnmount } from 'vue'

// Only validate an existing login. The server remains authoritative for logout,
// password changes and disabled accounts. Never cache or resubmit credentials.
export function useSessionKeepAlive(currentToken, check, onExpired) {
  let timer, pending = false, active = false
  async function renew() {
    const token = currentToken()
    if (!active || pending || !token || !navigator.onLine) return
    pending = true
    try {
      await check(token)
    } catch (error) {
      if (!active || currentToken() !== token) return
      if ((error.response?.status || error.status) === 401) {
        onExpired?.(error.response?.data?.msg || error.message)
      }
      // An offline or transient network failure does not sign the operator out.
    } finally {
      pending = false
    }
  }
  onMounted(() => {
    active = true
    timer = window.setInterval(renew, 5 * 60 * 1000)
    window.addEventListener('online', renew)
    window.addEventListener('pageshow', renew)
    document.addEventListener('visibilitychange', renew)
  })
  onBeforeUnmount(() => {
    active = false
    clearInterval(timer)
    window.removeEventListener('online', renew)
    window.removeEventListener('pageshow', renew)
    document.removeEventListener('visibilitychange', renew)
  })
}
