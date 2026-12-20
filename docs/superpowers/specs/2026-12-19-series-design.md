# Bloco B — Séries (SuperFlix + UnLimPlay)

Data: 2026-12-19. Depende do bloco A (perfis), já na `main`.

## Objetivo

Assistir séries no CryoFlix: descobrir séries, ver temporadas e episódios, abrir um episódio na SuperFlix ou na UnLimPlay e guardar o progresso de cada episódio no perfil ativo.

## Decisões

| Tema | Decisão |
|---|---|
| Progresso | Por episódio e por perfil (último episódio e ponto dentro de cada episódio). |
| Players de série | Só SuperFlix e UnLimPlay, ambos por TMDB ID. |
| Navegação | Página "Séries" no header; a busca do Catálogo vira mista (filmes + séries). |
| Sandbox do iframe | Declarado por provedor. Só quem precisa leva `allow-same-origin`, com o motivo no código. |
| Modelo de dados | Estender `watch_progress` (abordagem 1). |

Fora de escopo: bloqueio de títulos do admin para séries, dublagem brasileira por série, "Não tenho interesse" em séries, CSP (o site não tem uma hoje), "Continuar assistindo" na home (bloco C), redesenho visual (bloco D), temporada 0 no player.

## Fontes dos players

- SuperFlix: domínio atual `superflixapi.boats` (o `superflixapi.fun/doc` redireciona para ele). Série: `/serie/{tmdb}/{temporada}/{episódio}`. Opção de hash `#noEpList` esconde a lista de episódios do próprio player. Filmes continuam em `/filme/{imdb}`.
- UnLimPlay: `/f/embed/tv/{tmdb}/{temporada}/{episódio}`, sem chave de API (post do autor no ForoBeta, 26/07/2026). Domínio `unlimplay.com` não confirmado: o site recusa acesso automatizado (HTTP 444).
- Os dois domínios são configuráveis: `VITE_SUPERFLIX_BASE_URL` (padrão passa de `https://superflixapi.help` para `https://superflixapi.boats`) e `VITE_UNLIMPLAY_BASE_URL` (padrão `https://unlimplay.com`). Só `https:` é aceito, como já faz o serviço da SuperFlix.

## Backend

### Dados

Migração aditiva em `watch_progress`:

- `mediaType TEXT NOT NULL DEFAULT 'movie'` (`'movie'` ou `'tv'`);
- `season INTEGER NOT NULL DEFAULT 0`;
- `episode INTEGER NOT NULL DEFAULT 0`;
- troca do único `(profileId, movieId)` por `(profileId, mediaType, movieId, season, episode)`.

`movieId` mantém o nome e passa a guardar o TMDB ID do filme ou da série. Linhas existentes viram `movie/0/0` pelos padrões. Filmes sempre gravam `season = 0` e `episode = 0`.

### API do player (todas com `authMiddleware` + `requireProfile`)

- `POST /api/player/progress`: corpo atual mais `mediaType?: 'movie' | 'tv'` (padrão `'movie'`), `season?`, `episode?`. Com `'tv'`, `season` e `episode` são obrigatórios, inteiros ≥ 1. Com `'movie'`, são ignorados e gravados como 0. Validação zod; erro → 400.
- `GET /api/player/series/:tmdbId/progress`: progresso de todos os episódios da série no perfil: `[{ season, episode, progress, timestamp, updatedAt }]`.
- `GET /api/player/:movieId/progress`: inalterado (filmes).
- `GET /api/player/history`: cada item ganha `mediaType`, `season`, `episode`. Séries aparecem uma vez, no episódio com `updatedAt` mais recente. Filmes como hoje. Limite de 50 itens no total.

### Metadados (módulo `metadata`)

`TMDbClient` ganha: `getTrendingTv()` (`/trending/tv/week`), `searchTv(query, page)` (`/search/tv`), `getTvDetails(id)` (`/tv/{id}` com `append_to_response=external_ids`), `getTvSeason(id, n)` (`/tv/{id}/season/{n}`), `searchMulti(query, page)` (`/search/multi`). Todas em `pt-BR`, como as de filme.

Domínio: `SeriesDetails` (id = TMDb ID, name, overview, firstAirDate, posterUrl, backdropPath, voteAverage, imdbId, seasons: `{ seasonNumber, name, episodeCount, airDate }[]`) e `Episode` (seasonNumber, episodeNumber, name, overview, runtime, stillUrl, airDate). Mesmo formato de URL de imagem dos filmes.

Rotas novas, com o mesmo `metadataRateLimiter` e o mesmo cache dos filmes:

- `GET /api/series/trending`
- `GET /api/series/search?query=&page=` (mesmo parâmetro de `/api/metadata/search`)
- `GET /api/series/:id` — temporadas ordenadas, temporada 0 ("Especiais") no fim
- `GET /api/series/:id/season/:n` — episódios
- `GET /api/search?query=&page=` — `/search/multi` filtrado para `movie` e `tv`; cada item com `mediaType`

IDs validados com zod (inteiros positivos; `n` ≥ 0). Inexistente → 404 `{ message }`. TMDB indisponível ou sem chave → 503, como hoje.

## Frontend

### Rotas (dentro de `RequireProfile` e do `AppLayout`)

- `/series` — `SeriesPage`: séries em alta + busca de séries.
- `/series/:tmdbId` — `SeriesDetailPage`: backdrop, título, ano, sinopse; `<select>` de temporada; lista de episódios (número, nome, duração, sinopse curta, barra de progresso do perfil); botão principal "Continuar T{s}E{e}" (último episódio do perfil) ou "Assistir T1E1".
- `/series/:tmdbId/:season/:episode` — `EpisodePlayerPage`: abas SuperFlix | UnLimPlay, iframe, "Episódio anterior" / "Próximo episódio" (atravessando temporadas pela lista de temporadas e `episodeCount`), `WatchProgressPanel` do episódio.

Header: item "Séries". Catálogo: a busca passa a usar `/api/search`; itens de série levam a etiqueta "Série" e o link `/series/:id`.

### Players

Registro único de players de série (`seriesPlayers`), cada um com `id`, `name`, `buildUrl(tmdbId, season, episode)` e `sandbox`; o motivo de cada exceção fica comentado no código:

- SuperFlix: `{base}/serie/{tmdb}/{s}/{e}#noEpList`; `sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"`; motivo: verificação do Cloudflare (Turnstile) não roda em origem opaca.
- UnLimPlay: `{base}/f/embed/tv/{tmdb}/{s}/{e}`; `sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"`; motivo: sem `allow-same-origin` o player recusa tocar ("solo funciona en su sitio original"), com ou sem referrer. Liberado pelo usuário após o teste em navegador de 2026-12-20; o player exibe anúncio antes do vídeo.

Todo iframe: `referrerPolicy="no-referrer"`, `allow="autoplay; encrypted-media; fullscreen; picture-in-picture"`, `allowFullScreen`, `title` descritivo. Estado "Carregando player…" até o `onLoad`; sem `onLoad` em 15 s → "Não carregou? Tente o outro player." (iframe de outro domínio não informa falha).

### Progresso

`WatchProgressPanel` ganha a prop opcional `episode: { season, episode }`; com elas grava e lê por episódio (`['progress', profileId, 'tv', tmdbId, season, episode]`). O salvamento segue manual ("Salvar um ponto de um player externo"), porque os players externos não informam o tempo. Abrir um episódio chama `POST /api/player/progress/start` (`{ movieId, season, episode }`, 204), que grava uma entrada com `timestamp` 0 se ainda não existir, para o "Continuar" funcionar sem tempo salvo.

### Dados no cliente

TanStack Query; chamadas em `services/api/seriesService.ts` e `services/api/searchService.ts`; hooks em `hooks/queries/` (`useTrendingSeries`, `useSeriesSearch`, `useSeries`, `useSeason`, `useSearch`, `useSeriesProgress`). Chaves de metadado (`series`, `search`) entram na lista que não é apagada na troca de perfil; chaves de progresso levam o id do perfil. Componentes novos: named export, um por arquivo, Tailwind, `focus-visible` em todo interativo, `motion-reduce:` em toda transição, tokens do DESIGN.md.

## Erros

| Situação | Comportamento |
|---|---|
| TMDB fora/sem chave | 503; tela "Não foi possível carregar a série" + "Tentar novamente". |
| Série/temporada/episódio inexistente | 404; página do episódio mostra "Episódio não encontrado" + link para a série. |
| Temporada 0 | Aparece no seletor, no fim; não abre no player (rota exige ≥ 1). |
| Progresso `tv` sem temporada/episódio | 400. |
| Player não carrega | Estado de erro após 15 s sem `onLoad`; sugere o outro player. |

## Testes

- Backend (in-memory, supertest): progresso de episódio salvar/ler; filme e episódio do mesmo TMDB ID sem conflito; isolamento entre perfis; `GET /player/series/:id/progress`; histórico com uma linha por série no episódio mais recente; 400 de validação.
- Unitários do adaptador TMDB→`Series`/`Episode` (cliente falso) e da ordem das temporadas.
- Migração: PostgreSQL descartável no Docker com dados do bloco A; `prisma migrate diff` sem diferença.
- Frontend: `tsc`, lint, build; navegador: página Séries, troca de temporada, player com as duas abas. Exige `TMDB_API_KEY` no `backend/.env` local, colocada pelo usuário.
