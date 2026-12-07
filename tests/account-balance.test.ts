import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccountBalance } from '../packages/server/account'

const h = vi.hoisted(() => ({ fetch: vi.fn() }))

vi.mock('ofetch', () => ({ $fetch: h.fetch }))

describe('account balance client', () => {
  beforeEach(() => h.fetch.mockReset())

  it('calls GET /v1/account/me with Bearer token and returns coin balance', async () => {
    h.fetch.mockResolvedValueOnce({ coin: 42 })

    await expect(getAccountBalance('https://api.yunle.fun/', 'oidc-jwt')).resolves.toBe(42)

    expect(h.fetch).toHaveBeenCalledExactlyOnceWith('https://api.yunle.fun/v1/account/me', {
      method: 'GET',
      headers: { Authorization: 'Bearer oidc-jwt' },
    })
  })

  it('defaults non-numeric coin values to 0', async () => {
    h.fetch.mockResolvedValueOnce({})

    await expect(getAccountBalance('https://api.yunle.fun', 'oidc-jwt')).resolves.toBe(0)
  })
})
