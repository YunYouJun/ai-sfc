import { describe, expect, it } from 'vitest'
import { toPublicAvatarUrl } from '../app/utils/avatar'

describe('avatar helpers', () => {
  const envId = 'yunlefun-8g7ybcxc7345c490'
  const bucket = '7975-yunlefun-8g7ybcxc7345c490-1325586649'
  const publicOrigin = `https://${bucket}.tcb.qcloud.la`

  it('应该将 CloudBase fileID 同步解析为公开头像地址', () => {
    const fileID = `cloud://${envId}.${bucket}/avatars/user-1.jpg`
    expect(toPublicAvatarUrl(fileID, envId, publicOrigin)).toBe(`${publicOrigin}/avatars/user-1.jpg`)
  })

  it('应该将带签名参数的旧 CloudBase 头像地址还原为公开地址', () => {
    const legacyUrl = `https://${bucket}.tcb.qcloud.la/avatars/user-1.jpg?sign=stale`
    expect(toPublicAvatarUrl(legacyUrl, envId, publicOrigin)).toBe(`${publicOrigin}/avatars/user-1.jpg`)
  })

  it('应该直接使用第三方头像地址', () => {
    const url = 'https://avatars.githubusercontent.com/u/1?v=4'
    expect(toPublicAvatarUrl(url, envId, publicOrigin)).toBe(url)
  })
})
