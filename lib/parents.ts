import type { ParentId, VoiceMode } from "@/lib/types"

export const PARENTS: Record<
  ParentId,
  { id: ParentId; label: string; reading: string }
> = {
  dad: { id: "dad", label: "爸爸", reading: "爸爸来讲" },
  mom: { id: "mom", label: "妈妈", reading: "妈妈来讲" },
}

export function isParentId(value: unknown): value is ParentId {
  return value === "dad" || value === "mom"
}

export function voiceLabel(parent: ParentId, mode: VoiceMode): string {
  const who = PARENTS[parent].label
  if (mode === "clone") return `${who}的声音`
  if (mode === "standard") return `标准普通话 · 还不是${who}本人`
  return "预览声音 · 这台设备的普通话"
}

export function voiceShort(mode: VoiceMode): string {
  if (mode === "clone") return "已克隆"
  if (mode === "standard") return "标准预览"
  return "预览"
}
