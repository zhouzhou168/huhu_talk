"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Pause, Play, RotateCcw } from "lucide-react"
import { toast } from "sonner"

import { useBedtime } from "@/components/bedtime-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { Switch } from "@/components/ui/switch"
import { withBase } from "@/lib/base-path"
import { getClip, getLatestClip, putClip } from "@/lib/client/audio-db"
import { createSpeechPlayer, waitForChineseVoice, type SpeechPlayer } from "@/lib/client/speech"
import { hashText } from "@/lib/hash"
import { PARENTS, voiceLabel } from "@/lib/parents"
import { storyParent, storyScript } from "@/lib/playback"
import { estimateSeconds, formatDuration, splitParagraphs, splitSentences } from "@/lib/text"
import type { Story, VoiceMode } from "@/lib/types"
import { cn } from "cn"

const TIMER_CHOICES = [5, 10, 15, 20, 30]
const SILENT_WAV =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA="

export function StoryPlayer({ story }: { story: Story }) {
  const router = useRouter()
  const {
    parent: selectedParent,
    setParent,
    nickname,
    status,
    loop,
    setLoop,
    dim,
    deleteCustom,
  } = useBedtime()
  const parent = storyParent(story, selectedParent)
  const script = storyScript(story, nickname)
  const sentences = splitSentences(script)
  const paragraphs = splitParagraphs(script)
  const locked = Boolean(story.fixedParent)

  const audioRef = useRef<HTMLAudioElement>(null)
  const speechRef = useRef<SpeechPlayer | null>(null)
  const blobUrlRef = useRef<string | null>(null)
  const loopRef = useRef(loop)
  const timerEndRef = useRef<number | null>(null)
  const fadeOutRef = useRef<() => void>(() => {})
  const scriptRef = useRef(script)
  scriptRef.current = script
  loopRef.current = loop

  const [phase, setPhase] = useState<"idle" | "loading" | "playing" | "paused">("idle")
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<VoiceMode | null>(status?.parents[parent].mode ?? null)
  const [fromCache, setFromCache] = useState(false)
  const [usingSpeech, setUsingSpeech] = useState(false)
  const [sentenceIndex, setSentenceIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [timerOpen, setTimerOpen] = useState(false)
  const [timerEnd, setTimerEnd] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [showText, setShowText] = useState(true)
  const [canPreview, setCanPreview] = useState(false)

  useEffect(() => {
    timerEndRef.current = timerEnd
  }, [timerEnd])

  useEffect(() => {
    setShowText(!dim)
  }, [dim])

  useEffect(() => {
    document.title = `${story.title} · 轻轻说`
  }, [story.title])

  useEffect(() => {
    stopSpeech()
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute("src")
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current)
      blobUrlRef.current = null
    }
    setPhase("idle")
    setError(null)
    setFromCache(false)
    setUsingSpeech(false)
    setProgress(0)
    setSentenceIndex(0)
    setMode(status?.parents[parent].mode ?? null)
    // Reset only when the story or the voice slot changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id, parent, script])

  useEffect(() => {
    return () => {
      stopSpeech()
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onTime = () => {
      if (!audio.duration) return
      setProgress((audio.currentTime / audio.duration) * 100)
    }
    const onEnded = () => {
      if (loopRef.current) return
      setPhase("paused")
      setProgress(100)
    }
    const onPlay = () => setPhase("playing")
    const onPause = () => {
      if (!audio.ended) setPhase((current) => (current === "loading" ? current : "paused"))
    }
    audio.addEventListener("timeupdate", onTime)
    audio.addEventListener("ended", onEnded)
    audio.addEventListener("play", onPlay)
    audio.addEventListener("pause", onPause)
    return () => {
      audio.removeEventListener("timeupdate", onTime)
      audio.removeEventListener("ended", onEnded)
      audio.removeEventListener("play", onPlay)
      audio.removeEventListener("pause", onPause)
    }
  }, [])

  useEffect(() => {
    if (!timerEnd) return
    const id = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= timerEnd) {
        setTimerEnd(null)
        fadeOutRef.current()
        toast("时间到了。晚安。")
      }
    }, 500)
    return () => window.clearInterval(id)
  }, [timerEnd])

  function stopSpeech() {
    speechRef.current?.stop()
    speechRef.current = null
  }

  function fadeOut() {
    stopSpeech()
    setUsingSpeech(false)
    const audio = audioRef.current
    if (!audio || audio.paused) {
      setPhase("paused")
      return
    }
    const start = audio.volume || 1
    const t0 = performance.now()
    const step = (now: number) => {
      const amount = Math.min(1, (now - t0) / 2500)
      audio.volume = start * (1 - amount)
      if (amount < 1) requestAnimationFrame(step)
      else {
        audio.pause()
        audio.volume = 1
        setPhase("paused")
      }
    }
    requestAnimationFrame(step)
  }
  fadeOutRef.current = fadeOut

  function publishSession(label: string) {
    if (!("mediaSession" in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: story.title,
      artist: label,
      album: "轻轻说",
    })
  }

  async function playBlob(blob: Blob, nextMode: Exclude<VoiceMode, "preview">, cached: boolean) {
    stopSpeech()
    const audio = audioRef.current
    if (!audio) return
    const url = URL.createObjectURL(blob)
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current)
    blobUrlRef.current = url
    audio.src = url
    audio.loop = loopRef.current
    audio.volume = 1
    const label = voiceLabel(parent, nextMode)
    setMode(nextMode)
    setUsingSpeech(false)
    setFromCache(cached)
    setError(null)
    setPhase("playing")
    publishSession(label)
    try {
      await audio.play()
    } catch {
      setPhase("paused")
      setError("没有播出来。再按一次播放。")
    }
  }

  async function playSpeech() {
    const available = await waitForChineseVoice()
    if (!available) {
      setPhase("idle")
      setUsingSpeech(false)
      setError("这台设备没有中文系统语音。字还在。配好密钥后，就能生成可以保存的音频。")
      return
    }
    stopSpeech()
    const audio = audioRef.current
    if (audio) audio.pause()
    const player = createSpeechPlayer({
      sentences,
      parent,
      onIndex: (index) => {
        setSentenceIndex(index)
        setProgress(sentences.length ? (index / sentences.length) * 100 : 0)
      },
      onEnd: () => {
        const end = timerEndRef.current
        if (loopRef.current && (!end || Date.now() < end)) {
          speechRef.current?.restart()
          return
        }
        setPhase("paused")
        setProgress(100)
      },
      onError: (message) => {
        setPhase("idle")
        setError(message)
      },
    })
    speechRef.current = player
    setUsingSpeech(true)
    setMode("preview")
    setFromCache(false)
    setPhase("playing")
    publishSession(voiceLabel(parent, "preview"))
    player.start()
  }

  async function loadAndPlay(force: boolean) {
    setError(null)
    setCanPreview(false)
    setPhase("loading")
    const textHash = hashText(scriptRef.current)
    const fingerprint = status?.parents[parent].fingerprint
    if (!force && fingerprint && fingerprint !== "preview") {
      try {
        const cached = await getClip(story.id, parent, textHash, fingerprint)
        if (cached) {
          await playBlob(cached.blob, cached.mode, true)
          return
        }
      } catch {
        // IndexedDB can fail in private mode. Generating still works.
      }
    }

    try {
      const response = await fetch(withBase("/api/tts"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: story.id,
          parent,
          text: scriptRef.current,
          force,
        }),
      })
      const type = response.headers.get("content-type") ?? ""
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
          canPreview?: boolean
        } | null
        setPhase("idle")
        setError(payload?.message ?? "这次没有读成。")
        setCanPreview(Boolean(payload?.canPreview))
        return
      }
      if (type.includes("application/json")) {
        const payload = (await response.json()) as { mode?: string }
        if (payload.mode === "preview") {
          await playSpeech()
          return
        }
      }
      const headerMode = response.headers.get("x-voice-mode")
      const nextMode = headerMode === "clone" ? "clone" : "standard"
      const blob = await response.blob()
      const returnedFingerprint =
        response.headers.get("x-voice-fingerprint") || fingerprint || "generated"
      try {
        await putClip({
          storyId: story.id,
          parent,
          textHash,
          fingerprint: returnedFingerprint,
          mode: nextMode,
          blob,
        })
      } catch {
        // Playback still works if the phone refuses storage.
      }
      await playBlob(blob, nextMode, response.headers.get("x-audio-cache") === "hit")
    } catch {
      try {
        const offline = await getLatestClip(story.id, parent, textHash)
        if (offline) {
          await playBlob(offline.blob, offline.mode, true)
          return
        }
      } catch {
        // Fall through to the message below.
      }
      setPhase("idle")
      setError("没有连上。如果这则曾经生成过，连上之后再按一次播放。")
      setCanPreview(true)
    }
  }

  async function onPlay() {
    if (phase === "playing") {
      if (speechRef.current) speechRef.current.pause()
      else audioRef.current?.pause()
      setPhase("paused")
      return
    }
    if (phase === "paused") {
      if (speechRef.current) {
        speechRef.current.resume()
        setPhase("playing")
        return
      }
      if (audioRef.current?.src) {
        try {
          await audioRef.current.play()
          setPhase("playing")
          return
        } catch {
          setError("没有播出来。再按一次播放。")
        }
      }
    }
    await loadAndPlay(false)
  }

  function skip(direction: -1 | 1) {
    if (speechRef.current) {
      speechRef.current.skip(direction)
      setPhase("playing")
      return
    }
    const audio = audioRef.current
    if (!audio || !audio.src) return
    const duration = Number.isFinite(audio.duration) ? audio.duration : audio.currentTime + 10
    audio.currentTime = Math.min(duration, Math.max(0, audio.currentTime + direction * 10))
    if (phase !== "playing") void audio.play()
  }

  async function replay() {
    if (speechRef.current) {
      speechRef.current.restart()
      setPhase("playing")
      return
    }
    const audio = audioRef.current
    if (!audio?.src) {
      await loadAndPlay(false)
      return
    }
    audio.currentTime = 0
    await audio.play()
    setPhase("playing")
  }

  const label = voiceLabel(parent, mode ?? status?.parents[parent].mode ?? "preview")
  const remain =
    timerEnd && timerEnd > now ? Math.max(0, Math.ceil((timerEnd - now) / 1000)) : null

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {story.fixedParent === "dad" ? (
          <p className="text-sm tracking-wide text-dad">爸爸讲的故事</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {formatDuration(estimateSeconds(script))}
          </p>
        )}
        <h1 className="font-heading text-4xl leading-tight">{story.title}</h1>
        {story.verbatim ? (
          <p className="text-base text-muted-foreground">按爸爸的原话来读，不改字。</p>
        ) : (
          <p className="text-base text-muted-foreground">{story.description}</p>
        )}
      </div>

      {locked ? (
        <div className="rounded-3xl bg-dad/15 px-4 py-3">
          <p className="text-lg">用爸爸的声音</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {status?.parents.dad.cloned
              ? "已经用爸爸上传的样本。"
              : "还没有爸爸的声音样本，所以先用爸爸这一档的预览声音。"}
          </p>
        </div>
      ) : (
        <div role="radiogroup" aria-label="谁来讲" className="grid grid-cols-2 gap-2">
          {(["dad", "mom"] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={parent === id}
              onClick={() => setParent(id)}
              className={cn(
                "min-h-14 rounded-2xl text-xl",
                parent === id
                  ? id === "dad"
                    ? "bg-dad/20"
                    : "bg-mom/20"
                  : "bg-card text-muted-foreground",
              )}
            >
              {PARENTS[id].label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col items-center gap-3 py-2">
        <div className="relative grid size-44 place-items-center">
          <div
            className={cn(
              "orb",
              parent === "mom" ? "orb-mom" : "orb-dad",
              phase === "playing" && "orb-live",
            )}
          />
          <Button
            size="hero"
            className="relative z-10"
            aria-label={phase === "playing" ? "暂停" : "播放"}
            disabled={phase === "loading"}
            onPointerDown={() => {
              const probe = new Audio(SILENT_WAV)
              void probe.play().catch(() => undefined)
            }}
            onClick={() => void onPlay()}
          >
            {phase === "playing" ? <Pause /> : <Play className="translate-x-0.5" />}
          </Button>
        </div>
        <p className="text-base">
          {phase === "loading"
            ? parent === "dad"
              ? "正在用爸爸这一档的声音准备。"
              : "正在用妈妈这一档的声音准备。"
            : phase === "playing"
              ? "暂停"
              : "播放"}
        </p>
        {error ? (
          <div className="w-full space-y-3 rounded-3xl bg-card px-4 py-4 text-center">
            <p className="text-base">{error}</p>
            {canPreview ? (
              <Button variant="secondary" size="touch" onClick={() => void playSpeech()}>
                先用预览声音
              </Button>
            ) : null}
          </div>
        ) : null}
        <Badge variant="secondary" className="h-7 px-3 text-sm">
          {label}
        </Badge>
        {fromCache ? (
          <p className="text-sm text-muted-foreground">存在这台手机里，不用再生成。</p>
        ) : null}
      </div>

      {phase === "loading" ? (
        <div className="h-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full w-1/3 animate-pulse bg-primary" />
        </div>
      ) : (
        <Progress value={progress} aria-label="播放进度" />
      )}

      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" size="touch" onClick={() => skip(-1)}>
          {usingSpeech ? "上一句" : "后退"}
        </Button>
        <Button variant="secondary" size="touch" onClick={() => void replay()}>
          <RotateCcw />
          重头
        </Button>
        <Button variant="secondary" size="touch" onClick={() => skip(1)}>
          {usingSpeech ? "下一句" : "前进"}
        </Button>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-3xl bg-card px-4 py-3">
        <label className="flex min-h-12 flex-1 items-center justify-between gap-3 text-base">
          循环
          <Switch checked={loop} onCheckedChange={setLoop} />
        </label>
        <Button variant="outline" size="touch" onClick={() => setTimerOpen(true)}>
          {remain != null ? `${Math.ceil(remain / 60)} 分钟后停` : "定时"}
        </Button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base text-muted-foreground">故事</h2>
          <button
            type="button"
            className="min-h-11 px-2 text-base text-primary"
            onClick={() => setShowText((value) => !value)}
          >
            {showText ? "收起文字" : "显示文字"}
          </button>
        </div>
        {showText ? (
          <div className="story-text space-y-4">
            {usingSpeech
              ? sentences.map((sentence, index) => (
                  <p
                    key={`${index}-${sentence}`}
                    className={index === sentenceIndex ? "text-foreground" : "text-muted-foreground"}
                  >
                    {sentence}
                  </p>
                ))
              : paragraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph}`}>{paragraph}</p>
                ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">文字先收着。需要时再打开。</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Button variant="ghost" className="h-12! text-base" onClick={() => void loadAndPlay(true)}>
          重新生成这则声音
        </Button>
        {story.custom ? (
          <Button
            variant="ghost"
            className="h-12! text-base text-destructive"
            onClick={() => {
              deleteCustom(story.id)
              router.push("/")
            }}
          >
            从这台手机删掉
          </Button>
        ) : null}
      </div>

      <audio ref={audioRef} playsInline preload="auto" className="hidden" />

      <Dialog open={timerOpen} onOpenChange={setTimerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>多久后停</DialogTitle>
            <DialogDescription>到时间后，声音会慢慢变小，然后停下来。</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            {TIMER_CHOICES.map((minutes) => (
              <Button
                key={minutes}
                variant="secondary"
                size="touch"
                onClick={() => {
                  setTimerEnd(Date.now() + minutes * 60_000)
                  setTimerOpen(false)
                }}
              >
                {minutes} 分钟
              </Button>
            ))}
            <Button
              variant="outline"
              size="touch"
              onClick={() => {
                setTimerEnd(null)
                setTimerOpen(false)
              }}
            >
              不定时
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
