import type { SprintFestivalCouplets } from '~~/packages/ai/src'

const HISTORY_STORAGE_PREFIX = 'ai-sfc:couplet-history:'
const MAX_HISTORY_ITEMS = 100

export interface CoupletHistoryItem {
  _id: string
  couplets: SprintFestivalCouplets
  prompt: string
  isFavorite: boolean
  createdAt: number
}

function readStoredHistory(key: string): CoupletHistoryItem[] {
  if (!import.meta.client)
    return []
  try {
    const raw = localStorage.getItem(key)
    if (!raw)
      return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed as CoupletHistoryItem[] : []
  }
  catch {
    return []
  }
}

function writeStoredHistory(key: string, next: CoupletHistoryItem[]) {
  if (!import.meta.client)
    return
  try {
    localStorage.setItem(key, JSON.stringify(next.slice(0, MAX_HISTORY_ITEMS)))
  }
  catch (error) {
    console.error('[couplet-history] persist', error)
  }
}

/**
 * 登录用户「我的春联」历史/收藏（按用户 ID 存储在浏览器本地）。
 */
export const useCoupletHistoryStore = defineStore('couplet-history', () => {
  const userStore = useUserStore()
  const items = ref<CoupletHistoryItem[]>([])
  const loading = ref(false)

  function storageKey(): string | null {
    const uid = userStore.user?.id
    return userStore.isAuthenticated && uid ? `${HISTORY_STORAGE_PREFIX}${uid}` : null
  }

  /** 生成成功后保存（仅登录态）；失败静默——历史是增值能力，不应阻断主流程 */
  async function save(couplets: SprintFestivalCouplets, prompt: string) {
    const key = storageKey()
    if (!key)
      return
    const nextItem: CoupletHistoryItem = {
      _id: globalThis.crypto.randomUUID(),
      couplets,
      prompt: prompt.slice(0, 500),
      isFavorite: false,
      createdAt: Date.now(),
    }
    const existing = readStoredHistory(key)
    const updated = [nextItem, ...existing].slice(0, MAX_HISTORY_ITEMS)
    items.value = updated
    writeStoredHistory(key, updated)
  }

  async function refresh(limit = 50) {
    const key = storageKey()
    if (!key) {
      items.value = []
      return
    }
    loading.value = true
    try {
      const stored = readStoredHistory(key)
      items.value = stored
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, limit)
    }
    finally {
      loading.value = false
    }
  }

  async function toggleFavorite(item: CoupletHistoryItem) {
    const key = storageKey()
    if (!key)
      return
    const next = !item.isFavorite
    item.isFavorite = next
    const updated = items.value.map(entry =>
      entry._id === item._id ? { ...entry, isFavorite: next } : entry,
    )
    items.value = updated
    writeStoredHistory(key, updated)
  }

  async function remove(item: CoupletHistoryItem) {
    const key = storageKey()
    if (!key)
      return
    const updated = items.value.filter(entry => entry._id !== item._id)
    items.value = updated
    writeStoredHistory(key, updated)
  }

  // 登出即清空本地列表
  watch(() => userStore.isAuthenticated, (authed) => {
    if (!authed)
      items.value = []
  })

  return { items, loading, save, refresh, toggleFavorite, remove }
})
