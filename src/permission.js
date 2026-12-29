import router from './router'
import { ElMessage } from 'element-plus'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import { getToken } from '@/utils/auth'
import { isHttp, isPathMatch } from '@/utils/validate'
import { isRelogin } from '@/utils/request'
import useUserStore from '@/store/modules/user'
import useSettingsStore from '@/store/modules/settings'
import usePermissionStore from '@/store/modules/permission'

NProgress.configure({ showSpinner: false })

const whiteList = ['/login', '/register']

const isWhiteList = (path) => {
  return whiteList.some(pattern => isPathMatch(pattern, path))
}

router.beforeEach((to, from, next) => {
  NProgress.start()
  // Each workbench uses its own restricted session, independent of the admin login.
  if (to.path === '/courier-workbench' || to.path === '/warehouse-partner') { next(); return }
  const expectedToken = getToken() || ''
  if ((useUserStore().token || '') !== expectedToken) { next(false); location.reload(); return }
  if (getToken()) {
    to.meta.title && useSettingsStore().setTitle(to.meta.title)
    /* has token*/
    if (to.path === '/login') {
      next({ path: '/' })
      NProgress.done()
    } else if (isWhiteList(to.path)) {
      next()
    } else {
      if (useUserStore().roles.length === 0) {
        isRelogin.show = true
        // 判断当前用户是否已拉取完user_info信息
        useUserStore().getInfo().then(() => {
          isRelogin.show = false
          if (expectedToken !== (getToken() || '')) { next(false); return }
          return usePermissionStore().generateRoutes().then(accessRoutes => {
            if (expectedToken !== (getToken() || '')) { next(false); return }
            // 根据roles权限生成可访问的路由表
            accessRoutes.forEach(route => {
              if (!isHttp(route.path)) {
                router.addRoute(route) // 动态添加可访问路由表
              }
            })
            next({ ...to, replace: true }) // hack方法 确保addRoutes已完成
          })
        }).catch(err => {
          if (err?.qicaiAuthExpired) { isRelogin.show = false; NProgress.done(); next(false); return }
          if (err?.qicaiSessionChanged || expectedToken !== (getToken() || '')) { isRelogin.show = false; next(false); return }
          return useUserStore().logOut(expectedToken).then(cleared => {
            if (!cleared) { next(false); return }
            ElMessage.error(err)
            next({ path: '/' })
          }).catch(error => { isRelogin.show = false; ElMessage.error(error.message || '会话清理失败，请刷新页面'); next(false) })
        })
      } else if (useUserStore().roles.includes('qicai_sales') && !useUserStore().roles.includes('admin') && to.path !== '/sales-reviews' && !to.path.startsWith('/user/profile')) {
        next('/sales-reviews')
      } else {
        next()
      }
    }
  } else {
    // 没有token
    if (isWhiteList(to.path)) {
      // 在免登录白名单，直接进入
      next()
    } else {
      next({ path: '/login', query: { redirect: to.fullPath } })
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  NProgress.done()
})
