const CHARS_PER_SECOND = 3.1

export function normalizeStoryText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function spokenChars(text: string): number {
  return text.replace(/\s/g, "").length
}

export function estimateSeconds(text: string): number {
  return Math.max(15, Math.round(spokenChars(text) / CHARS_PER_SECOND))
}

export function formatDuration(seconds: number): string {
  if (seconds < 50) return "不到 1 分钟"
  if (seconds < 95) return "约 1 分钟"
  if (seconds < 155) return "约 2 分钟"
  return "约 3 分钟"
}

export function splitSentences(text: string): string[] {
  const compact = normalizeStoryText(text).replace(/\n+/g, "")
  const parts = compact
    .split(/(?<=[。！？])/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length > 0) return parts
  const fallback = compact.trim()
  return fallback ? [fallback] : []
}

export function splitParagraphs(text: string): string[] {
  return normalizeStoryText(text)
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** MiniMax pauses with <#seconds#> between speakable stretches. */
export function toMinimaxText(text: string): string {
  return splitParagraphs(text).join("<#0.55#>\n")
}
