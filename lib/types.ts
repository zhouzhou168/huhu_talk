export type ParentId = "dad" | "mom"

export type VoiceMode = "clone" | "standard" | "preview"

export type ProviderName = "minimax" | "elevenlabs" | "preview"

export type CategoryId =
  | "sleep"
  | "family"
  | "routine"
  | "body"
  | "animals"
  | "world"
  | "custom"

export type Story = {
  id: string
  title: string
  description: string
  category: CategoryId
  text: string
  custom?: boolean
  themeId?: string
  themeLabel?: string
  createdAt?: string
  /** When set, playback always uses this parent's voice profile. */
  fixedParent?: ParentId
  /** Story text is a caller's exact wording and must not be rewritten. */
  verbatim?: boolean
}

export type ParentVoiceState = {
  hasSample: boolean
  durationSec: number | null
  uploadedAt: string | null
  cloned: boolean
  cloneError: string | null
  warning: string | null
  fingerprint: string
  mode: VoiceMode
  label: string
}

export type VoiceStatus = {
  provider: ProviderName
  requestedProvider: string
  configured: boolean
  misconfigured: boolean
  message: string
  parents: Record<ParentId, ParentVoiceState>
}
