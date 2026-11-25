"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { useBedtime } from "@/components/bedtime-provider"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { withBase } from "@/lib/base-path"
import { clearClips, countClips } from "@/lib/client/audio-db"
import { PARENTS } from "@/lib/parents"
import { RECORDING_SCRIPTS, RECORDING_TIPS } from "@/lib/scripts"
import { sanitizeNickname } from "@/lib/personalize"
import type { ParentId, VoiceStatus } from "@/lib/types"
import { cn } from "cn"

export function VoiceStudio() {
  const { nickname, setNickname, status, statusError, refreshStatus } = useBedtime()
  const [draftName, setDraftName] = useState(nickname)
  const [savedCount, setSavedCount] = useState<number | null>(null)
  const [busy, setBusy] = useState<ParentId | null>(null)

  useEffect(() => {
    setDraftName(nickname)
  }, [nickname])

  useEffect(() => {
    countClips().then(setSavedCount).catch(() => setSavedCount(null))
  }, [status])

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-heading text-3xl">爸爸和妈妈的声音</h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          各录大约一分钟，用平时对宝宝说话的语气。上传之后，故事会用这个声音来读。
        </p>
      </div>

      <section className="space-y-3 rounded-3xl bg-card px-4 py-4">
        <p className="text-base">{status?.message ?? statusError ?? "正在看语音服务……"}</p>
        <p className="text-sm text-muted-foreground">
          {status?.provider === "preview"
            ? "现在听到的是预览，不是克隆。"
            : "密钥已经配置。没有样本时，会标明这是标准预览声。"}
        </p>
      </section>

      <section className="space-y-3 rounded-3xl bg-card px-4 py-4">
        <Label htmlFor="nickname">宝宝的称呼</Label>
        <p className="text-sm text-muted-foreground">
          其他故事里的「宝宝」会换成这个称呼。《小月亮》和《小雨滴》保持爸爸的原话，不替换。
        </p>
        <div className="flex gap-2">
          <Input
            id="nickname"
            value={draftName}
            maxLength={8}
            onChange={(event) => setDraftName(event.target.value)}
            className="h-12! text-base"
            placeholder="宝宝"
          />
          <Button
            size="touch"
            onClick={() => {
              const next = sanitizeNickname(draftName)
              setNickname(next)
              setDraftName(next)
              toast(next === "宝宝" ? "就叫宝宝" : `故事里会叫${next}`)
            }}
          >
            保存
          </Button>
        </div>
      </section>

      {(["dad", "mom"] as const).map((parent) => (
        <ParentCard
          key={parent}
          parent={parent}
          state={status?.parents[parent]}
          busy={busy === parent}
          onBusy={setBusy}
          onDone={refreshStatus}
        />
      ))}

      <section className="space-y-3 rounded-3xl bg-card px-4 py-4">
        <h2 className="text-xl">怎么录</h2>
        <ul className="space-y-2 text-base text-muted-foreground">
          {RECORDING_TIPS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-3 rounded-3xl bg-card px-4 py-4">
        <h2 className="text-xl">已经生成的故事</h2>
        <p className="text-base text-muted-foreground">
          {savedCount == null
            ? "存在这台手机里，同一则故事下次不用再生成。"
            : `这台手机里存了 ${savedCount} 段声音。生成过的故事，断网也可以再听。`}
        </p>
        <Button
          variant="outline"
          size="touch"
          onClick={() => {
            void clearClips().then(() => {
              setSavedCount(0)
              toast("已清除这台手机上的故事音频")
            })
          }}
        >
          清除已保存的音频
        </Button>
      </section>

      <InstallNote />
    </div>
  )
}

function ParentCard({
  parent,
  state,
  busy,
  onBusy,
  onDone,
}: {
  parent: ParentId
  state: VoiceStatus["parents"][ParentId] | undefined
  busy: boolean
  onBusy: (parent: ParentId | null) => void
  onDone: () => Promise<void>
}) {
  const who = PARENTS[parent].label
  const accent = parent === "dad" ? "border-dad/40" : "border-mom/40"

  async function upload(file: File) {
    onBusy(parent)
    try {
      const form = new FormData()
      form.set("parent", parent)
      form.set("file", file)
      const response = await fetch(withBase("/api/voices/sample"), { method: "POST", body: form })
      const payload = (await response.json()) as {
        ok?: boolean
        message?: string
        warning?: string | null
        cloneError?: string | null
        cloned?: boolean
      }
      if (!response.ok || !payload.ok) {
        toast(payload.message ?? "没有上传成功")
        return
      }
      if (payload.cloned) toast(`${who}的声音已经克隆`)
      else if (payload.cloneError) toast(payload.cloneError)
      else if (payload.warning) toast(payload.warning)
      else toast(`${who}的样本已保存`)
      await onDone()
    } catch {
      toast("没有上传成功。确认手机和电脑在同一个网络。")
    } finally {
      onBusy(null)
    }
  }

  async function retryClone() {
    onBusy(parent)
    try {
      const response = await fetch(withBase("/api/voices/clone"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parent }),
      })
      const payload = (await response.json()) as { message?: string }
      if (!response.ok) toast(payload.message ?? "克隆没有成功")
      else toast(`${who}的声音已经克隆`)
      await onDone()
    } catch {
      toast("克隆没有成功")
    } finally {
      onBusy(null)
    }
  }

  async function removeSample() {
    onBusy(parent)
    try {
      await fetch(withBase(`/api/voices/sample?parent=${parent}`), { method: "DELETE" })
      toast(`已去掉${who}的样本`)
      await onDone()
    } finally {
      onBusy(null)
    }
  }

  return (
    <section className={cn("space-y-4 rounded-3xl border bg-card px-4 py-4", accent)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-3xl">{who}</h2>
          <p className="mt-1 text-base text-muted-foreground">{state?.label ?? "正在查看"}</p>
        </div>
        <span className="rounded-full bg-background px-3 py-1 text-sm">
          {state?.cloned ? "已克隆" : state?.hasSample ? "样本已在" : "还没有样本"}
        </span>
      </div>
      {state?.warning ? <p className="text-base">{state.warning}</p> : null}
      {state?.cloneError ? <p className="text-base text-destructive">{state.cloneError}</p> : null}
      {state?.hasSample && state.durationSec ? (
        <p className="text-sm text-muted-foreground">样本大约 {state.durationSec} 秒。</p>
      ) : null}
      {state?.hasSample ? (
        <audio
          controls
          preload="none"
          src={withBase(`/api/voices/sample?parent=${parent}&v=${state.uploadedAt ?? ""}`)}
          className="w-full"
        />
      ) : null}
      <label className={buttonVariants({ variant: "default", size: "touch", className: "w-full" })}>
        {busy ? "请稍等" : state?.hasSample ? "换一段样本" : `上传${who}的声音`}
        <input
          type="file"
          accept=".m4a,.aac,.mp3,.wav,.caf,audio/*"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ""
            if (file) void upload(file)
          }}
        />
      </label>
      {state?.hasSample && !state.cloned ? (
        <Button variant="secondary" size="touch" className="w-full" disabled={busy} onClick={() => void retryClone()}>
          再试一次克隆
        </Button>
      ) : null}
      {state?.hasSample ? (
        <Button variant="ghost" className="h-12! w-full" disabled={busy} onClick={() => void removeSample()}>
          删除样本
        </Button>
      ) : null}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-base">可以照着读</h3>
          <button
            type="button"
            className="min-h-11 px-2 text-base text-primary"
            onClick={() => {
              void navigator.clipboard?.writeText(RECORDING_SCRIPTS[parent]).then(
                () => toast("稿子已复制"),
                () => toast("复制没有成功，直接看着读就好"),
              )
            }}
          >
            复制
          </button>
        </div>
        <p className="story-text text-base whitespace-pre-wrap text-foreground/90">
          {RECORDING_SCRIPTS[parent]}
        </p>
      </div>
      {state?.cloned ? (
        <p className="text-sm text-muted-foreground">
          如果连续 7 天没有用这个声音读故事，MiniMax 可能会删掉克隆。到时再点一次克隆就好，样本还在。
        </p>
      ) : null}
    </section>
  )
}

function InstallNote() {
  const [hint, setHint] = useState("")
  useEffect(() => {
    const ios = /iphone|ipad/i.test(navigator.userAgent)
    const standalone = window.matchMedia("(display-mode: standalone)").matches
    if (standalone) setHint("已经放在桌面上了。")
    else if (ios) setHint("苹果手机：用 Safari 打开，点分享，再点「添加到主屏幕」。")
    else setHint("安卓可以用浏览器菜单里的「安装应用」或「添加到主屏幕」。开发模式要先运行 npm run build && npm start，安装提示才比较稳定。")
  }, [])
  if (!hint) return null
  return (
    <section className="rounded-3xl bg-card px-4 py-4 text-base text-muted-foreground">
      <h2 className="mb-2 text-xl text-foreground">放到手机桌面</h2>
      {hint}
    </section>
  )
}
