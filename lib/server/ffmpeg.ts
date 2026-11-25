import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

export async function probeDuration(file: string): Promise<number | null> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ],
      { timeout: 20_000 },
    )
    const value = Number(stdout.trim())
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

export async function transcodeToWav(input: string, output: string): Promise<void> {
  try {
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        input,
        "-ac",
        "1",
        "-ar",
        "32000",
        "-t",
        "300",
        "-c:a",
        "pcm_s16le",
        output,
      ],
      { timeout: 60_000 },
    )
  } catch (error) {
    const stderr =
      error && typeof error === "object" && "stderr" in error
        ? String((error as { stderr?: unknown }).stderr).slice(-400)
        : ""
    console.error("ffmpeg failed", stderr)
    throw new Error("transcode_failed")
  }
}
