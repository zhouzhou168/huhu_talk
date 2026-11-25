import { randomBytes } from "node:crypto"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"

import { isParentId } from "@/lib/parents"
import type { ParentId } from "@/lib/types"
import { getConfig } from "@/lib/server/config"
import { ProviderError } from "@/lib/server/errors"
import { probeDuration, transcodeToWav } from "@/lib/server/ffmpeg"
import { cloneVoice, deleteRemoteVoice } from "@/lib/server/providers"
import {
  buildStatus,
  readMeta,
  samplePath,
  voicesDir,
  writeMeta,
} from "@/lib/server/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

const MAX_BYTES = 20 * 1024 * 1024
const EXTENSIONS = new Set(["m4a", "aac", "mp3", "wav", "caf", "mp4", "mpeg"])

function reject(message: string, status = 400) {
  return Response.json({ ok: false, message }, { status })
}

function fileProblem(file: File): string | null {
  const type = file.type.toLowerCase()
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : ""
  const audioLike =
    type.startsWith("audio/") ||
    type === "video/mp4" ||
    type === "application/octet-stream" ||
    type === ""
  if (!audioLike) return "请上传声音文件，而不是照片或视频。"
  if (ext && !EXTENSIONS.has(ext)) return "请用 m4a、aac、mp3、wav 或 caf。"
  if (!ext && !type.startsWith("audio/") && type !== "video/mp4") {
    return "认不出这个格式。请用 m4a、mp3 或 wav。"
  }
  if (file.size <= 0) return "这个文件是空的。"
  if (file.size > MAX_BYTES) return "文件超过 20MB。大约一分钟的录音就够了。"
  return null
}

function durationNote(seconds: number | null, trimmed: boolean): {
  warning: string | null
  canClone: boolean
} {
  if (trimmed) {
    return { warning: "样本超过 5 分钟，已只用前 5 分钟。", canClone: true }
  }
  if (seconds == null) {
    return {
      warning: "没能读出时长。如果克隆失败，请换一段大约一分钟的录音。",
      canClone: true,
    }
  }
  if (seconds < 10) {
    return {
      warning: "这段不到 10 秒，还不能克隆。请用对宝宝说话的语气，再录大约一分钟。",
      canClone: false,
    }
  }
  if (seconds < 30) {
    return {
      warning: "已经可以克隆。再录到将近一分钟，通常会更像。",
      canClone: true,
    }
  }
  return { warning: null, canClone: true }
}

export async function GET(request: Request) {
  const parent = new URL(request.url).searchParams.get("parent")
  if (!isParentId(parent)) return reject("请选择爸爸或妈妈。")
  try {
    const audio = await readFile(samplePath(parent))
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return reject("还没有这段样本。", 404)
  }
}

export async function DELETE(request: Request) {
  const parent = new URL(request.url).searchParams.get("parent")
  if (!isParentId(parent)) return reject("请选择爸爸或妈妈。")
  const meta = await readMeta()
  const previous = meta[parent]
  if (previous?.clone?.provider === "elevenlabs") {
    await deleteRemoteVoice(previous.clone.voiceId, "elevenlabs")
  }
  await rm(samplePath(parent), { force: true })
  meta[parent] = null
  await writeMeta(meta)
  return Response.json({ ok: true, status: await buildStatus() })
}

export async function POST(request: Request) {
  const form = await request.formData()
  const parent = form.get("parent")
  const file = form.get("file")
  if (!isParentId(parent)) return reject("请选择爸爸或妈妈。")
  if (!(file instanceof File)) return reject("没有找到声音文件。")
  const problem = fileProblem(file)
  if (problem) return reject(problem)

  await mkdir(voicesDir, { recursive: true })
  const incoming = path.join(
    voicesDir,
    `incoming-${parent}-${Date.now()}-${randomBytes(3).toString("hex")}`,
  )
  const output = samplePath(parent)
  let originalDuration: number | null = null
  try {
    await writeFile(incoming, Buffer.from(await file.arrayBuffer()))
    originalDuration = await probeDuration(incoming)
    await transcodeToWav(incoming, output)
  } catch {
    await rm(incoming, { force: true })
    return reject("这段音频没有转成可用的格式。请换 m4a、mp3 或 wav 再试一次。")
  }
  await rm(incoming, { force: true })

  const duration = await probeDuration(output)
  const trimmed = originalDuration != null && originalDuration > 305
  const note = durationNote(duration, trimmed)
  return finishSample(parent, file.name, duration, note.warning, note.canClone)
}

async function finishSample(
  parent: ParentId,
  originalName: string,
  duration: number | null,
  warning: string | null,
  canClone: boolean,
) {
  const config = getConfig()
  const meta = await readMeta()
  const previous = meta[parent]
  let clone: {
    provider: "minimax" | "elevenlabs"
    voiceId: string
    clonedAt: string
  } | null = null
  let cloneError: string | null = null
  if (canClone && (config.provider === "minimax" || config.provider === "elevenlabs")) {
    try {
      const voiceId = await cloneVoice(parent, samplePath(parent))
      if (
        previous?.clone &&
        previous.clone.provider === "elevenlabs" &&
        previous.clone.voiceId !== voiceId
      ) {
        await deleteRemoteVoice(previous.clone.voiceId, "elevenlabs")
      }
      clone = {
        provider: config.provider,
        voiceId,
        clonedAt: new Date().toISOString(),
      }
    } catch (error) {
      cloneError =
        error instanceof ProviderError
          ? error.message
          : "克隆没有成功。样本已经保存，可以稍后再试。"
      console.error(
        "clone failed",
        error instanceof ProviderError ? error.detail : error,
      )
    }
  } else if (config.provider === "preview" && canClone) {
    warning = warning
      ? `${warning} 样本已保存。配好密钥后即可克隆。`
      : "样本已保存。还没有密钥，所以先用预览声音。"
  }

  meta[parent] = {
    file: `${parent}.wav`,
    originalName: originalName.slice(0, 120),
    durationSec: duration ? Math.round(duration) : 0,
    uploadedAt: new Date().toISOString(),
    warning,
    clone,
    cloneError,
  }
  await writeMeta(meta)
  return Response.json({
    ok: true,
    warning,
    cloneError,
    cloned: Boolean(clone),
    status: await buildStatus(),
  })
}
