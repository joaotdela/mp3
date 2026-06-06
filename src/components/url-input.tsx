"use client"

import { useState, useEffect } from "react"

export default function UrlInput({
  onImport,
  loading,
}: {
  onImport: (url: string) => void
  loading: boolean
}) {
  const [url, setUrl] = useState("")
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  const isDisabled = loading || !url.trim()

  return (
    <div className="flex gap-2">
      <input
        type="text"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="Cole a URL (Deezer ou YouTube)"
        className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        onKeyDown={(e) => e.key === "Enter" && !loading && onImport(url)}
      />
      <button
        onClick={() => onImport(url)}
        disabled={mounted ? isDisabled : true}
        className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-700 disabled:text-zinc-500 text-white font-medium px-6 py-3 rounded-lg transition-colors"
      >
        {loading ? "Extraindo..." : "Importar"}
      </button>
    </div>
  )
}
