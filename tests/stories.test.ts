import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import { THEMES, composeStory } from "../lib/compose"
import { hashText } from "../lib/hash"
import { storyParent, storyScript } from "../lib/playback"
import { resolveProvider } from "../lib/server/config"
import { findBlocked, storySafetyError } from "../lib/safety"
import { DAD_MOON_STORY, DAD_RAIN_STORY, STORIES } from "../lib/stories"
import { spokenChars, toMinimaxText } from "../lib/text"
import { isValidVoiceId, newVoiceId } from "../lib/voice-id"

const moonFile = JSON.parse(
  readFileSync(new URL("../content/dad/xiao-yue-liang.json", import.meta.url), "utf8"),
) as { id: string; title: string; text: string; voice: string }

const rainFile = JSON.parse(
  readFileSync(new URL("../content/dad/xiao-yu-di.json", import.meta.url), "utf8"),
) as { id: string; title: string; text: string; voice: string }

function assertExactDadStory(
  story: (typeof STORIES)[number],
  file: { id: string; title: string; text: string; voice: string },
) {
  assert.equal(story.id, file.id)
  assert.equal(story.title, file.title)
  assert.equal(story.text, file.text)
  assert.equal(story.fixedParent, "dad")
  assert.equal(story.verbatim, true)
  assert.equal(file.voice, "dad")
  assert.equal(storyParent(story, "mom"), "dad")
  assert.equal(storyScript(story, "团团"), file.text)
  assert.equal(findBlocked(file.text), null)
  assert.equal(storySafetyError(file.text), null)
}

test("dad's own stories stay first and keep the caller's exact words", () => {
  assert.equal(STORIES[0]?.id, "xiao-yue-liang")
  assert.equal(STORIES[1]?.id, "xiao-yu-di")
  assertExactDadStory(DAD_MOON_STORY, moonFile)
  assertExactDadStory(DAD_RAIN_STORY, rainFile)
  assert.ok(moonFile.text.includes("喵——"))
  assert.ok(rainFile.text.startsWith("小雨滴从天上跳下来"))
  assert.ok(rainFile.text.endsWith("雨还在小声唱晚安。"))
  assert.ok(toMinimaxText(moonFile.text) !== moonFile.text)
})

test("starter library is gentle and long enough to murmur", () => {
  const starters = STORIES.filter((story) => !story.verbatim)
  assert.ok(starters.length >= 12)
  const ids = new Set<string>()
  for (const story of STORIES) {
    assert.equal(ids.has(story.id), false)
    ids.add(story.id)
    assert.ok(story.title.length > 0)
    assert.ok(story.description.length > 0)
    assert.equal(findBlocked(story.text), null)
    assert.equal(storySafetyError(story.text), null)
    if (!story.verbatim) {
      assert.ok(spokenChars(story.text) >= 150, `${story.id} is short`)
      assert.ok(story.text.includes("宝宝"))
    }
  }
})

test("composed stories stay age-appropriate", () => {
  for (const theme of THEMES) {
    for (let variant = 0; variant < theme.variants.length; variant++) {
      const story = composeStory({ themeId: theme.id, variant, nickname: "宝宝" })
      assert.ok(story)
      assert.equal(storySafetyError(story.text), null)
      assert.equal(findBlocked(story.text), null)
    }
  }
  const withPhrase = composeStory({
    themeId: "moon",
    variant: 0,
    phrase: "小被子",
    nickname: "团团",
  })
  assert.ok(withPhrase?.text.includes("小被子"))
  assert.ok(withPhrase?.text.includes("团团"))
  assert.equal(composeStory({ themeId: "moon", variant: 0, phrase: "可怕" })?.text.includes("可怕"), false)
})

test("provider selection never requires a key to choose preview", () => {
  assert.deepEqual(resolveProvider({ requested: "auto", minimaxKey: "", elevenKey: "" }), {
    provider: "preview",
    misconfigured: false,
  })
  assert.equal(
    resolveProvider({ requested: "auto", minimaxKey: "k", elevenKey: "e" }).provider,
    "minimax",
  )
  assert.equal(
    resolveProvider({ requested: "elevenlabs", minimaxKey: "k", elevenKey: "e" }).provider,
    "elevenlabs",
  )
  assert.deepEqual(resolveProvider({ requested: "minimax", minimaxKey: "", elevenKey: "e" }), {
    provider: "preview",
    misconfigured: true,
  })
})

test("cache hash and voice ids stay stable", () => {
  assert.equal(hashText("小月亮"), hashText("小月亮"))
  assert.notEqual(hashText("小月亮"), hashText("小月亮。"))
  assert.equal(isValidVoiceId(newVoiceId("dad")), true)
  assert.equal(isValidVoiceId(newVoiceId("mom")), true)
  const paused = toMinimaxText("第一段。\n\n第二段。")
  assert.equal(paused.includes("<#0.55#>"), true)
  assert.equal(paused.startsWith("<#"), false)
})
