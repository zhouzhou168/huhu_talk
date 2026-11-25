"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"

import { withBase } from "@/lib/base-path"
import { sanitizeNickname } from "@/lib/personalize"
import { storySafetyError } from "@/lib/safety"
import type { ParentId, Story, VoiceStatus } from "@/lib/types"

const KEYS = {
  parent: "qingqingshuo.parent",
  nickname: "qingqingshuo.nickname",
  dim: "qingqingshuo.dim",
  custom: "qingqingshuo.customStories",
  loop: "qingqingshuo.loop",
}

type BedtimeContextValue = {
  ready: boolean
  parent: ParentId
  setParent: (parent: ParentId) => void
  nickname: string
  setNickname: (nickname: string) => void
  dim: boolean
  setDim: (dim: boolean) => void
  loop: boolean
  setLoop: (loop: boolean) => void
  customStories: Story[]
  saveCustom: (story: Story) => void
  deleteCustom: (id: string) => void
  status: VoiceStatus | null
  statusError: string | null
  refreshStatus: () => Promise<void>
}

const BedtimeContext = createContext<BedtimeContextValue | null>(null)

function readParent(): ParentId {
  const value = localStorage.getItem(KEYS.parent)
  return value === "mom" ? "mom" : "dad"
}

function readCustom(): Story[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEYS.custom) ?? "[]") as Story[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (story) =>
        story &&
        typeof story.id === "string" &&
        typeof story.text === "string" &&
        story.custom === true &&
        !storySafetyError(story.text),
    )
  } catch {
    return []
  }
}

export function BedtimeProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [parent, setParentState] = useState<ParentId>("dad")
  const [nickname, setNicknameState] = useState("宝宝")
  const [dim, setDimState] = useState(false)
  const [loop, setLoopState] = useState(false)
  const [customStories, setCustomStories] = useState<Story[]>([])
  const [status, setStatus] = useState<VoiceStatus | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)

  const refreshStatus = useCallback(async () => {
    try {
      const response = await fetch(withBase("/api/voices"), { cache: "no-store" })
      if (!response.ok) throw new Error("status")
      const next = (await response.json()) as VoiceStatus
      setStatus(next)
      setStatusError(null)
    } catch {
      setStatusError("声音状态没有读到。故事还可以看，播放时会再试。")
    }
  }, [])

  useEffect(() => {
    setParentState(readParent())
    setNicknameState(sanitizeNickname(localStorage.getItem(KEYS.nickname)))
    setDimState(localStorage.getItem(KEYS.dim) === "1")
    setLoopState(localStorage.getItem(KEYS.loop) === "1")
    setCustomStories(readCustom())
    setReady(true)
    void refreshStatus()
  }, [refreshStatus])

  useEffect(() => {
    document.documentElement.dataset.dim = dim ? "true" : "false"
  }, [dim])

  const setParent = useCallback((next: ParentId) => {
    setParentState(next)
    localStorage.setItem(KEYS.parent, next)
  }, [])

  const setNickname = useCallback((next: string) => {
    const clean = sanitizeNickname(next)
    setNicknameState(clean)
    localStorage.setItem(KEYS.nickname, clean)
  }, [])

  const setDim = useCallback((next: boolean) => {
    setDimState(next)
    localStorage.setItem(KEYS.dim, next ? "1" : "0")
  }, [])

  const setLoop = useCallback((next: boolean) => {
    setLoopState(next)
    localStorage.setItem(KEYS.loop, next ? "1" : "0")
  }, [])

  const saveCustom = useCallback((story: Story) => {
    setCustomStories((current) => {
      const next = [story, ...current.filter((item) => item.id !== story.id)].slice(0, 30)
      localStorage.setItem(KEYS.custom, JSON.stringify(next))
      return next
    })
  }, [])

  const deleteCustom = useCallback((id: string) => {
    setCustomStories((current) => {
      const next = current.filter((story) => story.id !== id)
      localStorage.setItem(KEYS.custom, JSON.stringify(next))
      return next
    })
  }, [])

  const value = useMemo(
    () => ({
      ready,
      parent,
      setParent,
      nickname,
      setNickname,
      dim,
      setDim,
      loop,
      setLoop,
      customStories,
      saveCustom,
      deleteCustom,
      status,
      statusError,
      refreshStatus,
    }),
    [
      ready,
      parent,
      setParent,
      nickname,
      setNickname,
      dim,
      setDim,
      loop,
      setLoop,
      customStories,
      saveCustom,
      deleteCustom,
      status,
      statusError,
      refreshStatus,
    ],
  )

  return <BedtimeContext.Provider value={value}>{children}</BedtimeContext.Provider>
}

export function useBedtime() {
  const value = useContext(BedtimeContext)
  if (!value) throw new Error("useBedtime must be used inside BedtimeProvider")
  return value
}
