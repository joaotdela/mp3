// source: src/app/api/session/[id]/search-youtube/route.ts

import { NextResponse } from "next/server"
import { getSession, updateSong } from "@/lib/sessions"
import { searchYouTube } from "@/lib/youtube-search"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  const pending = session.songs.filter((s) => !s.youtubeUrl && s.status === "pending")
  let searched = 0

  // Busca em lote, mas retorna conforme for disponível
  for (const song of pending) {
      const results = await searchYouTube(song.title, song.artist, song.duration)
    if (results.length > 0) {
      updateSong(id, song.id, {
        youtubeUrl: results[0].url,
        youtubeTitle: results[0].title,
        youtubeDuration: results[0].duration,
        confidence: results[0].confidence,
      })
      searched++
    }
  }

  return NextResponse.json({
    searched,
    total: pending.length,
  })
}
