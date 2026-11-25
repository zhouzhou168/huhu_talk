import { isParentId } from "@/lib/parents"
import { getConfig } from "@/lib/server/config"
import { ProviderError } from "@/lib/server/errors"
import { cloneVoice, deleteRemoteVoice } from "@/lib/server/providers"
import { buildStatus, readMeta, samplePath, writeMeta } from "@/lib/server/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { parent?: unknown } | null
  const parent = body?.parent
  if (!isParentId(parent)) {
    return Response.json({ ok: false, message: "请选择爸爸或妈妈。" }, { status: 400 })
  }
  const config = getConfig()
  if (config.provider === "preview") {
    return Response.json(
      {
        ok: false,
        message: config.misconfigured
          ? "密钥没有读到，还不能克隆。请检查 .env.local 后重新启动。"
          : "还没有配置语音密钥，所以先保存样本，用预览声音讲故事。",
        status: await buildStatus(),
      },
      { status: 400 },
    )
  }
  const meta = await readMeta()
  const stored = meta[parent]
  if (!stored) {
    return Response.json(
      { ok: false, message: "还没有声音样本。先上传一段大约一分钟的录音。" },
      { status: 400 },
    )
  }
  if (stored.durationSec > 0 && stored.durationSec < 10) {
    return Response.json(
      { ok: false, message: "样本不到 10 秒，请再录一段长一点的。" },
      { status: 400 },
    )
  }
  try {
    const voiceId = await cloneVoice(parent, samplePath(parent))
    if (
      stored.clone &&
      stored.clone.provider === "elevenlabs" &&
      stored.clone.voiceId !== voiceId
    ) {
      await deleteRemoteVoice(stored.clone.voiceId, "elevenlabs")
    }
    meta[parent] = {
      ...stored,
      clone: {
        provider: config.provider,
        voiceId,
        clonedAt: new Date().toISOString(),
      },
      cloneError: null,
    }
    await writeMeta(meta)
    return Response.json({ ok: true, status: await buildStatus() })
  } catch (error) {
    const message =
      error instanceof ProviderError
        ? error.message
        : "克隆没有成功。样本还在，可以稍后再试。"
    meta[parent] = { ...stored, cloneError: message }
    await writeMeta(meta)
    console.error("clone retry failed", error instanceof ProviderError ? error.detail : error)
    return Response.json(
      { ok: false, message, status: await buildStatus() },
      { status: 502 },
    )
  }
}
