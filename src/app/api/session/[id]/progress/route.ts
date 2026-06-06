// source: src/app/api/session/[id]/progress/route.ts

import { NextResponse } from "next/server"
import { getSession } from "@/lib/sessions"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  return NextResponse.json(session.downloadProgress)
}
