import { buildStatus } from "@/lib/server/store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const status = await buildStatus()
  return Response.json(status)
}
