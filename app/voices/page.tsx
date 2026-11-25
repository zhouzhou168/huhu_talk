import type { Metadata } from "next"

import { VoiceStudio } from "@/components/voice-studio"

export const metadata: Metadata = { title: "声音" }

export default function VoicesPage() {
  return <VoiceStudio />
}
