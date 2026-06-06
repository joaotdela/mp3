// source: src/app/api/extract/route.ts

import { NextRequest, NextResponse } from "next/server"
import { extract } from "@/lib/extractors"
import { searchYouTube } from "@/lib/youtube-search"
import { createSession } from "@/lib/sessions"
import crypto from "crypto"

export async function POST(req: NextRequest) {
  try {
    const { url, outputDir } = await req.json()
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL é obrigatória" }, { status: 400 })
    }

    // Extrair da plataforma detectada (Deezer ou YouTube)
    const result = await extract(url)

    if (result.songs.length === 0) {
      return NextResponse.json({ error: "Nenhuma música encontrada nessa URL" }, { status: 404 })
    }

    // Buscas no YouTube em paralelo (lote de 10 por vez)
    const songs = []
    const batchSize = 10

    for (let i = 0; i < result.songs.length; i += batchSize) {
      const batch = result.songs.slice(i, i + batchSize)
      const batchResults = await Promise.all(
        batch.map(async (s) => {
          let youtubeUrl = s.youtubeUrl
          let youtubeTitle: string | undefined
          let youtubeDuration: number | undefined
          let confidence: number | undefined
          let status: "pending" | "confirmed" = "pending"

          if (result.source === "youtube") {
            // YouTube já vem com URL e já confirmado
            youtubeUrl = s.youtubeUrl
            status = "confirmed"
          } else {
            // Deezer: busca 1 resultado no YouTube agora
            const ytResults = await searchYouTube(s.title, s.artist, s.duration)
            if (ytResults.length > 0) {
              youtubeUrl = ytResults[0].url
              youtubeTitle = ytResults[0].title
              youtubeDuration = ytResults[0].duration
              confidence = ytResults[0].confidence
            }
          }

          return {
            id: crypto.randomUUID(),
            title: s.title,
            artist: s.artist,
            duration: s.duration,
            status,
            youtubeUrl,
            youtubeTitle,
            youtubeDuration,
            confidence,
          }
        })
      )
      songs.push(...batchResults)
    }

    const session = createSession(url, songs, outputDir || undefined)

    return NextResponse.json({
      sessionId: session.id,
      source: result.source,
      title: result.title || "Música",
      total: songs.length,
      songs,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Erro ao processar" }, { status: 500 })
  }
}
