// source: src/app/api/session/[id]/songs/[songId]/route.ts

import { NextRequest, NextResponse } from "next/server"
import { getSession, updateSong, updateProgress } from "@/lib/sessions"
import { searchYouTube } from "@/lib/youtube-search"
import { downloadSong } from "@/lib/downloader"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; songId: string }> }
) {
  const { id, songId } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  const body = await req.json()
  const { action, youtubeUrl } = body

  switch (action) {
    case "confirm": {
      const updates: Record<string, any> = { status: "confirmed" }
      if (youtubeUrl) updates.youtubeUrl = youtubeUrl
      updateSong(id, songId, updates)
      break
    }
    case "skip":
      updateSong(id, songId, { status: "skipped" })
      break
    case "retry": {
      const song = session.songs.find((s) => s.id === songId)
      if (!song) return NextResponse.json({ error: "Música não encontrada" }, { status: 404 })

      const results = await searchYouTube(song.title, song.artist, song.duration)
      if (results.length > 0) {
        updateSong(id, songId, {
          youtubeUrl: results[0].url,
          youtubeTitle: results[0].title,
          youtubeDuration: results[0].duration,
          confidence: results[0].confidence,
        })
      }
      return NextResponse.json({ results })
    }
    case "custom": {
      if (!youtubeUrl) {
        return NextResponse.json({ error: "URL do YouTube é obrigatória" }, { status: 400 })
      }
      updateSong(id, songId, {
        status: "confirmed",
        youtubeUrl,
        youtubeTitle: body.youtubeTitle || "Link manual",
        confidence: 1,
      })
      break
    }
    case "download": {
      const song = session.songs.find((s) => s.id === songId)
      if (!song) return NextResponse.json({ error: "Música não encontrada" }, { status: 404 })
      if (!song.youtubeUrl) return NextResponse.json({ error: "Sem URL do YouTube" }, { status: 400 })

      updateSong(id, songId, { status: "confirmed" })
      updateProgress(id, { total: 1, done: 0, failed: 0 })

      // Download em background
      downloadSong(id, songId, song.youtubeUrl, song.title, song.artist).then(() => {
        updateProgress(id, { done: 1 })
      })

      return NextResponse.json({ message: "Download iniciado" })
    }
    default:
      return NextResponse.json({ error: "Ação inválida" }, { status: 400 })
  }

  const updatedSession = getSession(id)
  const updatedSong = updatedSession?.songs.find((s) => s.id === songId)
  return NextResponse.json({ song: updatedSong })
}
