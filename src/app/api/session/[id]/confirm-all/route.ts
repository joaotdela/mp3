// source: src/app/api/session/[id]/confirm-all/route.ts

import { NextResponse } from "next/server"
import { getSession } from "@/lib/sessions"
import { downloadAll } from "@/lib/downloader"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  const toDownload = session.songs.filter((s) => s.status === "confirmed" && s.youtubeUrl)
  if (toDownload.length === 0) {
    return NextResponse.json({ error: "Nenhuma música confirmada para download" }, { status: 400 })
  }

  // Dispara download em background (não espera)
  downloadAll(id).catch(() => {})

  return NextResponse.json({ message: "Download iniciado", total: toDownload.length })
}
