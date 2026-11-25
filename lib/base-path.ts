/** Public path. Underscores cannot appear in a DNS hostname, so the live URL uses this path. */
export const basePath = "/huhu_talk"

export function withBase(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`
  if (suffix === "/") return basePath
  return `${basePath}${suffix}`
}
