# 🎵 Playlist to MP3

Importa playlists do **Deezer** ou **YouTube**, busca os vídeos no YouTube e
converte o áudio para **MP3**. Tudo pelo navegador, sem instalar nada.

---

## Como funciona

```
1. Cola a URL (Deezer / YouTube)
2. Revisa as músicas com checkbox
3. Clica "Baixar N confirmadas"
4. Vê o progresso dos downloads
5. Clica "Baixar tudo (ZIP)" → navegador baixa o arquivo
6. Servidor limpa os MP3s do disco automaticamente
```

Leia **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** para o detalhamento técnico
completo (API, fluxo, deploy, limpeza de disco).

---

## Como rodar localmente

### Pré-requisitos

- Node.js 20+
- [npm](https://npmjs.com)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp)
- [ffmpeg](https://ffmpeg.org/)

Instale as dependências de sistema:

```bash
# Ubuntu / Debian
sudo apt install ffmpeg

# Arch
sudo pacman -S ffmpeg

# macOS
brew install ffmpeg
```

Instale o yt-dlp (se não tiver):

```bash
# Linux
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
sudo chmod +x /usr/local/bin/yt-dlp
```

### Rodar

```bash
# Instalar dependências
npm install

# Build
npm run build

# Iniciar
npm start
# → http://localhost:3000
```

Para desenvolvimento com hot-reload:

```bash
npm run dev
```

---

## Estrutura do projeto

```
src/
├── app/
│   ├── page.tsx              # Página principal
│   ├── layout.tsx            # Layout global
│   └── api/
│       ├── extract/          # Importar playlist da URL
│       ├── browse/           # Listar pastas do servidor
│       └── session/[id]/     # CRUD de sessão + download
├── components/
│   ├── url-input             # Input de URL
│   ├── pagination            # Paginação da tabela
│   ├── search-modal          # Modal de troca de resultado
│   └── folder-picker-modal   # Seletor de pasta (deprecated)
├── lib/
│   ├── downloader.ts         # yt-dlp + ZIP + limpeza
│   ├── sessions.ts           # Gerenciamento de sessões (memória)
│   ├── youtube-search.ts     # Busca no YouTube com yt-dlp
│   └── extractors/
│       ├── deezer.ts         # API do Deezer
│       └── youtube.ts        # Extração de metadados do YouTube
└── types/
    └── index.ts              # Tipos TypeScript
```

---

## Deploy (VPS)

O app **não roda em serverless** (Firebase/Vercel) porque depende de
`yt-dlp` e `ffmpeg` no sistema. Precisa de uma **VPS Linux**.

Script de deploy automatizado: [`deploy-magalu.sh`](deploy-magalu.sh)

```bash
# Na VM:
sudo bash deploy-magalu.sh
```

Leia mais em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#deploy-vps).

---

## Licença

MIT
