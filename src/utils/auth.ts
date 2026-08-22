import Cookies from 'js-cookie'

const TokenKey = 'personal_tool_set_token'

// SameSite=Strict 防止 CSRF；path=/ 保证同站点内一致
const cookieOptions: Cookies.CookieAttributes = {
  sameSite: 'Strict',
  path: '/'
}

export function getToken(): string | undefined {
  return Cookies.get(TokenKey)
}

export function setToken(token: string): string | undefined {
  return Cookies.set(TokenKey, token, cookieOptions)
}

export function removeToken(): void {
  Cookies.remove(TokenKey, { path: '/' })
}
