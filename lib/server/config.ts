import type { ParentId, ProviderName } from "@/lib/types"

export type ResolvedProvider = {
  provider: ProviderName
  misconfigured: boolean
}

export function resolveProvider(input: {
  requested: string
  minimaxKey: string
  elevenKey: string
}): ResolvedProvider {
  const requested = input.requested.trim().toLowerCase() || "auto"
  if (requested === "preview") return { provider: "preview", misconfigured: false }
  if (requested === "minimax") {
    return input.minimaxKey
      ? { provider: "minimax", misconfigured: false }
      : { provider: "preview", misconfigured: true }
  }
  if (requested === "elevenlabs") {
    return input.elevenKey
      ? { provider: "elevenlabs", misconfigured: false }
      : { provider: "preview", misconfigured: true }
  }
  if (input.minimaxKey) return { provider: "minimax", misconfigured: false }
  if (input.elevenKey) return { provider: "elevenlabs", misconfigured: false }
  return { provider: "preview", misconfigured: false }
}

function clampSpeed(raw: string | undefined, fallback: number): number {
  const value = Number(raw)
  if (!Number.isFinite(value)) return fallback
  return Math.min(1.15, Math.max(0.7, value))
}

export type AppConfig = {
  requested: string
  provider: ProviderName
  misconfigured: boolean
  minimax: {
    apiKey: string
    apiBase: string
    groupId: string
    model: string
    speed: number
    preview: Record<ParentId, string>
  }
  eleven: {
    apiKey: string
    apiBase: string
    model: string
    speed: number
    preview: Record<ParentId, string>
  }
}

export function getConfig(): AppConfig {
  const minimaxKey = process.env.MINIMAX_API_KEY?.trim() ?? ""
  const elevenKey = process.env.ELEVENLABS_API_KEY?.trim() ?? ""
  const requested = process.env.TTS_PROVIDER?.trim() || "auto"
  const resolved = resolveProvider({ requested, minimaxKey, elevenKey })
  const speed = clampSpeed(process.env.TTS_SPEED, 0.86)
  return {
    requested,
    provider: resolved.provider,
    misconfigured: resolved.misconfigured,
    minimax: {
      apiKey: minimaxKey,
      apiBase: (process.env.MINIMAX_API_BASE?.trim() || "https://api.minimax.io").replace(
        /\/$/,
        "",
      ),
      groupId: process.env.MINIMAX_GROUP_ID?.trim() ?? "",
      model: process.env.MINIMAX_TTS_MODEL?.trim() || "speech-2.6-hd",
      speed,
      preview: {
        dad:
          process.env.MINIMAX_PREVIEW_VOICE_DAD?.trim() ||
          "Chinese (Mandarin)_Gentleman",
        mom: process.env.MINIMAX_PREVIEW_VOICE_MOM?.trim() || "female-tianmei",
      },
    },
    eleven: {
      apiKey: elevenKey,
      apiBase: (
        process.env.ELEVENLABS_API_BASE?.trim() || "https://api.elevenlabs.io"
      ).replace(/\/$/, ""),
      model: process.env.ELEVENLABS_MODEL?.trim() || "eleven_multilingual_v2",
      speed,
      preview: {
        dad:
          process.env.ELEVENLABS_PREVIEW_VOICE_DAD?.trim() ||
          "JBFqnCBsd6RMkjVDRZzb",
        mom:
          process.env.ELEVENLABS_PREVIEW_VOICE_MOM?.trim() ||
          "EXAVITQu4vr4xnSDxMaL",
      },
    },
  }
}

export function serviceMessage(config: AppConfig): string {
  if (config.provider === "minimax") {
    return "已配置 MiniMax。上传大约一分钟的普通话后，可以克隆爸爸和妈妈的声音。还没上传时，会用柔和的标准普通话，并标明这不是本人。"
  }
  if (config.provider === "elevenlabs") {
    return "已配置 ElevenLabs。可以克隆上传的声音。普通话效果通常不如 MiniMax。还没上传时，用标准预览声，并会标明。"
  }
  if (config.misconfigured) {
    return "已经指定了语音服务，但没有读到密钥。现在先用这台设备的预览声音，讲故事不会中断。"
  }
  return "现在是预览声音，用这台设备自己的普通话。配好密钥并上传样本后，会换成爸爸或妈妈的克隆声音。"
}
