import router from '@/router'
import { ElMessageBox, } from 'element-plus'
import { login, logout, getInfo } from '@/api/login'
import { getToken, setToken, removeToken } from '@/utils/auth'
import { isHttp, isEmpty } from "@/utils/validate"
import defAva from '@/assets/images/profile.jpg'

let loginAttempt = 0
function changedSession() { const error = new Error('登录会话已变化，请刷新页面'); error.qicaiSessionChanged = true; return error }

const useUserStore = defineStore(
  'user',
  {
    state: () => ({
      token: getToken(),
      id: '',
      name: '',
      nickName: '',
      avatar: '',
      roles: [],
      permissions: []
    }),
    actions: {
      clearSession(expectedToken = getToken() || '') {
        if (expectedToken !== (getToken() || '')) return false
        this.token = ''; this.id = ''; this.name = ''; this.nickName = ''; this.avatar = ''
        this.roles = []; this.permissions = []; removeToken()
        return true
      },
      // 登录
      login(userInfo) {
        const attempt = ++loginAttempt
        // A new login owns a clean session. Late replies using the old token
        // cannot reject or overwrite the successful replacement login.
        this.clearSession()
        const startingToken = getToken() || ''
        const username = userInfo.username.trim()
        const password = userInfo.password
        const code = userInfo.code
        const uuid = userInfo.uuid
        return new Promise((resolve, reject) => {
          login(username, password, code, uuid).then(res => {
            if (attempt !== loginAttempt || startingToken !== (getToken() || '')) throw changedSession()
            setToken(res.token)
            this.token = res.token
            resolve()
          }).catch(error => {
            reject(error)
          })
        })
      },
      // 获取用户信息
      getInfo() {
        const expectedToken = getToken() || ''
        return new Promise((resolve, reject) => {
          getInfo().then(res => {
            if (expectedToken !== (getToken() || '')) throw changedSession()
            const user = res.user
            let avatar = user.avatar || ""
            if (!isHttp(avatar)) {
              avatar = (isEmpty(avatar)) ? defAva : import.meta.env.VITE_APP_BASE_API + avatar
            }
            if (res.roles && res.roles.length > 0) { // 验证返回的roles是否是一个非空数组
              this.roles = res.roles
              this.permissions = res.permissions
            } else {
              this.roles = ['ROLE_DEFAULT']
            }
            this.id = user.userId
            this.name = user.userName
            this.nickName = user.nickName
            this.avatar = avatar
            /* 初始密码提示 */
            if(res.isDefaultModifyPwd) {
              ElMessageBox.confirm('您的密码还是初始密码，请修改密码！',  '安全提示', {  confirmButtonText: '确定',  cancelButtonText: '取消',  type: 'warning' }).then(() => {
                router.push({ name: 'Profile', params: { activeTab: 'resetPwd' } })
              }).catch(() => {})
            }
            /* 过期密码提示 */
            if(!res.isDefaultModifyPwd && res.isPasswordExpired) {
              ElMessageBox.confirm('您的密码已过期，请尽快修改密码！',  '安全提示', {  confirmButtonText: '确定',  cancelButtonText: '取消',  type: 'warning' }).then(() => {
                router.push({ name: 'Profile', params: { activeTab: 'resetPwd' } })
              }).catch(() => {})
            }
            resolve(res)
          }).catch(error => {
            reject(error)
          })
        })
      },
      // 退出系统
      logOut(expectedToken = getToken() || '') {
        if (expectedToken !== (getToken() || '')) return Promise.resolve(false)
        return logout(expectedToken).catch(() => {}).then(() => this.clearSession(expectedToken))
      }
    }
  })

export default useUserStore
