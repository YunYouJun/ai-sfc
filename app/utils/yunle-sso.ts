import type { VerifiedUserInfo } from '@yunlefun/auth/client'

export const defaultYunleSiteOrigin = 'https://www.yunle.fun'

export interface YunleUser {
  id: string
  login: string
  nickname: string
  avatar: string
  email: string
  phone: string
  role: string
  providers: string[]
}

export function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '')
}

export function readString(value: unknown) {
  return typeof value === 'string' ? value : ''
}

/** 把 @yunlefun/auth 的 VerifiedUserInfo 映射为本地展示用户 */
export function mapVerifiedUserInfo(info?: VerifiedUserInfo | null): YunleUser | null {
  const id = readString(info?.userId).trim()
  if (!info || !id)
    return null

  const email = readString(info.email).trim()
  const phone = readString(info.phoneNumber).trim()
  const login = readString(info.preferredUsername).trim()
  const nickname = readString(info.name).trim() || readString(info.nickname).trim() || login
  const rawPicture = readString(info.raw?.picture).trim()
  const avatar = readString(info.picture).trim()
    || (rawPicture.startsWith('cloud://') ? rawPicture : '')

  return {
    id,
    login,
    nickname,
    avatar,
    email,
    phone,
    role: 'USER',
    providers: [],
  }
}
