import { $fetch } from 'ofetch'

export const DEFAULT_YUNLE_API_ORIGIN = 'https://api.yunle.fun'

/** 使用登录用户的 YunLeFun OIDC access_token 读取 /v1/account/me 云币余额。 */
export async function getAccountBalance(apiOrigin: string, token: string): Promise<number> {
  const base = apiOrigin.replace(/\/+$/, '') || DEFAULT_YUNLE_API_ORIGIN
  const account = await $fetch<{ coin?: number }>(`${base}/v1/account/me`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  })
  return typeof account?.coin === 'number' ? account.coin : 0
}
