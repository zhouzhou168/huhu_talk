import type { Metadata } from "next"

import { StoryScreen } from "@/components/story-screen"
import { getStory } from "@/lib/stories"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const story = getStory(id)
  return { title: story?.title ?? "故事" }
}

export default async function StoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <StoryScreen id={id} />
}
