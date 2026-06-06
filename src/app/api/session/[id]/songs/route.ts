// source: src/app/api/session/[id]/songs/route.ts

import { NextRequest, NextResponse } from "next/server"
import { getSession } from "@/lib/sessions"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  const url = new URL(req.url)
  const page = parseInt(url.searchParams.get("page") || "1")
  const limit = parseInt(url.searchParams.get("limit") || "15")

  const start = (page - 1) * limit
  const songs = session.songs.slice(start, start + limit)

  return NextResponse.json({
    songs,
    total: session.songs.length,
    page,
    limit,
    totalPages: Math.ceil(session.songs.length / limit),
  })
}
