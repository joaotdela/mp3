// source: src/app/layout.tsx

import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Playlist to MP3",
  description: "Extraia músicas do Deezer e baixe MP3 do YouTube",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const home = process.env.HOME || "/home/user"
  const cwd = process.cwd()

  return (
    <html lang="pt-BR">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__HOME__=${JSON.stringify(home)};window.__CWD__=${JSON.stringify(cwd)};`,
          }}
        />
      </head>
      <body className="bg-zinc-950 text-zinc-100 min-h-screen">{children}</body>
    </html>
  )
}
