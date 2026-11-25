import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"

import { hashText } from "@/lib/hash"
import { voiceLabel } from "@/lib/parents"
import type { ParentId, ProviderName, VoiceMode } from "@/lib/types"
import { getConfig, serviceMessage, type AppConfig } from "@/lib/server/config"
import type { ParentVoiceState, VoiceStatus } from "@/lib/types"

export const dataDir = path.join(process.cwd(), "data")
export const voicesDir = path.join(dataDir, "voices")
export const audioDir = path.join(dataDir, "audio")
const metaPath = path.join(voicesDir, "meta.json")

export type StoredClone = {
  provider: Exclude<ProviderName, "preview">
  voiceId: string
  clonedAt: string
}

export type StoredParent = {
  file: string
  originalName: string
  durationSec: number
  uploadedAt: string
  warning: string | null
  clone: StoredClone | null
  cloneError: string | null
}

export type VoiceMeta = Record<ParentId, StoredParent | null>

const emptyMeta = (): VoiceMeta => ({ dad: null, mom: null })

export async function ensureDirs(): Promise<void> {
  await mkdir(voicesDir, { recursive: true })
  await mkdir(audioDir, { recursive: true })
}

export async function readMeta(): Promise<VoiceMeta> {
  try {
    const raw = await readFile(metaPath, "utf8")
    const parsed = JSON.parse(raw) as Partial<VoiceMeta>
    return {
      dad: parsed.dad ?? null,
      mom: parsed.mom ?? null,
    }
  } catch {
    return emptyMeta()
  }
}

export async function writeMeta(meta: VoiceMeta): Promise<void> {
  await ensureDirs()
  const tmp = `${metaPath}.tmp`
  await writeFile(tmp, JSON.stringify(meta, null, 2))
  await rename(tmp, metaPath)
}

export function samplePath(parent: ParentId): string {
  return path.join(voicesDir, `${parent}.wav`)
}

export function fingerprintFor(
  parent: ParentId,
  stored: StoredParent | null,
  config: AppConfig,
): string {
  if (config.provider === "preview") return "preview"
  const cloned =
    stored?.clone && stored.clone.provider === config.provider
      ? stored.clone.voiceId
      : `standard:${config.provider === "minimax" ? config.minimax.preview[parent] : config.eleven.preview[parent]}`
  const model = config.provider === "minimax" ? config.minimax.model : config.eleven.model
  const speed = config.provider === "minimax" ? config.minimax.speed : config.eleven.speed
  return hashText([config.provider, model, String(speed), parent, cloned].join("|"))
}

export function modeFor(stored: StoredParent | null, config: AppConfig): VoiceMode {
  if (config.provider === "preview") return "preview"
  if (stored?.clone && stored.clone.provider === config.provider) return "clone"
  return "standard"
}

export async function buildStatus(): Promise<VoiceStatus> {
  const config = getConfig()
  const meta = await readMeta()
  const parents = {} as VoiceStatus["parents"]
  for (const parent of ["dad", "mom"] as const) {
    const stored = meta[parent]
    const mode = modeFor(stored, config)
    const state: ParentVoiceState = {
      hasSample: Boolean(stored),
      durationSec: stored?.durationSec ?? null,
      uploadedAt: stored?.uploadedAt ?? null,
      cloned: mode === "clone",
      cloneError: stored?.cloneError ?? null,
      warning: stored?.warning ?? null,
      fingerprint: fingerprintFor(parent, stored, config),
      mode,
      label: voiceLabel(parent, mode),
    }
    parents[parent] = state
  }
  return {
    provider: config.provider,
    requestedProvider: config.requested,
    configured: config.provider !== "preview",
    misconfigured: config.misconfigured,
    message: serviceMessage(config),
    parents,
  }
}

export function audioCachePaths(key: string): { audio: string; meta: string } {
  const safe = key.replace(/[^a-z0-9-]/gi, "").slice(0, 80)
  return {
    audio: path.join(audioDir, `${safe}.mp3`),
    meta: path.join(audioDir, `${safe}.json`),
  }
}

export type CachedAudioMeta = {
  key: string
  storyId: string
  parent: ParentId
  mode: Exclude<VoiceMode, "preview">
  fingerprint: string
  createdAt: string
}

export async function readCachedAudio(key: string): Promise<{
  audio: Buffer
  meta: CachedAudioMeta
} | null> {
  const paths = audioCachePaths(key)
  try {
    const [audio, raw] = await Promise.all([
      readFile(paths.audio),
      readFile(paths.meta, "utf8"),
    ])
    return { audio, meta: JSON.parse(raw) as CachedAudioMeta }
  } catch {
    return null
  }
}

export async function writeCachedAudio(
  key: string,
  audio: Buffer,
  meta: CachedAudioMeta,
): Promise<void> {
  await ensureDirs()
  const paths = audioCachePaths(key)
  const tmpAudio = `${paths.audio}.tmp`
  const tmpMeta = `${paths.meta}.tmp`
  await writeFile(tmpAudio, audio)
  await writeFile(tmpMeta, JSON.stringify(meta))
  await rename(tmpAudio, paths.audio)
  await rename(tmpMeta, paths.meta)
}

export async function deleteCachedAudio(key: string): Promise<void> {
  const paths = audioCachePaths(key)
  const { rm } = await import("node:fs/promises")
  await rm(paths.audio, { force: true })
  await rm(paths.meta, { force: true })
}
