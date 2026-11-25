"use client"

import { useEffect } from "react"

import { withBase } from "@/lib/base-path"

export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return
    if (!("serviceWorker" in navigator)) return
    navigator.serviceWorker
      .register(withBase("/sw.js"), { scope: withBase("/") })
      .catch(() => undefined)
  }, [])
  return null
}
