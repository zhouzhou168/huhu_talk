import type { ParentId } from "@/lib/types"

export type SpeechPlayer = {
  start: () => void
  pause: () => void
  resume: () => void
  stop: () => void
  restart: () => void
  skip: (direction: 1 | -1) => void
}

function isChineseVoice(voice: SpeechSynthesisVoice): boolean {
  return /zh|cmn|chinese|mandarin|普通话|中文|ting-ting|meijia|sinji/i.test(
    `${voice.lang} ${voice.name}`,
  )
}

export function chineseVoices(): SpeechSynthesisVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return []
  return window.speechSynthesis.getVoices().filter(isChineseVoice)
}

export function waitForChineseVoice(): Promise<boolean> {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return Promise.resolve(false)
  }
  if (chineseVoices().length > 0) return Promise.resolve(true)
  return new Promise((resolve) => {
    const finish = () => resolve(chineseVoices().length > 0)
    const timer = window.setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", finish)
      finish()
    }, 700)
    window.speechSynthesis.addEventListener(
      "voiceschanged",
      () => {
        window.clearTimeout(timer)
        window.speechSynthesis.removeEventListener("voiceschanged", finish)
        finish()
      },
      { once: true },
    )
  })
}

function chooseVoice(parent: ParentId, voices: SpeechSynthesisVoice[]) {
  const male = voices.find((voice) =>
    /male|男|yunxi|kangkang|liang/i.test(voice.name),
  )
  const female = voices.find((voice) =>
    /female|女|xiaoxiao|xiaoyi|huihui|ting|meijia|sinji/i.test(voice.name),
  )
  if (parent === "dad") return male ?? voices[0] ?? null
  return female ?? voices[voices.length - 1] ?? voices[0] ?? null
}

export function createSpeechPlayer(options: {
  sentences: string[]
  parent: ParentId
  onIndex: (index: number) => void
  onEnd: () => void
  onError: (message: string) => void
}): SpeechPlayer {
  const synth = window.speechSynthesis
  let index = 0
  let token = 0
  let stopped = true
  let paused = false
  const keepAlive = window.setInterval(() => {
    if (!stopped && !paused && synth.paused) synth.resume()
  }, 4000)

  const speakAt = (next: number) => {
    if (!options.sentences.length) {
      options.onError("这段故事是空的。")
      return
    }
    const my = ++token
    if (next >= options.sentences.length) {
      stopped = true
      options.onEnd()
      return
    }
    index = next
    options.onIndex(index)
    const utterance = new SpeechSynthesisUtterance(options.sentences[index] ?? "")
    utterance.lang = "zh-CN"
    utterance.rate = 0.82
    utterance.pitch = options.parent === "dad" ? 0.92 : 1.04
    const voice = chooseVoice(options.parent, chineseVoices())
    if (voice) utterance.voice = voice
    utterance.onend = () => {
      if (my !== token || stopped || paused) return
      window.setTimeout(() => {
        if (my !== token || stopped || paused) return
        speakAt(index + 1)
      }, 280)
    }
    utterance.onerror = (event) => {
      if (my !== token || event.error === "interrupted" || event.error === "canceled") {
        return
      }
      options.onError("预览声音没有读出来。看看手机是不是静音了。")
    }
    synth.cancel()
    synth.speak(utterance)
  }

  return {
    start() {
      stopped = false
      paused = false
      speakAt(0)
    },
    pause() {
      paused = true
      token += 1
      synth.cancel()
    },
    resume() {
      if (stopped) return
      paused = false
      speakAt(index)
    },
    stop() {
      stopped = true
      paused = true
      token += 1
      synth.cancel()
      window.clearInterval(keepAlive)
    },
    restart() {
      stopped = false
      paused = false
      speakAt(0)
    },
    skip(direction) {
      const next = Math.min(
        options.sentences.length - 1,
        Math.max(0, index + direction),
      )
      stopped = false
      paused = false
      speakAt(next)
    },
  }
}
