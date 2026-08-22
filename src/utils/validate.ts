/**
 * @param path - url path
 */
export function isExternal(path: string): boolean {
  return /^(https?:|mailto:|tel:)/.test(path)
}

/**
 * @param str - input string
 */
export function validUsername(str: unknown): boolean {
  return typeof str === 'string' && str.trim().length > 0
}
