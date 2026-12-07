import type { MaybeRefOrGetter } from 'vue'
import { toPublicAvatarUrl } from '~/utils/avatar'

/** 同步解析公开头像 URL，不创建临时签名 */
export function useAvatarUrl(source: MaybeRefOrGetter<string | null | undefined>) {
  const config = useRuntimeConfig()
  const envId = String(config.public.cloudbaseEnvId || '')
  const publicStorageOrigin = String(config.public.cloudbaseStoragePublicOrigin || '')
  return computed(() =>
    toPublicAvatarUrl(toValue(source), envId, publicStorageOrigin) || undefined,
  )
}
