// source: src/app/api/session/[id]/download/route.ts

import { NextResponse } from "next/server"
import { getSession } from "@/lib/sessions"
import { createZip, cleanupSession } from "@/lib/downloader"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const session = getSession(id)
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 })
  }

  try {
    const zipBuffer = await createZip(id)

    // Limpa os arquivos do disco depois de gerar o ZIP
    cleanupSession(id)

    // @ts-expect-error - Buffer/Uint8Array compatibilidade com BodyInit
    return new NextResponse(zipBuffer, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="playlist-${id.slice(0, 8)}.zip"`,
      },
    })
  } catch {
    return NextResponse.json({ error: "Erro ao gerar ZIP" }, { status: 500 })
  }
}
