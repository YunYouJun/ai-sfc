import { describe, expect, it } from 'vitest'
import { mapVerifiedUserInfo, trimTrailingSlash } from '../app/utils/yunle-sso'

describe('yunle auth helpers', () => {
  it('应该把 VerifiedUserInfo 映射为本地展示用户', () => {
    const user = mapVerifiedUserInfo({
      userId: 'user-1',
      preferredUsername: 'yyj',
      name: '云游君',
      email: 'hi@yunle.fun',
      phoneNumber: '13800000000',
      picture: 'https://example.com/avatar.png',
      raw: {
        sub: 'user-1',
      },
    })

    expect(user).toEqual({
      id: 'user-1',
      login: 'yyj',
      nickname: '云游君',
      avatar: 'https://example.com/avatar.png',
      email: 'hi@yunle.fun',
      phone: '13800000000',
      role: 'USER',
      providers: [],
    })
  })

  it('应该保留安全的 cloud:// 头像回退并拒绝危险协议头像', () => {
    const cloudAvatarUser = mapVerifiedUserInfo({
      userId: 'user-cloud',
      nickname: '云小乐',
      raw: {
        sub: 'user-cloud',
        picture: 'cloud://env-1.bucket/avatars/u1.png',
      },
    })
    expect(cloudAvatarUser).toMatchObject({
      id: 'user-cloud',
      nickname: '云小乐',
      avatar: 'cloud://env-1.bucket/avatars/u1.png',
    })

    const unsafeAvatarUser = mapVerifiedUserInfo({
      userId: 'user-xss',
      raw: {
        sub: 'user-xss',
        picture: 'javascript:alert(1)',
      },
    })
    expect(unsafeAvatarUser?.avatar).toBe('')
  })

  it('应该拒绝缺少 userId 的结果并去除末尾斜杠', () => {
    expect(mapVerifiedUserInfo({ userId: '', raw: {} })).toBeNull()
    expect(mapVerifiedUserInfo(null)).toBeNull()
    expect(trimTrailingSlash('https://www.yunle.fun///')).toBe('https://www.yunle.fun')
  })
})
