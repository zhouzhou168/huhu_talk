import { readFile } from "node:fs/promises"

import { toMinimaxText } from "@/lib/text"
import type { ParentId } from "@/lib/types"
import { getConfig, type AppConfig } from "@/lib/server/config"
import { ProviderError, explainProviderError } from "@/lib/server/errors"
import { isValidVoiceId, newVoiceId } from "@/lib/voice-id"

export type SpeechAudio = {
  audio: Buffer
  voiceId: string
  cloned: boolean
}

const PREVIEW_LINE = "宝宝，我们在这里。轻轻地说晚安。"

function endpoint(base: string, pathname: string, groupId: string): string {
  const url = new URL(pathname, `${base}/`)
  if (groupId) url.searchParams.set("GroupId", groupId)
  return url.toString()
}

async function readJson(response: Response): Promise<{ raw: string; json: Record<string, unknown> }> {
  const raw = await response.text()
  let json: Record<string, unknown> = {}
  try {
    json = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    json = {}
  }
  return { raw, json }
}

function baseStatus(json: Record<string, unknown>): { code: number; message: string } {
  const base = json.base_resp
  if (!base || typeof base !== "object") return { code: 0, message: "" }
  const record = base as { status_code?: number; status_msg?: string }
  return {
    code: Number(record.status_code ?? 0),
    message: String(record.status_msg ?? ""),
  }
}

function throwProvider(status: number, detail: string): never {
  throw new ProviderError(explainProviderError(status, detail), status, detail)
}

async function minimaxUpload(config: AppConfig, wavPath: string): Promise<string> {
  const bytes = await readFile(wavPath)
  const form = new FormData()
  form.set("purpose", "voice_clone")
  form.set("file", new Blob([bytes], { type: "audio/wav" }), "sample.wav")
  const response = await fetch(endpoint(config.minimax.apiBase, "/v1/files/upload", config.minimax.groupId), {
    method: "POST",
    headers: { Authorization: `Bearer ${config.minimax.apiKey}` },
    body: form,
    signal: AbortSignal.timeout(90_000),
  })
  const { raw, json } = await readJson(response)
  if (!response.ok) throwProvider(response.status, raw.slice(0, 280))
  const status = baseStatus(json)
  if (status.code !== 0) throwProvider(status.code, status.message)
  const match = raw.match(/"file_id"\s*:\s*"?(\d+)"?/)
  if (!match) throwProvider(2013, "没有拿到 file_id")
  return match[1]!
}

async function minimaxCloneOnce(
  config: AppConfig,
  fileId: string,
  voiceId: string,
): Promise<void> {
  const body = `{
    "file_id": ${fileId},
    "voice_id": ${JSON.stringify(voiceId)},
    "text": ${JSON.stringify(PREVIEW_LINE)},
    "model": ${JSON.stringify(config.minimax.model)},
    "language_boost": "Chinese",
    "need_noise_reduction": true,
    "need_volume_normalization": true
  }`
  const response = await fetch(endpoint(config.minimax.apiBase, "/v1/voice_clone", config.minimax.groupId), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.minimax.apiKey}`,
      "Content-Type": "application/json",
    },
    body,
    signal: AbortSignal.timeout(120_000),
  })
  const { raw, json } = await readJson(response)
  if (!response.ok) throwProvider(response.status, raw.slice(0, 280))
  const status = baseStatus(json)
  if (status.code !== 0) throwProvider(status.code, status.message || raw.slice(0, 280))
}

export async function cloneVoice(parent: ParentId, wavPath: string): Promise<string> {
  const config = getConfig()
  if (config.provider === "minimax") {
    const fileId = await minimaxUpload(config, wavPath)
    let voiceId = newVoiceId(parent)
    try {
      await minimaxCloneOnce(config, fileId, voiceId)
    } catch (error) {
      const detail = error instanceof ProviderError ? error.detail : ""
      if (!/voice_id|duplicate/i.test(detail)) throw error
      voiceId = newVoiceId(parent)
      await minimaxCloneOnce(config, fileId, voiceId)
    }
    if (!isValidVoiceId(voiceId)) throwProvider(2013, "voice_id invalid")
    return voiceId
  }
  if (config.provider === "elevenlabs") {
    return elevenClone(config, parent, wavPath)
  }
  throw new ProviderError("还没有配置可以克隆的语音服务。", 0)
}

async function elevenClone(config: AppConfig, parent: ParentId, wavPath: string): Promise<string> {
  const bytes = await readFile(wavPath)
  const form = new FormData()
  form.set("name", parent === "dad" ? "轻轻说-爸爸" : "轻轻说-妈妈")
  form.set("description", "Bedtime parent voice")
  form.set("remove_background_noise", "true")
  form.set("files", new Blob([bytes], { type: "audio/wav" }), `${parent}.wav`)
  const response = await fetch(`${config.eleven.apiBase}/v1/voices/add`, {
    method: "POST",
    headers: { "xi-api-key": config.eleven.apiKey },
    body: form,
    signal: AbortSignal.timeout(120_000),
  })
  const { raw, json } = await readJson(response)
  if (!response.ok) throwProvider(response.status, raw.slice(0, 280))
  const voiceId = String(json.voice_id ?? "")
  if (!voiceId) throwProvider(response.status, "没有拿到 voice_id")
  return voiceId
}

export async function deleteRemoteVoice(voiceId: string, provider: "minimax" | "elevenlabs"): Promise<void> {
  if (provider !== "elevenlabs" || !voiceId) return
  const config = getConfig()
  if (!config.eleven.apiKey) return
  if (
    voiceId === config.eleven.preview.dad ||
    voiceId === config.eleven.preview.mom
  ) {
    return
  }
  await fetch(`${config.eleven.apiBase}/v1/voices/${encodeURIComponent(voiceId)}`, {
    method: "DELETE",
    headers: { "xi-api-key": config.eleven.apiKey },
    signal: AbortSignal.timeout(30_000),
  }).catch(() => undefined)
}

type TtsTarget = {
  voiceId: string
  cloned: boolean
}

export function targetFor(parent: ParentId, clonedVoiceId: string | null): TtsTarget {
  const config = getConfig()
  if (config.provider === "minimax") {
    if (clonedVoiceId) return { voiceId: clonedVoiceId, cloned: true }
    return { voiceId: config.minimax.preview[parent], cloned: false }
  }
  if (clonedVoiceId) return { voiceId: clonedVoiceId, cloned: true }
  return { voiceId: config.eleven.preview[parent], cloned: false }
}

async function minimaxSynthesize(
  config: AppConfig,
  text: string,
  voiceId: string,
  withEmotion: boolean,
  verbatim = false,
): Promise<Buffer> {
  const voiceSetting: Record<string, unknown> = {
    voice_id: voiceId,
    speed: config.minimax.speed,
    vol: 1,
    pitch: 0,
  }
  if (withEmotion) voiceSetting.emotion = "calm"
  const response = await fetch(endpoint(config.minimax.apiBase, "/v1/t2a_v2", config.minimax.groupId), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.minimax.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.minimax.model,
      text: verbatim ? text : toMinimaxText(text),
      stream: false,
      language_boost: "Chinese",
      output_format: "hex",
      voice_setting: voiceSetting,
      audio_setting: {
        sample_rate: 32000,
        bitrate: 128000,
        format: "mp3",
        channel: 1,
      },
    }),
    signal: AbortSignal.timeout(120_000),
  })
  const { raw, json } = await readJson(response)
  if (!response.ok) throwProvider(response.status, raw.slice(0, 280))
  const status = baseStatus(json)
  if (status.code !== 0) throwProvider(status.code, status.message || raw.slice(0, 280))
  const data = json.data
  const audioHex =
    data && typeof data === "object" ? String((data as { audio?: unknown }).audio ?? "") : ""
  if (!audioHex) throwProvider(status.code, "没有返回音频")
  const audio = Buffer.from(audioHex, "hex")
  if (audio.length < 64) throwProvider(status.code, "音频太短")
  return audio
}

async function elevenSynthesize(config: AppConfig, text: string, voiceId: string, withSpeed: boolean): Promise<Buffer> {
  const voiceSettings: Record<string, unknown> = {
    stability: 0.62,
    similarity_boost: 0.8,
    style: 0.1,
    use_speaker_boost: true,
  }
  if (withSpeed) voiceSettings.speed = config.eleven.speed
  const response = await fetch(
    `${config.eleven.apiBase}/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": config.eleven.apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: config.eleven.model,
        voice_settings: voiceSettings,
      }),
      signal: AbortSignal.timeout(120_000),
    },
  )
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 280)
    throwProvider(response.status, detail)
  }
  const audio = Buffer.from(await response.arrayBuffer())
  if (audio.length < 64) throwProvider(response.status, "音频太短")
  return audio
}

export async function synthesize(
  text: string,
  voiceId: string,
  options?: { verbatim?: boolean },
): Promise<Buffer> {
  const config = getConfig()
  const spoken = options?.verbatim ? text : undefined
  if (config.provider === "minimax") {
    try {
      return await minimaxSynthesize(config, spoken ?? text, voiceId, true, options?.verbatim)
    } catch (error) {
      const detail = error instanceof ProviderError ? `${error.detail} ${error.message}` : ""
      if (!/emotion/i.test(detail)) throw error
      return minimaxSynthesize(config, spoken ?? text, voiceId, false, options?.verbatim)
    }
  }
  if (config.provider === "elevenlabs") {
    try {
      return await elevenSynthesize(config, text, voiceId, true)
    } catch (error) {
      const detail = error instanceof ProviderError ? error.detail : ""
      if (!/speed/i.test(detail)) throw error
      return elevenSynthesize(config, text, voiceId, false)
    }
  }
  throw new ProviderError("预览模式不在服务器上合成。", 0)
}
