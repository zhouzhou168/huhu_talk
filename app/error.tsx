"use client"

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-4 py-10">
      <h1 className="font-heading text-3xl">这一页没有打开</h1>
      <p className="text-base text-muted-foreground">可以再试一次。故事还在。</p>
      <button type="button" className="min-h-12 text-base text-primary" onClick={reset}>
        再试一次
      </button>
    </div>
  )
}
