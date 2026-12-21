# Bloco C — Minha lista, Continuar assistindo e recomendações por perfil

Data: 2026-12-21. Depende dos blocos A (perfis) e B (séries), já na `main`.

## Objetivo

Dar a cada perfil uma Home no estilo Netflix/Prime: continuar de onde parou, guardar títulos numa lista e receber recomendações a partir do que assistiu.

## Decisões

| Tema | Decisão |
|---|---|
| Onde aparece | A Home vira o hub: fileiras Continuar assistindo, Minha lista, "Porque você assistiu X" e Em alta. Página `/my-list` e botão "+ Minha lista" nas páginas de filme e de série. A fileira de recomendados sai do Catálogo. |
| Recomendações | Até 2 fileiras "Porque você assistiu {título}", uma para cada um dos 2 últimos títulos vistos (filme ou série), com as recomendações do TMDb. |
| Continuar assistindo | Filme abaixo de 90%; série aponta para o episódio em andamento ou para o próximo. Barra de progresso e "Remover da fileira". |
| Arquitetura | Uma rota por fileira (abordagem 1); a Home faz uma query por fileira. |
| Minha lista | Tabela nova `my_list` por perfil, com título e pôster guardados no momento da adição. |

Fora de escopo: visual caprichado das fileiras (hover, animações, card que expande) — bloco D; "Não tenho interesse" para séries; recomendações por gênero; reordenar a lista.

## Dados

Tabela nova `my_list` (model Prisma `MyListItem`):

| Campo | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `profileId` | FK `profiles` | `onDelete: Cascade` |
| `mediaType` | string | `'movie'` ou `'tv'` |
| `tmdbId` | int | |
| `title` | string | copiado do TMDb na adição |
| `posterPath` | string? | copiado do TMDb na adição |
| `addedAt` | DateTime | `@default(now())` |

Única por `(profileId, mediaType, tmdbId)`. Índice por `(profileId, addedAt)`. Limite de 200 itens por perfil, aplicado no caso de uso.

Título e pôster vêm do TMDb no backend, nunca do corpo da requisição. Com isso a lista aparece mesmo com o TMDb fora do ar.

O resto reaproveita o que já existe: `watch_progress` (bloco B) e `hiddenMovieIds` nas preferências do perfil (bloco A).

Sem `DATABASE_URL`, a lista usa um repositório em memória, como o progresso.

## Rotas

Todas exigem login e perfil ativo (`requireProfile`, cabeçalho `X-Profile-Id`). `mediaType` aceita `movie` ou `tv`; `id` é inteiro positivo. Validação com zod; entrada inválida → 400.

`posterUrl` é a URL completa (`https://image.tmdb.org/t/p/w500{posterPath}`), como nas rotas de metadados existentes, ou `null` sem pôster.

### Minha lista

- `GET /api/my-list` → `{ items: [{ mediaType, id, title, posterUrl, addedAt }] }`, do mais recente para o mais antigo.
- `PUT /api/my-list/:mediaType/:id` → adiciona e devolve o item. Idempotente: repetir não duplica nem muda `addedAt`. Título inexistente no TMDb → 404. Falha do TMDb → o erro dele é repassado, como nas rotas de metadados (503 indisponível, 502 resposta inválida). Lista com 200 itens → 409 com a mensagem "Sua lista está cheia. Remova um título para adicionar outro."
- `DELETE /api/my-list/:mediaType/:id` → 204, mesmo se o item não estava na lista.

### Continuar assistindo

`GET /api/continue-watching` → `{ items: [...] }`, até 20, do mais recente para o mais antigo (`updatedAt` do progresso).

Cada item: `{ mediaType, id, title, posterUrl, progress (0–1), href }`, e para série também `season` e `episode` do episódio que o card abre.

Regras:

- Filme: entra se tem registro de progresso e `progress < 0.9`. `href` = `/watch/{id}`.
- Série: vale o episódio mais recente (como no `listRecent`).
  - Episódio abaixo de 90% (inclui o marcador de "aberto", progresso 0): o card abre esse episódio, com a barra desse episódio.
  - Episódio com 90% ou mais: o card abre o próximo, com barra zerada. Próximo = mesmo `season`, `episode + 1`, se `episode + 1 <= episode_count` da temporada; senão, E1 da próxima temporada com número maior que 0 e `episode_count > 0`.
  - Sem próximo episódio: a série sai da fileira.
  - `href` = `/series/{id}/{season}/{episode}`.
- Título, pôster e contagem de episódios vêm do TMDb, com o cache que o projeto já usa.
- Se o TMDb falhar para um item, só esse item sai da resposta; a rota não falha por causa dele.

`DELETE /api/continue-watching/:mediaType/:id` → 204. Apaga o progresso daquele título no perfil ativo; numa série, de todos os episódios. Consequência aceita: o título também sai do histórico da Conta e deixa de ser base para "Porque você assistiu".

### Porque você assistiu

`GET /api/recommendations/because-you-watched` → `{ groups: [{ seed: { mediaType, id, title }, items: [{ mediaType, id, title, posterUrl }] }] }`.

- Sementes: os 2 títulos distintos mais recentes do histórico do perfil (filme ou série).
- Itens: recomendações do TMDb para cada semente (`/movie/{id}/recommendations` já existe; `/tv/{id}/recommendations` é novo no `TMDbClient`), em cache por 6 horas por semente.
- Filtros: tira o que está na Minha lista, o que aparece no histórico do perfil e os filmes em `hiddenMovieIds`. Filmes bloqueados pelo admin já saem pelo filtro existente.
- Grupo que fica vazio depois dos filtros não é devolvido.
- Se o TMDb falhar para uma semente, o grupo dela sai; se falhar para todas, a rota devolve o erro do TMDb (503 ou 502).

### Módulo antigo de recomendações

O módulo `recommendation` atual (`GET /api/recommendations`, `GET /api/recommendations/:userId`, `POST /api/recommendations/feedback`) é um esqueleto sobre o banco em memória de vídeos e nada no site o usa. Ele é substituído pela rota acima. A entrada correspondente em `frontend/src/shared/constants/microservices.ts` (ApiExplorer) passa a descrever a rota nova.

## Frontend

### Serviços e hooks

- `services/api/libraryService.ts`, via `httpClient` (componentes não usam `fetch`).
- Hooks em `hooks/queries/useLibrary.ts`:
  - `useMyList` — chave `['my-list', profileId]`.
  - `useContinueWatching` — chave `['continue-watching', profileId]`.
  - `useBecauseYouWatched` — chave `['because-you-watched', profileId]`.
  - Mutations `useToggleMyList` (adiciona ou remove) e `useRemoveFromContinueWatching`.
- As três chaves ficam fora de `SHARED_QUERY_ROOTS`; trocar de perfil as limpa.
- Invalidações:
  - Adicionar ou remover da lista → `my-list` e `because-you-watched`.
  - Salvar progresso (filme ou episódio) ou remover da fileira → `continue-watching`, `because-you-watched` e `profile-history`.

### Home

Com perfil ativo, de cima para baixo:

1. Destaque do topo (como hoje).
2. Continuar assistindo: card com barra de progresso; série mostra "T{s}E{e}". Botão "Remover da fileira" com confirmação, porque apaga o progresso.
3. Minha lista: itens mais recentes e link "Ver tudo" para `/my-list`.
4. "Porque você assistiu {título}": até 2 fileiras.
5. Em alta (como hoje).

Cada fileira tem estado próprio: esqueleto ao carregar, mensagem com "Tentar de novo" no erro, e some quando vazia. Perfil novo vê só o destaque e Em alta. Sem login, a Home fica como hoje.

As fileiras reaproveitam o `Section`, que já rola na horizontal com CSS (`overflow-x-auto`, `snap-x`); ele ganha uma área opcional `action` para o link "Ver tudo". Sem biblioteca de carrossel. Tudo em Tailwind.

### Botão "+ Minha lista"

Componente `MyListButton` em `/watch/:id` e em `/series/:id`. Mostra "+ Minha lista" ou "✓ Na minha lista" conforme `useMyList`; um clique adiciona ou remove. No 409, mostra a mensagem de lista cheia.

### Página `/my-list`

Grade com filmes e séries (selo "Série" como no Catálogo), botão de remover em cada card e estado vazio com chamada para o Catálogo. Item "Minha lista" no menu do header.

### Catálogo

A fileira de recomendados sai. O Catálogo fica com Em alta e a busca mista.

## Erros

- TMDb fora: Minha lista aparece; Continuar assistindo perde só os itens que falharem; recomendações mostram erro com "Tentar de novo"; adicionar à lista devolve o erro do TMDb (503, "serviço indisponível").
- Cada rota usa só o perfil validado do cabeçalho; um perfil não lê nem apaga dados de outro.

## Testes

- Backend (jest + supertest):
  - Minha lista: adicionar, repetir sem duplicar, remover, limite de 200, 404 do TMDb, entrada inválida, isolamento entre perfis.
  - Continuar assistindo: filme abaixo e acima de 90%, episódio em andamento, próximo episódio, virada de temporada, fim da série, item com falha no TMDb, remover da fileira (filme e série).
  - Porque você assistiu: sementes, filtros (lista, histórico, escondidos), grupo vazio, falha parcial e total do TMDb.
- Migração aplicada num Postgres descartável com dados dos blocos A e B, e `prisma migrate diff` sem diferença.
- Frontend: `tsc`, lint e build.
- e2e: ajustar o teste do Catálogo se depender da fileira de recomendados; teste novo que adiciona um título à lista e o vê na Home e em `/my-list`.
- Navegador: teste manual no fim, como no bloco B.
