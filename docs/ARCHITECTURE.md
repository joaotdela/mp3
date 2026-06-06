# 🎵 Playlist to MP3 — Arquitetura

Sistema web para baixar playlists do **Deezer** ou **YouTube** como MP3, feito com
Next.js (App Router). Roda em VPS Linux com `yt-dlp` + `ffmpeg`.

## Stack

| Camada    | Tecnologia                                                      |
| --------- | --------------------------------------------------------------- |
| Frontend  | React 19, Tailwind 4, TypeScript (Next.js App Router)           |
| Backend   | Next.js API Routes (Node.js)                                    |
| Download  | `yt-dlp` + `ffmpeg` via `child_process.spawn`                   |
| Servidor  | Linux VPS, nginx (proxy reverso), PM2 (gerenciamento de processo) |
| Sessão    | `Map<string, Session>` em memória                               |

## Visão geral (ponta a ponta)

```
┌───────────────────────────────────────────────────────────────┐
│                        NAVEGADOR                              │
│                                                               │
│  1. Usuário cola URL (Deezer / YouTube)                       │
│  2. Vê tabela de músicas com checkboxes                       │
│  3. Confirma / desmarca / troca resultado do YouTube          │
│  4. Clica "Baixar N confirmadas" → vê barra de progresso      │
│  5. Clica "Baixar tudo (ZIP)" → navegador baixa arquivo ZIP  │
└──────────┬────────────────────────────────────────┬────────────┘
           │ HTTP (JSON / Stream)                   │
           ▼                                        ▼
┌───────────────────────────────────────────────────────────────┐
│                     SERVIDOR (VPS)                             │
│                                                               │
│  ┌─────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │ POST /extract│───→│ Sessions Map │───→│  /download (ZIP)  │  │
│  └──────┬──────┘    └──────┬───────┘    └────────┬─────────┘  │
│         │                  │                      │            │
│         ▼                  ▼                      ▼            │
│  ┌─────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │  Deezer API  │    │  downloader  │    │  cleanupSession  │  │
│  │  YouTube     │    │  .spawn      │    │  rm -rf pasta    │  │
│  │  Search      │    │  yt-dlp +    │    └──────────────────┘  │
│  │              │    │  ffmpeg      │                          │
│  └─────────────┘    └──────┬───────┘                          │
│                            │                                   │
│                            ▼                                   │
│                     ┌──────────────┐                          │
│                     │  ./musicas/  │                          │
│                     │  (disco VM)  │                          │
│                     └──────────────┘                          │
└───────────────────────────────────────────────────────────────┘
```

## Fluxo detalhado

### 1. Importar playlist

```
POST /api/extract
Body: { "url": "https://deezer.page.link/..." }
```

**Deezer:**
- Resolve shortlink (`deezer.page.link` → `link.deezer.com` → URL real)
- Busca na [API pública do Deezer](https://api.deezer.com) (`/playlist/{id}/tracks` ou `/album/{id}/tracks`)
- Retorna lista de músicas (título + artista + duração)

**YouTube:**
- Se a URL já for do YouTube, extrai metadados direto
- Para cada música da playlist Deezer, busca o melhor match no YouTube
  (`/api/session/{id}/search-youtube`)
- Usa `yt-dlp` com busca (`ytsearch:artista - titulo`) em lotes paralelos

**Resultado:** cria uma sessão com N músicas, cada uma com status `pending`.

### 2. Revisar e confirmar

Cada música aparece numa tabela com:

| Ação                    | Descrição                                  |
| ----------------------- | ------------------------------------------ |
| Checkbox: **Baixar**   | Marca como `confirmed`                     |
| Checkbox: desmarcar     | Marca como `skipped` (ignorada)            |
| Botão **↻**            | Abre modal para trocar o resultado do YouTube |
| **Baixar N confirmadas** | Dispara download de todas ao mesmo tempo  |

### 3. Download dos MP3s

```
POST /api/session/{id}/confirm-all
```

- Percorre as músicas `confirmed`
- Para cada uma: `spawn("yt-dlp", ["-x", "--audio-format", "mp3", ...])`
- Extrai o áudio com `ffmpeg` (formato MP3)
- Salva em `./musicas/<sessionId>/`
- Atualiza progresso no `Map` de sessões

**Acompanhamento:**
```
GET /api/session/{id}/progress
→ { total: 20, done: 15, failed: 1 }
```

O frontend faz **polling** a cada 2 segundos e mostra barra de progresso.

### 4. Baixar ZIP

Quando `done + failed >= total`, aparece o botão **"Baixar tudo (ZIP)"**.

```
GET /api/session/{id}/download
```

- Lê todos os MP3s de `./musicas/<sessionId>/`
- Compacta em ZIP com `archiver`
- **Apaga** a pasta do disco (`cleanupSession`)
- Retorna o ZIP pro navegador

> O disco da VM é limpo automaticamente pra não acumular espaço.

### 5. Gerenciamento de sessão

Sessões ficam em **memória** (`Map<string, Session>`). Se o servidor reiniciar,
sessões ativas são perdidas — aceitável para uso pessoal.

Cada sessão contém:
- `id`: identificador único
- `songs`: lista de `Song` com status, youtubeUrl, etc.
- `outputDir`: diretório de saída (sempre `./musicas/`)
- `progress`: contador de total / done / failed

## API completa

| Método | Rota                                         | Descrição                    |
| ------ | -------------------------------------------- | ---------------------------- |
| POST   | `/api/extract`                               | Importa playlist da URL      |
| GET    | `/api/session/{id}/songs?page=&limit=`       | Lista músicas (paginado)     |
| POST   | `/api/session/{id}/songs/{songId}`           | Confirma/skip/troca música   |
| POST   | `/api/session/{id}/confirm-all`              | Baixa todas confirmadas      |
| GET    | `/api/session/{id}/progress`                 | Status do download           |
| GET    | `/api/session/{id}/download`                 | Baixa ZIP com MP3s           |
| GET    | `/api/session/{id}/search-youtube?q=`        | Busca match no YouTube       |

## Deploy (VPS)

Sistema feito pra rodar em **VPS Linux** (não serverless) porque depende de
`yt-dlp` e `ffmpeg` no sistema operacional.

**Pré-requisitos da VM:**
- Ubuntu 22.04 / 24.04
- Node.js 20+
- `yt-dlp` (instalado via GitHub release)
- `ffmpeg`
- nginx (proxy reverso)
- PM2 (gestão de processo)

**Script de deploy:** `deploy-magalu.sh` na raiz do repositório.

```bash
# Na VM:
sudo bash deploy-magalu.sh
```

O script:
1. Instala todas as dependências do sistema
2. Cria usuário `playlist`
3. Clona o repositório em `/opt/playlist-to-mp3/`
4. Instala deps Node, faz build
5. Configura nginx (proxy porta 80 → 3000, timeouts longos)
6. Sobe com PM2 em `/opt/playlist-to-mp3/`

**Nginx:** configurado com `proxy_read_timeout 600s` e `proxy_send_timeout 600s`
porque downloads podem demorar.

## Limpeza de disco

O único diretório que acumula arquivos é `./musicas/<sessionId>/`. A limpeza
acontece **automaticamente** quando o usuário clica em "Baixar tudo (ZIP)" —
a função `cleanupSession()` apaga a pasta inteira depois de gerar o ZIP.

Se o usuário fechar o navegador sem baixar, os arquivos ficam no disco até:
- Uma nova playlist ser importada (sobrescreve)
- Limpeza manual via SSH (`rm -rf /opt/playlist-to-mp3/musicas/*`)

## Limitações conhecidas

- **Sessões em memória:** se o servidor reiniciar, downloads em andamento são perdidos
- **Sem autenticação:** qualquer pessoa com a URL pode usar o sistema
- **Sem fila:** downloads concorrentes podem sobrecarregar a VM
- **Apenas áudio:** não baixa vídeo
