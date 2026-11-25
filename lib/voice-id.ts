import { randomBytes } from "node:crypto"

import type { ParentId } from "@/lib/types"

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789"

export function isValidVoiceId(id: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_-]{6,254}[A-Za-z0-9]$/.test(id)
}

export function newVoiceId(parent: ParentId): string {
  const prefix = parent === "dad" ? "BabyDad" : "BabyMom"
  const bytes = randomBytes(8)
  let suffix = ""
  for (let i = 0; i < 8; i++) {
    suffix += ALPHABET[bytes[i]! % ALPHABET.length]
  }
  return prefix + suffix
}
