const BLOCKED = [
  "鬼",
  "怪物",
  "妖怪",
  "魔鬼",
  "可怕",
  "害怕",
  "吓人",
  "惊吓",
  "恐怖",
  "噩梦",
  "哭",
  "疼",
  "痛",
  "血",
  "死",
  "杀",
  "毒",
  "枪",
  "凶",
  "狼",
  "蛇",
  "讨厌",
  "丢掉",
  "不见了",
  "独自一人",
  "发火",
  "生气",
  "打人",
  "打架",
]

export function findBlocked(text: string): string | null {
  for (const word of BLOCKED) {
    if (text.includes(word)) return word
  }
  return null
}

export function storySafetyError(text: string): string | null {
  const normalized = text.replace(/\s/g, "")
  if (!normalized) return "故事还是空的。"
  if (normalized.length < 40) return "再写长一点点。短短几句，慢慢重复，就很好。"
  if (normalized.length > 1200) {
    return "这段有点长。三个月的宝宝，听一两分钟就够了。"
  }
  if (!/[\u4e00-\u9fff]/.test(normalized)) return "请用中文来写。"
  if (findBlocked(text)) {
    return "里面有不太适合小宝宝的词。换成软软的、短短的句子吧。"
  }
  return null
}

export function cleanPhrase(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (trimmed.length > 16) return null
  if (!/^[\u4e00-\u9fff0-9]{1,16}$/.test(trimmed)) return null
  if (findBlocked(trimmed)) return null
  return trimmed
}
