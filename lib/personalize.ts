import { findBlocked } from "@/lib/safety"

export function sanitizeNickname(input: string | null | undefined): string {
  const value = (input ?? "").trim()
  if (!value || value === "宝宝") return "宝宝"
  if (!/^[\u4e00-\u9fff]{1,8}$/.test(value)) return "宝宝"
  if (findBlocked(value)) return "宝宝"
  return value
}

export function personalize(
  text: string,
  nickname: string | null | undefined,
): string {
  const name = sanitizeNickname(nickname)
  if (name === "宝宝") return text
  return text.replaceAll("宝宝", name)
}
