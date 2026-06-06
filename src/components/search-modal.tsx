"use client"

import { useState } from "react"
import { Song } from "@/types"

interface SearchModalProps {
  sessionId: string
  song: Song
  onClose: () => void
  onSelect: (youtubeUrl: string, youtubeTitle: string) => void
  onCustomUrl: (youtubeUrl: string) => void
}

export default function SearchModal({
  sessionId,
  song,
  onClose,
  onSelect,
  onCustomUrl,
}: SearchModalProps) {
  const [result, setResult] = useState<{
    url: string
    title: string
    duration: number
    confidence: number
  } | null>(null)
  const [searching, setSearching] = useState(false)
  const [customUrl, setCustomUrl] = useState("")
  const [mode, setMode] = useState<"search" | "custom">("search")

  const search = async () => {
    setSearching(true)
    setResult(null)
    try {
      const resp = await fetch(
        `/api/session/${sessionId}/songs/${song.id}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "retry" }) }
      )
      const data = await resp.json()
      if (data.results && data.results.length > 0) {
        setResult(data.results[0])
      }
    } catch {
      // silent
    }
    setSearching(false)
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-6 max-w-lg w-full mx-4">
        <h3 className="text-lg font-semibold mb-1">
          Trocar resultado
        </h3>
        <p className="text-zinc-400 text-sm mb-4">
          {song.title} — {song.artist}
        </p>

        {/* Abas */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode("search")}
            className={`px-3 py-1.5 rounded text-sm ${mode === "search" ? "bg-emerald-600" : "bg-zinc-800 hover:bg-zinc-700"}`}
          >
            Buscar
          </button>
          <button
            onClick={() => setMode("custom")}
            className={`px-3 py-1.5 rounded text-sm ${mode === "custom" ? "bg-emerald-600" : "bg-zinc-800 hover:bg-zinc-700"}`}
          >
            Colar link
          </button>
        </div>

        {mode === "search" ? (
          <>
            {!result && (
              <button
                onClick={search}
                disabled={searching}
                className="w-full bg-zinc-800 hover:bg-zinc-700 px-4 py-2 rounded-lg text-sm mb-3 transition-colors"
              >
                {searching ? "Buscando..." : "Buscar no YouTube"}
              </button>
            )}

            {searching && (
              <p className="text-zinc-500 text-sm text-center py-4">Buscando...</p>
            )}

            {result && (
              <div className="space-y-2">
                <button
                  onClick={() => onSelect(result.url, result.title)}
                  className="w-full text-left bg-zinc-800 hover:bg-emerald-900/50 rounded-lg p-3 transition-colors"
                >
                  <div className="text-sm font-medium truncate">{result.title}</div>
                  <div className="text-xs text-zinc-500">
                    {Math.floor(result.duration / 60)}:{String(result.duration % 60).padStart(2, "0")} • {Math.round(result.confidence * 100)}% match
                  </div>
                </button>
                <button
                  onClick={search}
                  disabled={searching}
                  className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300 py-1 transition-colors"
                >
                  Buscar de novo
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              onClick={() => onCustomUrl(customUrl)}
              disabled={!customUrl.trim()}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white px-4 py-2 rounded-lg text-sm transition-colors"
            >
              OK
            </button>
          </div>
        )}

        <button
          onClick={onClose}
          className="mt-4 w-full text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}
