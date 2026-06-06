import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const dirParam = url.searchParams.get("dir") || process.cwd()

  let dir = dirParam
  // Se for relativo, resolve
  if (!path.isAbsolute(dir)) {
    dir = path.resolve(process.cwd(), dir)
  }

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true })
    const folders = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith("."))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b))

    const parent = path.dirname(dir)

    return NextResponse.json({
      current: dir,
      parent: parent !== dir ? parent : null,
      folders,
    })
  } catch {
    return NextResponse.json({ error: "Não foi possível ler o diretório" }, { status: 400 })
  }
}
