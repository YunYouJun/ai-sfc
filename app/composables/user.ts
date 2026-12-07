import type { AuthStorage } from '@yunlefun/auth/client'
import type { YunleUser } from '~/utils/yunle-sso'
import { useStorage } from '@vueuse/core'
import { isSilentAuthError } from '@yunlefun/auth/protocol'
import { createBrowserAuthClient } from '@yunlefun/auth/session'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { withTimeout } from '~/utils/promise-timeout'
import {
  defaultYunleSiteOrigin,
  mapVerifiedUserInfo,
  readString,
  trimTrailingSlash,
} from '~/utils/yunle-sso'

const ns = 'ai-sfc'
const SILENT_SESSION_TIMEOUT_MS = 5_000
const DEFAULT_AUTH_ORIGIN = 'https://auth.yunle.fun'
const DEFAULT_API_ORIGIN = 'https://api.yunle.fun'

type AuthStatus = 'idle' | 'checking' | 'authenticated' | 'anonymous' | 'error'

function createClientStorage(): AuthStorage {
  return {
    getItem(key) {
      if (!import.meta.client)
        return null
      try {
        return window.localStorage.getItem(key)
      }
      catch {
        return null
      }
    },
    setItem(key, value) {
      if (!import.meta.client)
        return
      try {
        window.localStorage.setItem(key, value)
      }
      catch {}
    },
    removeItem(key) {
      if (!import.meta.client)
        return
      try {
        window.localStorage.removeItem(key)
      }
      catch {}
    },
  }
}

export const useUserStore = defineStore('user', () => {
  const runtimeConfig = useRuntimeConfig()
  const user = useStorage<YunleUser | null>(`${ns}:yunle-user`, null)
  const lastSyncedAt = useStorage(`${ns}:yunle-user-synced-at`, 0)
  const error = shallowRef('')
  let pendingSync: Promise<YunleUser | null> | null = null

  const authOrigin = computed(() =>
    trimTrailingSlash(readString(runtimeConfig.public.authOrigin) || DEFAULT_AUTH_ORIGIN),
  )
  const authIssuer = computed(() => `${authOrigin.value}/api/auth`)
  const authClientId = computed(() =>
    readString(runtimeConfig.public.authClientId) || 'ai-sfc-web',
  )
  const authRedirectUri = computed(() => {
    const configured = readString(runtimeConfig.public.authRedirectUri)
    if (configured)
      return configured
    return import.meta.client ? new URL('/auth/callback', window.location.origin).toString() : ''
  })
  const apiOrigin = computed(() =>
    trimTrailingSlash(readString(runtimeConfig.public.apiOrigin) || DEFAULT_API_ORIGIN),
  )
  const yunleSiteOrigin = computed(() =>
    trimTrailingSlash(readString(runtimeConfig.public.yunleSiteOrigin) || defaultYunleSiteOrigin),
  )

  const hasSession = shallowRef(false)
  const authClient = createBrowserAuthClient({
    clientId: authClientId.value,
    issuer: authIssuer.value,
    resource: apiOrigin.value,
    redirectUri: () => authRedirectUri.value,
    postLogoutRedirectUri: () => new URL('/', window.location.origin).toString(),
    storage: createClientStorage(),
    storageKey: `${ns}:oidc-session`,
    autoLogin: 'hint',
    stripPlaceholderEmail: true,
    allowLocalhostHttp: import.meta.dev,
    onChange: (next) => {
      hasSession.value = Boolean(next?.accessToken)
    },
  })

  if (import.meta.client)
    hasSession.value = Boolean(authClient.getSession()?.accessToken)

  const status = shallowRef<AuthStatus>(user.value && hasSession.value ? 'authenticated' : 'idle')
  const loading = computed(() => status.value === 'checking')
  const isAuthenticated = computed(() => !!user.value && hasSession.value)
  const displayName = computed(() => user.value?.nickname || user.value?.login || '云乐坊用户')
  const accountLabel = computed(() => {
    if (loading.value)
      return '同步中'
    if (isAuthenticated.value)
      return displayName.value
    if (status.value === 'error')
      return '同步失败'
    return '登录'
  })

  function getYunleUrl(path = '/') {
    return new URL(path, `${yunleSiteOrigin.value}/`).toString()
  }

  function clearUser(nextStatus: AuthStatus) {
    authClient.clearSession()
    user.value = null
    lastSyncedAt.value = 0
    status.value = nextStatus
  }

  /** 取当前 access_token（临近过期时自动用 refresh_token 续期）；未登录或失效返回空串 */
  async function getAccessToken(): Promise<string> {
    if (!import.meta.client)
      return ''
    return (await authClient.getAccessToken()) ?? ''
  }

  /** 恢复并验证本地 OIDC 会话与用户信息 */
  async function syncSilently() {
    if (!import.meta.client)
      return user.value
    if (pendingSync)
      return pendingSync

    pendingSync = (async () => {
      if (!authClient.getSession()?.accessToken) {
        const silent = await authClient.trySilentLogin()
        if (silent) {
          status.value = 'checking'
          return null
        }
        clearUser('anonymous')
        return null
      }

      status.value = 'checking'
      error.value = ''

      const info = await withTimeout(
        authClient.fetchUserInfo(),
        SILENT_SESSION_TIMEOUT_MS,
        'OIDC userinfo timed out',
      )
      if (!info) {
        clearUser('anonymous')
        return null
      }

      const nextUser = mapVerifiedUserInfo(info)
      if (!nextUser) {
        clearUser('error')
        error.value = '云乐坊账号信息不完整'
        return null
      }

      user.value = nextUser
      lastSyncedAt.value = Date.now()
      status.value = 'authenticated'
      return user.value
    })().catch(() => {
      if (hasSession.value && user.value) {
        status.value = 'authenticated'
        return user.value
      }
      clearUser('error')
      error.value = '云乐坊登录状态同步失败'
      return null
    }).finally(() => {
      pendingSync = null
    })

    return pendingSync
  }

  async function login(redirectPath?: string) {
    if (!import.meta.client)
      return user.value

    status.value = 'checking'
    error.value = ''
    try {
      await authClient.login({ returnTo: redirectPath })
    }
    catch {
      clearUser('error')
      error.value = '无法跳转到云乐坊登录页'
    }
    return user.value
  }

  async function completeCallback(search?: string): Promise<{ redirect: string }> {
    const result = await authClient.completeCallback({ search, scrubUrl: true })
    if (!result)
      throw new Error('登录回调参数缺失，请重新登录')
    if (!result.ok) {
      if (result.silent && isSilentAuthError(result.error)) {
        clearUser('anonymous')
        return { redirect: result.returnTo || '/' }
      }
      if (result.error === 'access_denied')
        throw new Error('已取消云乐坊登录授权')
      if (['transaction_expired', 'missing_transaction', 'state_mismatch'].includes(result.error))
        throw new Error('登录校验信息已失效，请重新登录')
      throw new Error('云乐坊登录未完成，请重试')
    }

    const info = await authClient.fetchUserInfo()
    const nextUser = mapVerifiedUserInfo(info)
    if (!nextUser) {
      clearUser('error')
      throw new Error('云乐坊账号信息不完整')
    }

    user.value = nextUser
    lastSyncedAt.value = Date.now()
    status.value = 'authenticated'
    error.value = ''

    return { redirect: result.returnTo }
  }

  async function refresh() {
    return syncSilently()
  }

  async function logout() {
    user.value = null
    lastSyncedAt.value = 0
    status.value = 'idle'
    error.value = ''
    if (!import.meta.client) {
      authClient.clearSession()
      return
    }
    authClient.logout()
  }

  return {
    user,
    status,
    error,
    loading,
    isAuthenticated,
    displayName,
    accountLabel,
    getYunleUrl,
    syncSilently,
    login,
    completeCallback,
    refresh,
    logout,
    getAccessToken,
  }
})

if (import.meta.hot)
  import.meta.hot.accept(acceptHMRUpdate(useUserStore, import.meta.hot))
