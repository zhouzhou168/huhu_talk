import { hashText } from "@/lib/hash"
import { isParentId, voiceLabel } from "@/lib/parents"
import { storySafetyError } from "@/lib/safety"
import { getStory } from "@/lib/stories"
import { normalizeStoryText } from "@/lib/text"
import type { ParentId } from "@/lib/types"
import { getConfig } from "@/lib/server/config"
import { ProviderError } from "@/lib/server/errors"
import { synthesize, targetFor } from "@/lib/server/providers"
import {
  buildStatus,
  deleteCachedAudio,
  fingerprintFor,
  readCachedAudio,
  readMeta,
  writeCachedAudio,
} from "@/lib/server/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

const inflight = new Map<string, Promise<Buffer>>()

type TtsBody = {
  storyId?: unknown
  parent?: unknown
  text?: unknown
  force?: unknown
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as TtsBody | null
  if (!body || !isParentId(body.parent) || typeof body.text !== "string") {
    return json({ message: "没有找到要读的故事。" }, 400)
  }
  const storyId =
    String(body.storyId ?? "story")
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 80) || "story"
  const catalog = getStory(storyId)
  const parent: ParentId = catalog?.fixedParent ?? body.parent
  const text = catalog?.verbatim ? catalog.text : normalizeStoryText(body.text)
  const safety = storySafetyError(text)
  if (safety) return json({ message: safety }, 400)

  const config = getConfig()
  const meta = await readMeta()
  const stored = meta[parent]
  const fingerprint = fingerprintFor(parent, stored, config)
  const key = hashText([storyId, parent, fingerprint, text].join("|"))

  if (config.provider === "preview") {
    return json({
      mode: "preview",
      fingerprint,
      label: voiceLabel(parent, "preview"),
      message: config.misconfigured
        ? "密钥没有读到。先用这台设备的普通话轻轻读。"
        : "还没有配置语音密钥。先用这台设备的普通话轻轻读。",
    })
  }

  if (body.force === true) await deleteCachedAudio(key)
  const cached = body.force === true ? null : await readCachedAudio(key)
  if (cached) {
    return audioResponse(cached.audio, cached.meta.mode, parent, fingerprint, "hit")
  }

  const clonedVoiceId =
    stored?.clone && stored.clone.provider === config.provider
      ? stored.clone.voiceId
      : null
  const target = targetFor(parent, clonedVoiceId)
  const mode = target.cloned ? "clone" : "standard"

  let task = inflight.get(key)
  if (!task) {
    task = synthesize(text, target.voiceId, { verbatim: catalog?.verbatim }).finally(() =>
      inflight.delete(key),
    )
    inflight.set(key, task)
  }

  try {
    const audio = await task
    await writeCachedAudio(key, audio, {
      key,
      storyId,
      parent,
      mode,
      fingerprint,
      createdAt: new Date().toISOString(),
    })
    return audioResponse(audio, mode, parent, fingerprint, "miss")
  } catch (error) {
    const message =
      error instanceof ProviderError
        ? error.message
        : "这次没有生成声音。可以先用预览声音。"
    console.error("tts failed", error instanceof ProviderError ? error.detail : error)
    return json(
      {
        message,
        canPreview: true,
        status: await buildStatus(),
      },
      502,
    )
  }
}

function audioResponse(
  audio: Buffer,
  mode: "clone" | "standard",
  parent: ParentId,
  fingerprint: string,
  cache: "hit" | "miss",
) {
  return new Response(new Uint8Array(audio), {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "X-Voice-Mode": mode,
      "X-Voice-Fingerprint": fingerprint,
      "X-Audio-Cache": cache,
      "X-Voice-Label": encodeURIComponent(voiceLabel(parent, mode)),
    },
  })
}
