import { ElMessageBox } from 'element-plus'

let checking = false

// A login or data refresh can occur in a long-lived tab without a document request.
// Compare the entry bundle from the same origin. Never interrupt a form automatically.
export async function checkAdminUpdate() {
  if (!import.meta.env.PROD || checking) return
  const selector = 'script[type="module"][src^="/static/js/index-"]'
  const current = document.querySelector(selector)?.getAttribute('src')
  if (!current) return
  checking = true
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch('/index.html', {
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: controller.signal
    })
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return
    const entry = new DOMParser().parseFromString(await response.text(), 'text/html')
    const latest = entry.querySelector(selector)?.getAttribute('src')
    if (!latest || latest === current) return
    await ElMessageBox.confirm('重新加载后即可使用新版后台。如有未保存的内容，请先点“稍后”并保存。', '后台有新版本', {
      confirmButtonText: '重新加载', cancelButtonText: '稍后', closeOnClickModal: false
    })
    window.location.reload()
  } catch {
    // A cancelled prompt or unavailable entry must not block login or data refresh.
  } finally {
    clearTimeout(timeout)
    checking = false
  }
}
