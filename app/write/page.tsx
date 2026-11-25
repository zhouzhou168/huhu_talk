import type { Metadata } from "next"

import { StoryWriter } from "@/components/story-writer"

export const metadata: Metadata = { title: "新故事" }

export default function WritePage() {
  return <StoryWriter />
}
