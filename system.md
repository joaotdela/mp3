Projeto: Playlist to MP3

Uma aplicação que permite importar músicas ou playlists de plataformas como Spotify, Deezer e YouTube, revisar os resultados encontrados no YouTube e converter os áudios para MP3.

Objetivo

Facilitar a obtenção de arquivos MP3 a partir de playlists e músicas individuais, utilizando o YouTube como fonte de áudio e oferecendo uma etapa de validação para evitar correspondências incorretas.

Fluxo Principal
URL Spotify/Deezer/YouTube
            ↓
      Extrator
            ↓
Lista de músicas
            ↓
 Busca no YouTube
            ↓
Tela de revisão
            ↓
Confirmação do usuário
            ↓
Fila de download
            ↓
yt-dlp + FFmpeg
            ↓
MP3 / ZIP
Funcionalidades
Importação

Suporte para:

Música do Spotify
Playlist do Spotify
Música do Deezer
Playlist do Deezer
Vídeo do YouTube
Playlist do YouTube
Busca Inteligente

Para cada música:

Extrai:
Título
Artista
Duração
Pesquisa no YouTube.
Calcula uma confiança baseada em:
Nome da música
Nome do artista
Duração
Canal oficial
Revisão Manual

Antes do download:

Exibe o vídeo encontrado.
Permite abrir o link.
Permite trocar por outro resultado.
Permite ignorar músicas.

Exemplo:

Música	Resultado
Believer	✅ Confirmado
Numb	🔄 Trocar resultado
Yellow	❌ Ignorar
Download

Após a confirmação:

Download do áudio usando yt-dlp
Conversão para MP3 usando FFmpeg
Organização por playlist
Geração de ZIP para download
Biblioteca de Correspondências

Armazena correspondências já validadas:

Spotify Track
       ↓
YouTube URL

Benefícios:

Menos buscas futuras
Menos revisões
Melhor precisão
Arquitetura
Frontend
Next.js
React
Tailwind
Backend
NestJS
Processamento
yt-dlp
FFmpeg
Banco
PostgreSQL
Fila (opcional)
Redis
BullMQ
MVP

Primeira versão:

Colar URL
Extrair músicas
Buscar no YouTube
Revisar resultados
Converter para MP3
Baixar ZIP

Sem login, sem pagamentos e sem processamento distribuído.
