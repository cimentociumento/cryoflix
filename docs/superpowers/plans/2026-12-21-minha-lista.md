# Bloco C — Minha lista, Continuar assistindo e recomendações: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar a cada perfil uma Home no estilo Netflix/Prime: continuar de onde parou, guardar títulos numa lista e receber recomendações a partir do que assistiu.

**Architecture:** O backend ganha o módulo `library` com uma tabela `my_list` por perfil, um catálogo de títulos em cache sobre o `TMDbClient` (`TitleCatalog`) e três grupos de rotas: `/api/my-list`, `/api/continue-watching` e `/api/recommendations/because-you-watched` (que substitui o esqueleto antigo do módulo `recommendation`). O frontend ganha um serviço e hooks de biblioteca, o botão "+ Minha lista", a página `/my-list` e as fileiras da Home; a fileira de recomendados sai do Catálogo. Spec: `docs/superpowers/specs/2026-12-21-minha-lista-design.md`.

**Tech Stack:** Backend Express 5, Prisma 5.22 (PostgreSQL, com fallback em memória), zod 4, jest + ts-jest + supertest. Frontend React 19, react-router-dom 7, TanStack Query 5, Tailwind 4 (tokens `@theme` em `frontend/src/index.css`), TypeScript. e2e Playwright.

## Global Constraints

- Branch de trabalho: `feat/minha-lista`, criada a partir de `main`. Nunca commitar em `main`.
- Commits em português, verbo no presente ("Adiciona …", "Mostra …"). **Nunca** adicionar o trailer `Co-Authored-By`.
- Nunca commitar `backend/.env` nem `.superpowers/`.
- Nunca rodar migração contra banco real; só contra um PostgreSQL descartável no Docker.
- Testes do backend: `cd backend && npx jest` (o `jest.setup` força `DATABASE_URL=''`, modo em memória). Tipos: `cd backend && npx tsc --noEmit`. Lint: `cd backend && npm run lint` com 0 erros (há 48 avisos antigos).
- Depois de mudar `backend/prisma/schema.prisma`: `cd backend && npx prisma generate` (gera o client; não toca em banco).
- Checagens do frontend: `cd frontend && npx tsc -p tsconfig.json --noEmit`, `npm run lint` (0 erros, 0 avisos) e `npm run build`. **Nunca** rodar `tsc -b` (gera `.js` dentro de `src`).
- Dado de servidor só via TanStack Query; chamadas HTTP só em `frontend/src/services/api/*`; componentes não usam `fetch`.
- Chaves de query do perfil levam o id do perfil e **não** entram em `SHARED_QUERY_ROOTS` (`frontend/src/app/providers/ProfileProvider.tsx`): `['my-list', perfil]`, `['continue-watching', perfil]`, `['because-you-watched', perfil]`.
- Componentes novos: named export, um por arquivo, PascalCase, Tailwind com os tokens do DESIGN.md (`ink`, `velvet`, `smoke`, `bone`, `marquee`, `gold`), sem `#fff`/`#000` puros, `focus-visible:` em todo elemento interativo, `motion-reduce:` em toda transição.
- Rotas novas exigem `authMiddleware` + `requireProfile` e usam só o perfil validado (`req.profile`).
- Título e pôster da Minha lista vêm do TMDb no backend, nunca do corpo da requisição.
- Valores fixos: lista com no máximo **200** itens; Continuar assistindo com no máximo **20** itens; título "terminado" a partir de **0.9** de progresso; recomendações em cache por **6 horas**; até **2** grupos "Porque você assistiu".
- Textos fixos: "Sua lista está cheia. Remova um título para adicionar outro.", "+ Minha lista", "✓ Na minha lista", "Minha lista", "Ver tudo", "Continuar assistindo", "Remover da fileira", "Porque você assistiu {título}", "Tentar de novo", "Série" (etiqueta).
- Sem `console.log`.

## Mapa de arquivos

Backend (módulo novo `backend/src/modules/library/`):
- `domain/Library.ts` — `LibraryMediaType`, `TitleCard`, `posterUrl()`.
- `domain/MyList.ts` — `MyListItem`, `IMyListRepository`, limite e mensagem de lista cheia.
- `application/TitleCatalog.ts` — título/pôster/temporadas e recomendações do TMDb, com cache.
- `application/MyListUseCases.ts` — listar, adicionar, remover.
- `application/ContinueWatching.ts` — regras do Continuar assistindo e `nextEpisode()`.
- `application/BecauseYouWatched.ts` — grupos "Porque você assistiu".
- `infrastructure/PrismaMyListRepository.ts` e `InMemoryMyListRepository.ts` — persistência.
- `presentation/librarySchemas.ts`, `activeProfile.ts`, `MyListController.ts`, `ContinueWatchingController.ts`, `RecommendationsController.ts`, `libraryRoutes.ts` — API.

Backend (existentes):
- `backend/prisma/schema.prisma` + `backend/prisma/migrations/20261221120000_my_list/migration.sql` — tabela `my_list`.
- `backend/src/modules/metadata/infrastructure/http/TMDbClient.ts` — `getTvRecommendations()`.
- `backend/src/modules/player/domain/repositories/IPlayerRepository.ts`, `infrastructure/repositories/PlayerRepository.ts`, `InMemoryPlayerRepository.ts` — `deleteTitle()`.
- `backend/src/shared/infrastructure/persistence/InMemoryDatabase.ts` — mapa `myList`.
- `backend/src/modules/profile/infrastructure/InMemoryProfileRepository.ts` — cascata da lista ao apagar perfil.
- `backend/src/shared/container.ts` — `myListRepository`, `titleCatalog`.
- `backend/src/routes/index.ts` — montagem das rotas.
- `backend/src/modules/recommendation/` — **removido**.
- `backend/tests/integration/app.spec.ts` — sai o teste da rota antiga.

Frontend:
- `frontend/src/shared/types/index.ts` — `TitleCard`, `MyListItem`, `ContinueWatchingItem`, `RecommendationGroup`.
- `frontend/src/services/api/libraryService.ts` — chamadas HTTP (novo).
- `frontend/src/hooks/queries/useLibrary.ts` — queries, mutations, `invalidateWatchActivity()` (novo).
- `frontend/src/shared/utils/titleHref.ts` — destino do card por tipo (novo).
- `frontend/src/components/MyListButton/MyListButton.tsx` (novo), `frontend/src/components/ContinueCard/ContinueCard.tsx` (novo), `frontend/src/components/Section/Section.tsx` (área `action`).
- `frontend/src/pages/MyList/MyListPage.tsx` (novo), `frontend/src/pages/Home/components/HomeRows.tsx` (novo), `frontend/src/pages/Home/HomePage.tsx`, `frontend/src/pages/Catalog/CatalogPage.tsx`, `frontend/src/pages/Watch/WatchPage.tsx`, `frontend/src/pages/Watch/components/WatchProgressPanel.tsx`, `frontend/src/pages/Series/SeriesDetailPage.tsx`, `frontend/src/pages/Series/EpisodePlayerPage.tsx`, `frontend/src/routes/AppRoutes.tsx`, `frontend/src/layouts/AppLayout.tsx`, `frontend/src/shared/constants/microservices.ts`.

e2e:
- `e2e/tests/library-home.spec.ts` (novo).

---

### Task 1: Catálogo de títulos do TMDb (`TitleCatalog`)

**Files:**
- Modify: `backend/src/modules/metadata/infrastructure/http/TMDbClient.ts` (novo método logo depois de `getRecommendations`, ~linha 271)
- Create: `backend/src/modules/library/domain/Library.ts`
- Create: `backend/src/modules/library/application/TitleCatalog.ts`
- Test: `backend/tests/unit/title-catalog.spec.ts`

**Interfaces:**
- Consumes: `TMDbClient.getMovieDetails(id): Promise<TMDbMovie | null>`, `TMDbClient.getTvDetails(id): Promise<TMDbTvDetails | null>`, `TMDbClient.getRecommendations(id): Promise<TMDbMovie[]>`, `BlockedMoviesFilter.blockedIds(ids: number[]): Promise<Set<number>>`, `ICacheProvider` (`get` devolve `null` quando não há).
- Produces:
  - `TMDbClient.getTvRecommendations(id: number): Promise<TMDbTv[]>`
  - `type LibraryMediaType = 'movie' | 'tv'`
  - `type TitleCard = { mediaType: LibraryMediaType; id: number; title: string; posterUrl: string | null }`
  - `posterUrl(path: string | null): string | null`
  - `type TitleInfo = { mediaType; id; title; posterPath: string | null; seasons: Array<{ seasonNumber: number; episodeCount: number }> }`
  - `class TitleCatalog { constructor(tmdb, cache, blockedFilter); title(mediaType, id): Promise<TitleInfo>; recommendations(mediaType, id): Promise<TitleCard[]> }` — `title` lança `NotFoundError` para título inexistente.

- [ ] **Step 1: Criar a branch**

```bash
git checkout main
git checkout -b feat/minha-lista
```

- [ ] **Step 2: Escrever o teste que falha**

Criar `backend/tests/unit/title-catalog.spec.ts`:

```ts
import { InMemoryCacheProvider } from '../../src/shared/infrastructure/cache';
import { TMDbClient } from '../../src/modules/metadata/infrastructure/http/TMDbClient';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { NotFoundError } from '../../src/shared/domain/errors/NotFoundError';
import { TitleCatalog } from '../../src/modules/library/application/TitleCatalog';

const upstreamGet = jest.fn();
const client = new TMDbClient({ get: (url, config) => upstreamGet(url, config) });
const noneBlocked = () => ({ blockedIds: jest.fn(async (_ids: number[]) => new Set<number>()) });
const build = (blocked = noneBlocked()) => new TitleCatalog(client, new InMemoryCacheProvider(), blocked);

describe('TitleCatalog', () => {
  beforeEach(() => upstreamGet.mockReset());

  it('lê título e pôster de um filme e guarda em cache', async () => {
    upstreamGet.mockResolvedValue({ id: 550, title: 'Clube da Luta', overview: '', poster_path: '/f.jpg', vote_average: 8, genre_ids: [] });
    const catalog = build();

    const first = await catalog.title('movie', 550);
    const second = await catalog.title('movie', 550);

    expect(first).toEqual({ mediaType: 'movie', id: 550, title: 'Clube da Luta', posterPath: '/f.jpg', seasons: [] });
    expect(second).toEqual(first);
    expect(upstreamGet).toHaveBeenCalledTimes(1);
    expect(upstreamGet).toHaveBeenCalledWith('/movie/550', expect.anything());
  });

  it('lê nome, pôster e temporadas de uma série', async () => {
    upstreamGet.mockResolvedValue({
      id: 1399,
      name: 'Série de teste',
      poster_path: '/g.jpg',
      seasons: [
        { season_number: 0, name: 'Especiais', episode_count: 3 },
        { season_number: 1, name: 'Temporada 1', episode_count: 10 },
      ],
    });

    expect(await build().title('tv', 1399)).toEqual({
      mediaType: 'tv',
      id: 1399,
      title: 'Série de teste',
      posterPath: '/g.jpg',
      seasons: [{ seasonNumber: 0, episodeCount: 3 }, { seasonNumber: 1, episodeCount: 10 }],
    });
  });

  it('lança NotFoundError para título inexistente', async () => {
    upstreamGet.mockRejectedValue(new HttpClientError('Não existe', 404));
    await expect(build().title('movie', 9)).rejects.toBeInstanceOf(NotFoundError);
    await expect(build().title('tv', 9)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('devolve recomendações como cards e tira filmes bloqueados', async () => {
    upstreamGet.mockResolvedValueOnce({ results: [{ id: 1, name: 'Série A', poster_path: '/a.jpg' }] });
    const tv = await build().recommendations('tv', 1399);
    expect(upstreamGet).toHaveBeenCalledWith('/tv/1399/recommendations', expect.anything());
    expect(tv).toEqual([{ mediaType: 'tv', id: 1, title: 'Série A', posterUrl: 'https://image.tmdb.org/t/p/w500/a.jpg' }]);

    upstreamGet.mockResolvedValueOnce({
      results: [
        { id: 10, title: 'Filme livre', poster_path: null },
        { id: 11, title: 'Filme bloqueado', poster_path: null },
      ],
    });
    const blocked = { blockedIds: jest.fn(async (_ids: number[]) => new Set([11])) };
    const movies = await build(blocked).recommendations('movie', 550);
    expect(upstreamGet).toHaveBeenLastCalledWith('/movie/550/recommendations', expect.anything());
    expect(movies).toEqual([{ mediaType: 'movie', id: 10, title: 'Filme livre', posterUrl: null }]);
    expect(blocked.blockedIds).toHaveBeenCalledWith([10, 11]);
  });

  it('guarda as recomendações em cache, mas relê o bloqueio a cada chamada', async () => {
    upstreamGet.mockResolvedValue({ results: [{ id: 12, title: 'Filme', poster_path: null }] });
    const blocked = noneBlocked();
    const catalog = build(blocked);

    expect(await catalog.recommendations('movie', 600)).toHaveLength(1);
    blocked.blockedIds.mockResolvedValueOnce(new Set([12]));
    expect(await catalog.recommendations('movie', 600)).toEqual([]);
    expect(upstreamGet).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `cd backend && npx jest tests/unit/title-catalog.spec.ts`
Expected: FAIL — `Cannot find module '../../src/modules/library/application/TitleCatalog'`.

- [ ] **Step 4: Adicionar `getTvRecommendations` ao `TMDbClient`**

Em `backend/src/modules/metadata/infrastructure/http/TMDbClient.ts`, logo depois do método `getRecommendations`:

```ts
  async getTvRecommendations(id: number): Promise<TMDbTv[]> {
    return this.parseTvList(await this.request('/tv/' + id + '/recommendations', undefined, 'Série não encontrada.'));
  }
```

- [ ] **Step 5: Criar o domínio da biblioteca**

Criar `backend/src/modules/library/domain/Library.ts`:

```ts
export type LibraryMediaType = 'movie' | 'tv';

/** Card de título nas fileiras da Home e na Minha lista. */
export type TitleCard = {
  mediaType: LibraryMediaType;
  id: number; // TMDb ID
  title: string;
  posterUrl: string | null;
};

const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';

export const posterUrl = (path: string | null): string | null => (path ? `${POSTER_BASE}${path}` : null);
```

- [ ] **Step 6: Criar o `TitleCatalog`**

Criar `backend/src/modules/library/application/TitleCatalog.ts`:

```ts
import type { ICacheProvider } from '../../../shared/infrastructure/cache';
import { NotFoundError } from '../../../shared/domain/errors/NotFoundError';
import type { TMDbClient } from '../../metadata/infrastructure/http/TMDbClient';
import type { BlockedMoviesFilter } from '../../metadata/infrastructure/services/BlockedMoviesFilter';
import { posterUrl, type LibraryMediaType, type TitleCard } from '../domain/Library';

type CatalogSource = Pick<TMDbClient, 'getMovieDetails' | 'getTvDetails' | 'getRecommendations' | 'getTvRecommendations'>;

export type TitleInfo = {
  mediaType: LibraryMediaType;
  id: number;
  title: string;
  posterPath: string | null;
  /** Vazio para filmes. */
  seasons: Array<{ seasonNumber: number; episodeCount: number }>;
};

const TITLE_TTL = 12 * 60 * 60; // 12 horas
const RECOMMENDATIONS_TTL = 6 * 60 * 60; // 6 horas

/** Título, pôster, temporadas e recomendações do TMDb, com cache, para as fileiras do perfil. */
export class TitleCatalog {
  constructor(
    private readonly tmdb: CatalogSource,
    private readonly cache: ICacheProvider,
    private readonly blockedFilter: Pick<BlockedMoviesFilter, 'blockedIds'>,
  ) {}

  async title(mediaType: LibraryMediaType, id: number): Promise<TitleInfo> {
    const key = `library:title:${mediaType}:${id}`;
    const hit = await this.cache.get<TitleInfo>(key);
    if (hit !== null) return hit;
    const info = mediaType === 'movie' ? await this.loadMovie(id) : await this.loadSeries(id);
    await this.cache.set(key, info, TITLE_TTL);
    return info;
  }

  async recommendations(mediaType: LibraryMediaType, id: number): Promise<TitleCard[]> {
    const key = `library:recommendations:${mediaType}:${id}`;
    let cards = await this.cache.get<TitleCard[]>(key);
    if (cards === null) {
      cards = mediaType === 'movie'
        ? (await this.tmdb.getRecommendations(id)).map((movie): TitleCard => ({
            mediaType: 'movie', id: movie.id, title: movie.title, posterUrl: posterUrl(movie.poster_path ?? null),
          }))
        : (await this.tmdb.getTvRecommendations(id)).map((tv): TitleCard => ({
            mediaType: 'tv', id: tv.id, title: tv.name, posterUrl: posterUrl(tv.poster_path),
          }));
      await this.cache.set(key, cards, RECOMMENDATIONS_TTL);
    }
    // O bloqueio do admin vale só para filmes e é lido a cada chamada, fora do cache.
    const blocked = await this.blockedFilter.blockedIds(
      cards.filter((card) => card.mediaType === 'movie').map((card) => card.id),
    );
    return cards.filter((card) => card.mediaType === 'tv' || !blocked.has(card.id));
  }

  private async loadMovie(id: number): Promise<TitleInfo> {
    const movie = await this.tmdb.getMovieDetails(id);
    if (!movie) throw new NotFoundError('Filme', id);
    return { mediaType: 'movie', id, title: movie.title, posterPath: movie.poster_path ?? null, seasons: [] };
  }

  private async loadSeries(id: number): Promise<TitleInfo> {
    const tv = await this.tmdb.getTvDetails(id);
    if (!tv) throw new NotFoundError('Série', id);
    return {
      mediaType: 'tv',
      id,
      title: tv.name,
      posterPath: tv.poster_path,
      seasons: tv.seasons.map((season) => ({ seasonNumber: season.season_number, episodeCount: season.episode_count })),
    };
  }
}
```

- [ ] **Step 7: Rodar e ver passar**

Run: `cd backend && npx jest tests/unit/title-catalog.spec.ts`
Expected: PASS (5 testes).

Run: `cd backend && npx tsc --noEmit && npm run lint`
Expected: sem erros de tipo; lint com 0 erros.

- [ ] **Step 8: Commit**

```bash
git add backend/src/modules/metadata/infrastructure/http/TMDbClient.ts backend/src/modules/library backend/tests/unit/title-catalog.spec.ts
git commit -m "Adiciona o catálogo de títulos do TMDb para as fileiras do perfil"
```

---

### Task 2: Minha lista no backend

**Files:**
- Modify: `backend/prisma/schema.prisma` (model `Profile` e model novo `MyListItem`)
- Create: `backend/prisma/migrations/20261221120000_my_list/migration.sql`
- Create: `backend/src/modules/library/domain/MyList.ts`
- Modify: `backend/src/shared/infrastructure/persistence/InMemoryDatabase.ts`
- Create: `backend/src/modules/library/infrastructure/InMemoryMyListRepository.ts`
- Create: `backend/src/modules/library/infrastructure/PrismaMyListRepository.ts`
- Modify: `backend/src/modules/profile/infrastructure/InMemoryProfileRepository.ts` (método `delete`)
- Modify: `backend/src/shared/container.ts`
- Create: `backend/src/modules/library/application/MyListUseCases.ts`
- Create: `backend/src/modules/library/presentation/librarySchemas.ts`
- Create: `backend/src/modules/library/presentation/activeProfile.ts`
- Create: `backend/src/modules/library/presentation/MyListController.ts`
- Create: `backend/src/modules/library/presentation/libraryRoutes.ts`
- Modify: `backend/src/routes/index.ts`
- Test: `backend/tests/integration/my-list.spec.ts`

**Interfaces:**
- Consumes (Task 1): `TitleCatalog.title(mediaType, id): Promise<TitleInfo>`, `posterUrl()`, `TitleCard`, `LibraryMediaType`.
- Produces:
  - `MAX_MY_LIST_ITEMS = 200`, `MY_LIST_FULL_MESSAGE`
  - `type MyListItem = { profileId: string; mediaType: LibraryMediaType; tmdbId: number; title: string; posterPath: string | null; addedAt: Date }`
  - `interface IMyListRepository { list(profileId); find(profileId, mediaType, tmdbId); count(profileId); add(item: Omit<MyListItem, 'addedAt'>); remove(profileId, mediaType, tmdbId) }`
  - `container.myListRepository: IMyListRepository`, `container.titleCatalog: TitleCatalog`
  - `class MyListUseCases { list(profileId): Promise<MyListView[]>; add(profileId, mediaType, id): Promise<MyListView>; remove(profileId, mediaType, id): Promise<void> }`, `type MyListView = TitleCard & { addedAt: string }`
  - `titleParamsSchema` (zod: `{ mediaType: 'movie' | 'tv'; id: inteiro positivo }`), `activeProfile(req): Profile`
  - `libraryRoutes.ts` exporta `myListRoutes`; Tasks 3 e 4 acrescentam `continueWatchingRoutes` e `recommendationRoutes` no mesmo arquivo.
  - API: `GET /api/my-list` → `{ items: MyListView[] }`; `PUT /api/my-list/:mediaType/:id` → `MyListView`; `DELETE /api/my-list/:mediaType/:id` → 204.

- [ ] **Step 1: Escrever o teste de integração que falha**

Criar `backend/tests/integration/my-list.spec.ts`:

```ts
import request from 'supertest';
import { createApp } from '../../src/app';
import { container } from '../../src/shared/container';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});

// Ids altos e novos a cada teste: o cache de títulos é compartilhado entre as suítes.
let lastId = 92_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({
  id, title: `Filme ${id}`, overview: '', poster_path: `/m${id}.jpg`, vote_average: 7, genre_ids: [],
});
const tmdbSeries = (id: number) => ({
  id, name: `Série ${id}`, overview: '', poster_path: null, backdrop_path: null, vote_average: 7, imdb_id: null, seasons: [],
});

describe('Minha lista', () => {
  let owner: Session;

  beforeEach(async () => {
    owner = await account(app);
    jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => tmdbMovie(id));
    jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id));
  });

  afterEach(() => jest.restoreAllMocks());

  it('adiciona filme e série com título e pôster do TMDb, do mais recente para o mais antigo', async () => {
    const movieId = freshId();
    const seriesId = freshId();

    const added = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));
    expect(added.status).toBe(200);
    expect(added.body).toMatchObject({
      mediaType: 'movie', id: movieId, title: `Filme ${movieId}`, posterUrl: `https://image.tmdb.org/t/p/w500/m${movieId}.jpg`,
    });
    expect(typeof added.body.addedAt).toBe('string');
    await request(app).put(`/api/my-list/tv/${seriesId}`).set(as(owner)).expect(200);

    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.status).toBe(200);
    expect(list.body.items.map((item: { mediaType: string; id: number }) => `${item.mediaType}:${item.id}`))
      .toEqual([`tv:${seriesId}`, `movie:${movieId}`]);
    expect(list.body.items[0]).toMatchObject({ title: `Série ${seriesId}`, posterUrl: null });
  });

  it('não duplica nem consulta o TMDb de novo ao repetir a adição', async () => {
    const movieId = freshId();
    const first = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));
    const second = await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner));

    expect(second.status).toBe(200);
    expect(second.body.addedAt).toBe(first.body.addedAt);
    expect(container.tmdbClient.getMovieDetails).toHaveBeenCalledTimes(1);
    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.body.items).toHaveLength(1);
  });

  it('remove o título e responde 204 mesmo quando ele não está na lista', async () => {
    const movieId = freshId();
    await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(200);

    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(204);
    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(204);
    const list = await request(app).get('/api/my-list').set(as(owner));
    expect(list.body.items).toEqual([]);
  });

  it('responde 404 para título inexistente e repassa a falha do TMDb', async () => {
    (container.tmdbClient.getMovieDetails as jest.Mock).mockResolvedValueOnce(null);
    const missing = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(missing.status).toBe(404);
    expect(missing.body.message).toContain('Filme');

    (container.tmdbClient.getMovieDetails as jest.Mock)
      .mockRejectedValueOnce(new HttpClientError('O serviço de filmes está indisponível.', 503));
    const unavailable = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(unavailable.status).toBe(503);
  });

  it('valida o tipo e o id do título', async () => {
    await request(app).put('/api/my-list/anime/1').set(as(owner)).expect(400);
    await request(app).put('/api/my-list/movie/abc').set(as(owner)).expect(400);
    await request(app).put('/api/my-list/movie/0').set(as(owner)).expect(400);
    await request(app).delete('/api/my-list/tv/1.5').set(as(owner)).expect(400);
  });

  it('recusa o 201º título, mas aceita repetir um que já está na lista', async () => {
    for (let tmdbId = 1; tmdbId <= 200; tmdbId += 1) {
      await container.myListRepository.add({
        profileId: owner.profileId, mediaType: 'movie', tmdbId, title: `Filme ${tmdbId}`, posterPath: null,
      });
    }

    const full = await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner));
    expect(full.status).toBe(409);
    expect(full.body.message).toBe('Sua lista está cheia. Remova um título para adicionar outro.');
    await request(app).put('/api/my-list/movie/1').set(as(owner)).expect(200);
  });

  it('isola a lista entre perfis e exige perfil', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Outro', color: '#e9b872' });
    expect(created.status).toBe(201);
    const movieId = freshId();
    await request(app).put(`/api/my-list/movie/${movieId}`).set(as(owner)).expect(200);

    const other = await request(app).get('/api/my-list').set(as(owner, created.body.id));
    expect(other.body.items).toEqual([]);
    await request(app).delete(`/api/my-list/movie/${movieId}`).set(as(owner, created.body.id)).expect(204);
    const mine = await request(app).get('/api/my-list').set(as(owner));
    expect(mine.body.items).toHaveLength(1);

    const stranger = await account(app, 'Outra pessoa');
    await request(app).get('/api/my-list').set(as(stranger, owner.profileId)).expect(404);
    await request(app).get('/api/my-list').set('Authorization', `Bearer ${owner.token}`).expect(400);
  });

  it('apaga a lista junto com o perfil', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Temporário', color: '#6fa8a0' });
    await request(app).put(`/api/my-list/movie/${freshId()}`).set(as(owner, created.body.id)).expect(200);

    await request(app).delete(`/api/profiles/${created.body.id}`).set('Authorization', `Bearer ${owner.token}`).expect(204);
    expect(await container.myListRepository.list(created.body.id)).toEqual([]);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest tests/integration/my-list.spec.ts`
Expected: FAIL — compilação falha em `container.myListRepository` (propriedade não existe).

- [ ] **Step 3: Modelo Prisma e migração**

Em `backend/prisma/schema.prisma`, no model `Profile`, logo abaixo de `watchProgress WatchProgress[]`:

```prisma
  myList        MyListItem[]
```

E, depois do model `WatchProgress`, o model novo:

```prisma
model MyListItem {
  id         String   @id @default(uuid())
  profileId  String
  profile    Profile  @relation(fields: [profileId], references: [id], onDelete: Cascade)
  mediaType  String // 'movie' | 'tv'
  tmdbId     Int
  title      String // copiado do TMDb na adição
  posterPath String? // copiado do TMDb na adição
  addedAt    DateTime @default(now())

  @@unique([profileId, mediaType, tmdbId])
  @@index([profileId, addedAt])
  @@map("my_list")
}
```

Criar `backend/prisma/migrations/20261221120000_my_list/migration.sql`:

```sql
-- Minha lista por perfil. Título e pôster são copiados do TMDb na adição.
CREATE TABLE "my_list" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "tmdbId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "posterPath" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "my_list_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "my_list_profileId_mediaType_tmdbId_key" ON "my_list"("profileId", "mediaType", "tmdbId");

CREATE INDEX "my_list_profileId_addedAt_idx" ON "my_list"("profileId", "addedAt");

ALTER TABLE "my_list" ADD CONSTRAINT "my_list_profileId_fkey"
    FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
```

Run: `cd backend && npx prisma generate`
Expected: "Generated Prisma Client". (Não rodar `migrate` aqui; a migração é verificada na Task 8 num Postgres descartável.)

- [ ] **Step 4: Domínio da lista**

Criar `backend/src/modules/library/domain/MyList.ts`:

```ts
import type { LibraryMediaType } from './Library';

export const MAX_MY_LIST_ITEMS = 200;
export const MY_LIST_FULL_MESSAGE = 'Sua lista está cheia. Remova um título para adicionar outro.';

export type MyListItem = {
  profileId: string;
  mediaType: LibraryMediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  addedAt: Date;
};

export interface IMyListRepository {
  /** Mais recentes primeiro. */
  list(profileId: string): Promise<MyListItem[]>;
  find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null>;
  count(profileId: string): Promise<number>;
  /** Idempotente: se o título já está na lista, devolve o item existente sem mudar nada. */
  add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem>;
  remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void>;
}
```

- [ ] **Step 5: Repositórios**

Em `backend/src/shared/infrastructure/persistence/InMemoryDatabase.ts`, importar o tipo no topo:

```ts
import type { MyListItem } from '../../../modules/library/domain/MyList';
```

e acrescentar o mapa logo depois de `profiles`:

```ts
  public readonly myList = new Map<string, MyListItem>(); // key: `${profileId}:${mediaType}:${tmdbId}`
```

Criar `backend/src/modules/library/infrastructure/InMemoryMyListRepository.ts`:

```ts
import { InMemoryDatabase } from '../../../shared/infrastructure/persistence/InMemoryDatabase';
import type { LibraryMediaType } from '../domain/Library';
import type { IMyListRepository, MyListItem } from '../domain/MyList';

const keyOf = (profileId: string, mediaType: LibraryMediaType, tmdbId: number) => `${profileId}:${mediaType}:${tmdbId}`;

export class InMemoryMyListRepository implements IMyListRepository {
  private readonly db = InMemoryDatabase.getInstance();

  async list(profileId: string): Promise<MyListItem[]> {
    // O Map guarda a ordem de inserção; invertida, desempata itens adicionados no mesmo milissegundo.
    return Array.from(this.db.myList.values())
      .filter((item) => item.profileId === profileId)
      .reverse()
      .sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime())
      .map((item) => ({ ...item }));
  }

  async find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null> {
    const item = this.db.myList.get(keyOf(profileId, mediaType, tmdbId));
    return item ? { ...item } : null;
  }

  async count(profileId: string): Promise<number> {
    return (await this.list(profileId)).length;
  }

  async add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem> {
    const key = keyOf(item.profileId, item.mediaType, item.tmdbId);
    const existing = this.db.myList.get(key);
    if (existing) return { ...existing };
    const created: MyListItem = { ...item, addedAt: new Date() };
    this.db.myList.set(key, created);
    return { ...created };
  }

  async remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void> {
    this.db.myList.delete(keyOf(profileId, mediaType, tmdbId));
  }
}
```

Criar `backend/src/modules/library/infrastructure/PrismaMyListRepository.ts`:

```ts
import type { MyListItem as MyListRow, PrismaClient } from '@prisma/client';
import type { LibraryMediaType } from '../domain/Library';
import type { IMyListRepository, MyListItem } from '../domain/MyList';

const toItem = (row: MyListRow): MyListItem => ({
  profileId: row.profileId,
  mediaType: row.mediaType === 'tv' ? 'tv' : 'movie',
  tmdbId: row.tmdbId,
  title: row.title,
  posterPath: row.posterPath,
  addedAt: row.addedAt,
});

export class PrismaMyListRepository implements IMyListRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(profileId: string): Promise<MyListItem[]> {
    const rows = await this.prisma.myListItem.findMany({ where: { profileId }, orderBy: { addedAt: 'desc' } });
    return rows.map(toItem);
  }

  async find(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<MyListItem | null> {
    const row = await this.prisma.myListItem.findUnique({
      where: { profileId_mediaType_tmdbId: { profileId, mediaType, tmdbId } },
    });
    return row ? toItem(row) : null;
  }

  count(profileId: string): Promise<number> {
    return this.prisma.myListItem.count({ where: { profileId } });
  }

  async add(item: Omit<MyListItem, 'addedAt'>): Promise<MyListItem> {
    // update vazio: repetir a adição devolve a linha existente sem mudar addedAt.
    const row = await this.prisma.myListItem.upsert({
      where: { profileId_mediaType_tmdbId: { profileId: item.profileId, mediaType: item.mediaType, tmdbId: item.tmdbId } },
      create: item,
      update: {},
    });
    return toItem(row);
  }

  async remove(profileId: string, mediaType: LibraryMediaType, tmdbId: number): Promise<void> {
    await this.prisma.myListItem.deleteMany({ where: { profileId, mediaType, tmdbId } });
  }
}
```

Em `backend/src/modules/profile/infrastructure/InMemoryProfileRepository.ts`, no método `delete`, depois do laço de `watchProgress`:

```ts
    for (const [key, item] of this.db.myList.entries()) {
      if (item.profileId === id) this.db.myList.delete(key);
    }
```

- [ ] **Step 6: Registrar no container**

Em `backend/src/shared/container.ts`, acrescentar os imports:

```ts
import { PrismaMyListRepository } from '../modules/library/infrastructure/PrismaMyListRepository';
import { InMemoryMyListRepository } from '../modules/library/infrastructure/InMemoryMyListRepository';
import type { IMyListRepository } from '../modules/library/domain/MyList';
import { TitleCatalog } from '../modules/library/application/TitleCatalog';
```

Depois da criação de `playerRepository`:

```ts
const myListRepository: IMyListRepository = usePrisma
  ? new PrismaMyListRepository(prisma)
  : new InMemoryMyListRepository();
const titleCatalog = new TitleCatalog(tmdbClient, cacheProvider, blockedMoviesFilter);
```

E no objeto `container`, depois de `playerRepository,`:

```ts
  myListRepository,
  titleCatalog,
```

- [ ] **Step 7: Caso de uso**

Criar `backend/src/modules/library/application/MyListUseCases.ts`:

```ts
import { ConflictError } from '../../../shared/domain/errors/ConflictError';
import { posterUrl, type LibraryMediaType, type TitleCard } from '../domain/Library';
import { MAX_MY_LIST_ITEMS, MY_LIST_FULL_MESSAGE, type IMyListRepository, type MyListItem } from '../domain/MyList';
import type { TitleCatalog } from './TitleCatalog';

export type MyListView = TitleCard & { addedAt: string };

const toView = (item: MyListItem): MyListView => ({
  mediaType: item.mediaType,
  id: item.tmdbId,
  title: item.title,
  posterUrl: posterUrl(item.posterPath),
  addedAt: item.addedAt.toISOString(),
});

export class MyListUseCases {
  constructor(
    private readonly repo: IMyListRepository,
    private readonly catalog: Pick<TitleCatalog, 'title'>,
  ) {}

  async list(profileId: string): Promise<MyListView[]> {
    return (await this.repo.list(profileId)).map(toView);
  }

  async add(profileId: string, mediaType: LibraryMediaType, id: number): Promise<MyListView> {
    const existing = await this.repo.find(profileId, mediaType, id);
    if (existing) return toView(existing);
    if ((await this.repo.count(profileId)) >= MAX_MY_LIST_ITEMS) {
      throw new ConflictError(MY_LIST_FULL_MESSAGE);
    }
    // Título e pôster vêm do TMDb, nunca do corpo da requisição.
    const info = await this.catalog.title(mediaType, id);
    const item = await this.repo.add({ profileId, mediaType, tmdbId: id, title: info.title, posterPath: info.posterPath });
    return toView(item);
  }

  remove(profileId: string, mediaType: LibraryMediaType, id: number): Promise<void> {
    return this.repo.remove(profileId, mediaType, id);
  }
}
```

- [ ] **Step 8: Apresentação e rotas**

Criar `backend/src/modules/library/presentation/librarySchemas.ts`:

```ts
import { z } from 'zod';

export const titleParamsSchema = z.object({
  mediaType: z.enum(['movie', 'tv']),
  id: z
    .string()
    .transform((value) => Number(value))
    .pipe(z.number().int().positive()),
});
```

Criar `backend/src/modules/library/presentation/activeProfile.ts`:

```ts
import type { Request } from 'express';
import { UnauthorizedError } from '../../../shared/domain/errors/UnauthorizedError';
import type { Profile } from '../../profile/domain/Profile';

/** Perfil validado pelo requireProfile. */
export const activeProfile = (req: Request): Profile => {
  if (!req.profile) throw new UnauthorizedError('Perfil não informado');
  return req.profile;
};
```

Criar `backend/src/modules/library/presentation/MyListController.ts`:

```ts
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { MyListUseCases } from '../application/MyListUseCases';
import { activeProfile } from './activeProfile';
import { titleParamsSchema } from './librarySchemas';

export class MyListController {
  constructor(private readonly myList: MyListUseCases) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json({ items: await this.myList.list(activeProfile(req).id) });
  };

  add = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    res.status(StatusCodes.OK).json(await this.myList.add(activeProfile(req).id, mediaType, id));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    await this.myList.remove(activeProfile(req).id, mediaType, id);
    res.status(StatusCodes.NO_CONTENT).end();
  };
}
```

Criar `backend/src/modules/library/presentation/libraryRoutes.ts`:

```ts
import { Router } from 'express';
import { safeHandler } from '../../../shared/utils/safeHandler';
import { container } from '../../../shared/container';
import { authMiddleware } from '../../auth/infrastructure/middlewares/authMiddleware';
import { requireProfile } from '../../profile/presentation/requireProfile';
import { MyListUseCases } from '../application/MyListUseCases';
import { MyListController } from './MyListController';

const myList = new MyListController(new MyListUseCases(container.myListRepository, container.titleCatalog));

export const myListRoutes = Router();

myListRoutes.use(authMiddleware, requireProfile);
myListRoutes.get('/', safeHandler(myList.list));
myListRoutes.put('/:mediaType/:id', safeHandler(myList.add));
myListRoutes.delete('/:mediaType/:id', safeHandler(myList.remove));
```

Em `backend/src/routes/index.ts`, acrescentar o import:

```ts
import { myListRoutes } from '../modules/library/presentation/libraryRoutes';
```

e, depois de `apiRouter.use('/player', playerRoutes);`:

```ts
apiRouter.use('/my-list', myListRoutes);
```

- [ ] **Step 9: Rodar e ver passar**

Run: `cd backend && npx jest tests/integration/my-list.spec.ts`
Expected: PASS (8 testes).

Run: `cd backend && npx jest && npx tsc --noEmit && npm run lint`
Expected: todas as suítes passam; sem erros de tipo; lint com 0 erros.

- [ ] **Step 10: Commit**

```bash
git add backend/prisma/schema.prisma backend/prisma/migrations/20261221120000_my_list backend/src/modules/library backend/src/shared/infrastructure/persistence/InMemoryDatabase.ts backend/src/modules/profile/infrastructure/InMemoryProfileRepository.ts backend/src/shared/container.ts backend/src/routes/index.ts backend/tests/integration/my-list.spec.ts
git commit -m "Adiciona a Minha lista por perfil no backend"
```

---

### Task 3: Continuar assistindo no backend

**Files:**
- Modify: `backend/src/modules/player/domain/repositories/IPlayerRepository.ts`
- Modify: `backend/src/modules/player/infrastructure/repositories/PlayerRepository.ts`
- Modify: `backend/src/modules/player/infrastructure/repositories/InMemoryPlayerRepository.ts`
- Create: `backend/src/modules/library/application/ContinueWatching.ts`
- Create: `backend/src/modules/library/presentation/ContinueWatchingController.ts`
- Modify: `backend/src/modules/library/presentation/libraryRoutes.ts`
- Modify: `backend/src/routes/index.ts`
- Test: `backend/tests/integration/continue-watching.spec.ts`

**Interfaces:**
- Consumes: `IPlayerRepository.listRecent(profileId, limit)` (mais recentes primeiro; uma linha por título; série no episódio mais recente; filme só com `progress > 0` ou `timestamp > 0`), `PlayerProgress` (`progress` de 0 a 1), `TitleCatalog.title()` (Task 1), `posterUrl()`, `titleParamsSchema`, `activeProfile()` (Task 2).
- Produces:
  - `IPlayerRepository.deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void>`
  - `FINISHED_AT = 0.9`, `nextEpisode(seasons, { season, episode }): { season; episode } | null`
  - `type ContinueItem = TitleCard & { progress: number; href: string; season?: number; episode?: number }`
  - `class ContinueWatching { list(profileId): Promise<ContinueItem[]>; remove(profileId, mediaType, id): Promise<void> }`
  - `libraryRoutes.ts` exporta `continueWatchingRoutes`.
  - API: `GET /api/continue-watching` → `{ items: ContinueItem[] }`; `DELETE /api/continue-watching/:mediaType/:id` → 204.

- [ ] **Step 1: Escrever o teste de integração que falha**

Criar `backend/tests/integration/continue-watching.spec.ts`:

```ts
import request from 'supertest';
import { createApp } from '../../src/app';
import { container } from '../../src/shared/container';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});
const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

let lastId = 93_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({
  id, title: `Filme ${id}`, overview: '', poster_path: `/m${id}.jpg`, vote_average: 7, genre_ids: [],
});
// Temporada 1 com 10 episódios, temporada 2 com 8 e especiais (temporada 0).
const tmdbSeries = (id: number) => ({
  id,
  name: `Série ${id}`,
  overview: '',
  poster_path: null,
  backdrop_path: null,
  vote_average: 7,
  imdb_id: null,
  seasons: [
    { season_number: 0, name: 'Especiais', episode_count: 2, air_date: null },
    { season_number: 1, name: 'Temporada 1', episode_count: 10, air_date: null },
    { season_number: 2, name: 'Temporada 2', episode_count: 8, air_date: null },
  ],
});

describe('Continuar assistindo', () => {
  let owner: Session;
  const failing = new Set<number>();

  const saveMovie = (movieId: number, progress: number, ago = 1) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, progress, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const saveEpisode = (movieId: number, season: number, episode: number, progress: number, ago = 1) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, mediaType: 'tv', season, episode, progress, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const items = async () => {
    const response = await request(app).get('/api/continue-watching').set(as(owner));
    expect(response.status).toBe(200);
    return response.body.items as Array<Record<string, unknown>>;
  };

  beforeEach(async () => {
    owner = await account(app);
    failing.clear();
    jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => {
      if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
      return tmdbMovie(id);
    });
    jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id));
  });

  afterEach(() => jest.restoreAllMocks());

  it('mostra filme em andamento e esconde filme terminado', async () => {
    const watching = freshId();
    const finished = freshId();
    await saveMovie(watching, 0.4, 20);
    await saveMovie(finished, 0.95, 10);

    expect(await items()).toEqual([{
      mediaType: 'movie',
      id: watching,
      title: `Filme ${watching}`,
      posterUrl: `https://image.tmdb.org/t/p/w500/m${watching}.jpg`,
      progress: 0.4,
      href: `/watch/${watching}`,
    }]);
  });

  it('abre o episódio em andamento, inclusive o que só foi aberto', async () => {
    const inProgress = freshId();
    const opened = freshId();
    await saveEpisode(inProgress, 1, 3, 0.5, 20);
    await request(app).post('/api/player/progress/start').set(as(owner))
      .send({ movieId: opened, season: 2, episode: 1 }).expect(204);

    const list = await items();
    expect(list).toEqual([
      expect.objectContaining({ mediaType: 'tv', id: opened, progress: 0, season: 2, episode: 1, href: `/series/${opened}/2/1` }),
      expect.objectContaining({ mediaType: 'tv', id: inProgress, progress: 0.5, season: 1, episode: 3, href: `/series/${inProgress}/1/3` }),
    ]);
  });

  it('aponta para o próximo episódio, vira a temporada e tira a série terminada', async () => {
    const nextInSeason = freshId();
    const nextSeason = freshId();
    const ended = freshId();
    await saveEpisode(nextInSeason, 1, 4, 0.95, 30);
    await saveEpisode(nextSeason, 1, 10, 0.92, 20);
    await saveEpisode(ended, 2, 8, 0.99, 10);

    expect(await items()).toEqual([
      expect.objectContaining({ id: nextSeason, progress: 0, season: 2, episode: 1, href: `/series/${nextSeason}/2/1` }),
      expect.objectContaining({ id: nextInSeason, progress: 0, season: 1, episode: 5, href: `/series/${nextInSeason}/1/5` }),
    ]);
  });

  it('ordena do mais recente e ignora só o título que falha no TMDb', async () => {
    const older = freshId();
    const broken = freshId();
    const newer = freshId();
    await saveMovie(older, 0.2, 30);
    await saveMovie(broken, 0.2, 20);
    await saveMovie(newer, 0.2, 10);
    failing.add(broken);

    expect((await items()).map((item) => item.id)).toEqual([newer, older]);
  });

  it('remover da fileira apaga o progresso do filme e de todos os episódios da série', async () => {
    const movieId = freshId();
    const seriesId = freshId();
    await saveMovie(movieId, 0.3);
    await saveEpisode(seriesId, 1, 1, 0.95, 20);
    await saveEpisode(seriesId, 1, 2, 0.4, 10);

    await request(app).delete(`/api/continue-watching/movie/${movieId}`).set(as(owner)).expect(204);
    await request(app).delete(`/api/continue-watching/tv/${seriesId}`).set(as(owner)).expect(204);

    expect(await items()).toEqual([]);
    const movieProgress = await request(app).get(`/api/player/${movieId}/progress`).set(as(owner));
    expect(movieProgress.body).toMatchObject({ progress: 0, timestamp: 0 });
    const episodes = await request(app).get(`/api/player/series/${seriesId}/progress`).set(as(owner));
    expect(episodes.body).toEqual([]);
    const history = await request(app).get('/api/player/history').set(as(owner));
    expect(history.body.history).toEqual([]);
  });

  it('isola entre perfis e valida os parâmetros', async () => {
    const created = await request(app).post('/api/profiles')
      .set('Authorization', `Bearer ${owner.token}`).send({ name: 'Outro', color: '#e9b872' });
    const movieId = freshId();
    await saveMovie(movieId, 0.3);

    const other = await request(app).get('/api/continue-watching').set(as(owner, created.body.id));
    expect(other.body.items).toEqual([]);
    await request(app).delete(`/api/continue-watching/movie/${movieId}`).set(as(owner, created.body.id)).expect(204);
    expect(await items()).toHaveLength(1);

    await request(app).delete('/api/continue-watching/anime/1').set(as(owner)).expect(400);
    await request(app).get('/api/continue-watching').set('Authorization', `Bearer ${owner.token}`).expect(400);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest tests/integration/continue-watching.spec.ts`
Expected: FAIL — as chamadas a `/api/continue-watching` respondem 404.

- [ ] **Step 3: `deleteTitle` no repositório de progresso**

Em `backend/src/modules/player/domain/repositories/IPlayerRepository.ts`, no fim da interface `IPlayerRepository`:

```ts
  /** Apaga o progresso de um título no perfil; numa série, de todos os episódios. */
  deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void>;
```

Em `backend/src/modules/player/infrastructure/repositories/PlayerRepository.ts`, depois de `listRecent`:

```ts
  async deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void> {
    await this.prisma.watchProgress.deleteMany({ where: { profileId, mediaType, movieId: String(movieId) } });
  }
```

e trocar o import do topo para trazer `MediaType`:

```ts
import { IPlayerRepository, MediaType, PlayerProgress } from '../../domain/repositories/IPlayerRepository';
```

Em `backend/src/modules/player/infrastructure/repositories/InMemoryPlayerRepository.ts`, depois de `listRecent`:

```ts
  async deleteTitle(profileId: string, mediaType: MediaType, movieId: number): Promise<void> {
    for (const [key, record] of this.db.watchProgress.entries()) {
      if (record.profileId === profileId && record.mediaType === mediaType && record.movieId === movieId) {
        this.db.watchProgress.delete(key);
      }
    }
  }
```

e trocar o import do topo:

```ts
import { IPlayerRepository, MediaType, PlayerProgress } from '../../domain/repositories/IPlayerRepository';
```

- [ ] **Step 4: Caso de uso**

Criar `backend/src/modules/library/application/ContinueWatching.ts`:

```ts
import type { IPlayerRepository, PlayerProgress } from '../../player/domain/repositories/IPlayerRepository';
import { logger } from '../../../shared/utils/logger';
import { posterUrl, type LibraryMediaType, type TitleCard } from '../domain/Library';
import type { TitleCatalog, TitleInfo } from './TitleCatalog';

export type ContinueItem = TitleCard & {
  progress: number; // 0-1, do episódio ou filme que o card abre
  href: string;
  season?: number;
  episode?: number;
};

/** A partir daqui o filme ou episódio conta como terminado. */
export const FINISHED_AT = 0.9;
const MAX_ITEMS = 20;
const HISTORY_SCAN = 40;

type EpisodeRef = { season: number; episode: number };

/** Próximo episódio pela contagem do TMDb; a temporada 0 (especiais) fica de fora. */
export const nextEpisode = (seasons: TitleInfo['seasons'], current: EpisodeRef): EpisodeRef | null => {
  const season = seasons.find((item) => item.seasonNumber === current.season);
  if (season && current.episode + 1 <= season.episodeCount) {
    return { season: current.season, episode: current.episode + 1 };
  }
  const following = seasons
    .filter((item) => item.seasonNumber > current.season && item.seasonNumber > 0 && item.episodeCount > 0)
    .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
  return following ? { season: following.seasonNumber, episode: 1 } : null;
};

export class ContinueWatching {
  constructor(
    private readonly progress: Pick<IPlayerRepository, 'listRecent' | 'deleteTitle'>,
    private readonly catalog: Pick<TitleCatalog, 'title'>,
  ) {}

  async list(profileId: string): Promise<ContinueItem[]> {
    const recent = await this.progress.listRecent(profileId, HISTORY_SCAN);
    const items = await Promise.all(
      recent.map((entry) =>
        this.toItem(entry).catch((error: unknown) => {
          // Um título que falha no TMDb sai da fileira; os outros continuam.
          logger.warn(
            { mediaType: entry.mediaType, tmdbId: entry.movieId, error: error instanceof Error ? error.message : error },
            'Continuar assistindo: título ignorado',
          );
          return null;
        }),
      ),
    );
    return items.filter((item): item is ContinueItem => item !== null).slice(0, MAX_ITEMS);
  }

  remove(profileId: string, mediaType: LibraryMediaType, id: number): Promise<void> {
    return this.progress.deleteTitle(profileId, mediaType, id);
  }

  private async toItem(entry: PlayerProgress): Promise<ContinueItem | null> {
    if (entry.mediaType === 'movie') {
      if (entry.progress >= FINISHED_AT) return null;
      const info = await this.catalog.title('movie', entry.movieId);
      return {
        mediaType: 'movie',
        id: entry.movieId,
        title: info.title,
        posterUrl: posterUrl(info.posterPath),
        progress: entry.progress,
        href: `/watch/${entry.movieId}`,
      };
    }

    const info = await this.catalog.title('tv', entry.movieId);
    const finished = entry.progress >= FINISHED_AT;
    const target = finished ? nextEpisode(info.seasons, entry) : { season: entry.season, episode: entry.episode };
    if (!target) return null; // último episódio terminado: a série sai da fileira
    return {
      mediaType: 'tv',
      id: entry.movieId,
      title: info.title,
      posterUrl: posterUrl(info.posterPath),
      progress: finished ? 0 : entry.progress,
      href: `/series/${entry.movieId}/${target.season}/${target.episode}`,
      season: target.season,
      episode: target.episode,
    };
  }
}
```

- [ ] **Step 5: Controller e rotas**

Criar `backend/src/modules/library/presentation/ContinueWatchingController.ts`:

```ts
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { ContinueWatching } from '../application/ContinueWatching';
import { activeProfile } from './activeProfile';
import { titleParamsSchema } from './librarySchemas';

export class ContinueWatchingController {
  constructor(private readonly continueWatching: ContinueWatching) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.status(StatusCodes.OK).json({ items: await this.continueWatching.list(activeProfile(req).id) });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { mediaType, id } = titleParamsSchema.parse(req.params);
    await this.continueWatching.remove(activeProfile(req).id, mediaType, id);
    res.status(StatusCodes.NO_CONTENT).end();
  };
}
```

Em `backend/src/modules/library/presentation/libraryRoutes.ts`, acrescentar os imports:

```ts
import { ContinueWatching } from '../application/ContinueWatching';
import { ContinueWatchingController } from './ContinueWatchingController';
```

e, no fim do arquivo:

```ts
const continueWatching = new ContinueWatchingController(
  new ContinueWatching(container.playerRepository, container.titleCatalog),
);

export const continueWatchingRoutes = Router();

continueWatchingRoutes.use(authMiddleware, requireProfile);
continueWatchingRoutes.get('/', safeHandler(continueWatching.list));
continueWatchingRoutes.delete('/:mediaType/:id', safeHandler(continueWatching.remove));
```

Em `backend/src/routes/index.ts`, trocar o import da Task 2 por:

```ts
import { continueWatchingRoutes, myListRoutes } from '../modules/library/presentation/libraryRoutes';
```

e, depois de `apiRouter.use('/my-list', myListRoutes);`:

```ts
apiRouter.use('/continue-watching', continueWatchingRoutes);
```

- [ ] **Step 6: Rodar e ver passar**

Run: `cd backend && npx jest tests/integration/continue-watching.spec.ts`
Expected: PASS (6 testes).

Run: `cd backend && npx jest && npx tsc --noEmit && npm run lint`
Expected: todas as suítes passam; sem erros de tipo; lint com 0 erros.

- [ ] **Step 7: Commit**

```bash
git add backend/src/modules/player backend/src/modules/library backend/src/routes/index.ts backend/tests/integration/continue-watching.spec.ts
git commit -m "Adiciona o Continuar assistindo com o próximo episódio"
```

---

### Task 4: "Porque você assistiu" no backend e saída do módulo antigo

**Files:**
- Create: `backend/src/modules/library/application/BecauseYouWatched.ts`
- Create: `backend/src/modules/library/presentation/RecommendationsController.ts`
- Modify: `backend/src/modules/library/presentation/libraryRoutes.ts`
- Modify: `backend/src/routes/index.ts`
- Delete: `backend/src/modules/recommendation/` (pasta inteira)
- Modify: `backend/tests/integration/app.spec.ts` (sai o teste `rejects requesting recommendations for another user id`)
- Modify: `frontend/src/shared/constants/microservices.ts` (entrada "Recommendation Service")
- Test: `backend/tests/integration/because-you-watched.spec.ts`

**Interfaces:**
- Consumes: `IPlayerRepository.listRecent()`, `IMyListRepository.list()` (Task 2), `TitleCatalog.title()` e `TitleCatalog.recommendations()` (Task 1), `activeProfile()` (Task 2), `Profile.preferences.hiddenMovieIds?: number[]`.
- Produces:
  - `type RecommendationGroup = { seed: { mediaType: LibraryMediaType; id: number; title: string }; items: TitleCard[] }`
  - `class BecauseYouWatched { execute(profile: { id: string; hiddenMovieIds: number[] }): Promise<RecommendationGroup[]> }`
  - `libraryRoutes.ts` exporta `recommendationRoutes`.
  - API: `GET /api/recommendations/because-you-watched` → `{ groups: RecommendationGroup[] }`.

- [ ] **Step 1: Escrever o teste de integração que falha**

Criar `backend/tests/integration/because-you-watched.spec.ts`:

```ts
import request from 'supertest';
import { createApp } from '../../src/app';
import { container } from '../../src/shared/container';
import { HttpClientError } from '../../src/shared/infrastructure/http/HttpClientError';
import { account } from './helpers/account';

const app = createApp();

type Session = Awaited<ReturnType<typeof account>>;
const as = (session: Session, profileId = session.profileId) => ({
  Authorization: `Bearer ${session.token}`,
  'X-Profile-Id': profileId,
});
const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

let lastId = 94_000_000;
const freshId = () => {
  lastId += 1;
  return lastId;
};

const tmdbMovie = (id: number) => ({ id, title: `Filme ${id}`, overview: '', poster_path: null, vote_average: 7, genre_ids: [] });
const tmdbSeries = (id: number) => ({
  id, name: `Série ${id}`, overview: '', poster_path: null, backdrop_path: null, vote_average: 7, imdb_id: null, seasons: [],
});

describe('Porque você assistiu', () => {
  let owner: Session;
  const movieRecommendations = new Map<number, number[]>();
  const tvRecommendations = new Map<number, number[]>();
  const failing = new Set<number>();

  const saveMovie = (movieId: number, ago: number) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, progress: 0.3, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const saveEpisode = (movieId: number, ago: number) =>
    request(app).post('/api/player/progress').set(as(owner))
      .send({ movieId, mediaType: 'tv', season: 1, episode: 1, progress: 0.3, timestamp: 100, recordedAt: secondsAgo(ago) }).expect(200);
  const groups = async () => {
    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(200);
    return response.body.groups as Array<{ seed: { mediaType: string; id: number; title: string }; items: Array<{ mediaType: string; id: number }> }>;
  };

  beforeEach(async () => {
    owner = await account(app);
    movieRecommendations.clear();
    tvRecommendations.clear();
    failing.clear();
    jest.spyOn(container.tmdbClient, 'getMovieDetails').mockImplementation(async (id) => tmdbMovie(id));
    jest.spyOn(container.tmdbClient, 'getTvDetails').mockImplementation(async (id) => tmdbSeries(id));
    jest.spyOn(container.tmdbClient, 'getRecommendations').mockImplementation(async (id) => {
      if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
      return (movieRecommendations.get(id) ?? []).map(tmdbMovie);
    });
    jest.spyOn(container.tmdbClient, 'getTvRecommendations').mockImplementation(async (id) => {
      if (failing.has(id)) throw new HttpClientError('O serviço de filmes está indisponível.', 503);
      return (tvRecommendations.get(id) ?? []).map(tmdbSeries);
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('não devolve grupos sem histórico', async () => {
    expect(await groups()).toEqual([]);
  });

  it('monta um grupo para cada um dos 2 últimos títulos vistos', async () => {
    const oldest = freshId();
    const series = freshId();
    const newest = freshId();
    const [m1, m2, t1] = [freshId(), freshId(), freshId()];
    movieRecommendations.set(newest, [m1, m2]);
    tvRecommendations.set(series, [t1]);
    movieRecommendations.set(oldest, [freshId()]);
    await saveMovie(oldest, 30);
    await saveEpisode(series, 20);
    await saveMovie(newest, 10);

    expect(await groups()).toEqual([
      {
        seed: { mediaType: 'movie', id: newest, title: `Filme ${newest}` },
        items: [
          { mediaType: 'movie', id: m1, title: `Filme ${m1}`, posterUrl: null },
          { mediaType: 'movie', id: m2, title: `Filme ${m2}`, posterUrl: null },
        ],
      },
      {
        seed: { mediaType: 'tv', id: series, title: `Série ${series}` },
        items: [{ mediaType: 'tv', id: t1, title: `Série ${t1}`, posterUrl: null }],
      },
    ]);
    expect(container.tmdbClient.getRecommendations).not.toHaveBeenCalledWith(oldest);
  });

  it('tira o que já foi assistido, o que está na lista e os filmes escondidos', async () => {
    const watched = freshId();
    const seed = freshId();
    const inList = freshId();
    const hidden = freshId();
    const fresh = freshId();
    movieRecommendations.set(seed, [watched, inList, hidden, fresh]);
    await saveMovie(watched, 30);
    await saveMovie(seed, 10);
    await request(app).put(`/api/my-list/movie/${inList}`).set(as(owner)).expect(200);
    await request(app).patch(`/api/profiles/${owner.profileId}`)
      .set('Authorization', `Bearer ${owner.token}`).send({ hiddenMovieIds: [hidden] }).expect(200);

    const result = await groups();
    expect(result[0].items.map((item) => item.id)).toEqual([fresh]);
    // A semente "watched" só tinha recomendações vazias: o grupo dela não aparece.
    expect(result).toHaveLength(1);
  });

  it('tira só o grupo da semente que falha no TMDb', async () => {
    const broken = freshId();
    const working = freshId();
    const recommended = freshId();
    movieRecommendations.set(working, [recommended]);
    await saveMovie(working, 20);
    await saveMovie(broken, 10);
    failing.add(broken);

    expect((await groups()).map((group) => group.seed.id)).toEqual([working]);
  });

  it('responde com o erro do TMDb quando todas as sementes falham', async () => {
    const only = freshId();
    await saveMovie(only, 10);
    failing.add(only);

    const response = await request(app).get('/api/recommendations/because-you-watched').set(as(owner));
    expect(response.status).toBe(503);
  });

  it('exige perfil', async () => {
    await request(app).get('/api/recommendations/because-you-watched')
      .set('Authorization', `Bearer ${owner.token}`).expect(400);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest tests/integration/because-you-watched.spec.ts`
Expected: FAIL — `GET /api/recommendations/because-you-watched` cai na rota antiga `/:userId` e responde 403.

- [ ] **Step 3: Caso de uso**

Criar `backend/src/modules/library/application/BecauseYouWatched.ts`:

```ts
import type { IPlayerRepository } from '../../player/domain/repositories/IPlayerRepository';
import type { LibraryMediaType, TitleCard } from '../domain/Library';
import type { IMyListRepository } from '../domain/MyList';
import type { TitleCatalog } from './TitleCatalog';

export type RecommendationGroup = {
  seed: { mediaType: LibraryMediaType; id: number; title: string };
  items: TitleCard[];
};

const SEEDS = 2;
const HISTORY_SCAN = 50;
const MAX_GROUP_ITEMS = 20;

const keyOf = (mediaType: LibraryMediaType, id: number) => `${mediaType}:${id}`;

export class BecauseYouWatched {
  constructor(
    private readonly progress: Pick<IPlayerRepository, 'listRecent'>,
    private readonly myList: Pick<IMyListRepository, 'list'>,
    private readonly catalog: Pick<TitleCatalog, 'title' | 'recommendations'>,
  ) {}

  async execute(profile: { id: string; hiddenMovieIds: number[] }): Promise<RecommendationGroup[]> {
    const history = await this.progress.listRecent(profile.id, HISTORY_SCAN);
    const seeds = history.slice(0, SEEDS);
    if (!seeds.length) return [];

    const list = await this.myList.list(profile.id);
    // Fora: o que já foi assistido, o que está na lista e os filmes marcados como "Não tenho interesse".
    const excluded = new Set([
      ...history.map((entry) => keyOf(entry.mediaType, entry.movieId)),
      ...list.map((item) => keyOf(item.mediaType, item.tmdbId)),
      ...profile.hiddenMovieIds.map((id) => keyOf('movie', id)),
    ]);

    const results = await Promise.allSettled(
      seeds.map(async (seed): Promise<RecommendationGroup> => {
        const [info, cards] = await Promise.all([
          this.catalog.title(seed.mediaType, seed.movieId),
          this.catalog.recommendations(seed.mediaType, seed.movieId),
        ]);
        return {
          seed: { mediaType: seed.mediaType, id: seed.movieId, title: info.title },
          items: cards.filter((card) => !excluded.has(keyOf(card.mediaType, card.id))).slice(0, MAX_GROUP_ITEMS),
        };
      }),
    );

    const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
    if (failure && results.every((result) => result.status === 'rejected')) throw failure.reason;
    return results.flatMap((result) => (result.status === 'fulfilled' && result.value.items.length ? [result.value] : []));
  }
}
```

- [ ] **Step 4: Controller, rotas e saída do módulo antigo**

Criar `backend/src/modules/library/presentation/RecommendationsController.ts`:

```ts
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import type { BecauseYouWatched } from '../application/BecauseYouWatched';
import { activeProfile } from './activeProfile';

export class RecommendationsController {
  constructor(private readonly becauseYouWatched: BecauseYouWatched) {}

  becauseYouWatchedList = async (req: Request, res: Response): Promise<void> => {
    const profile = activeProfile(req);
    const groups = await this.becauseYouWatched.execute({
      id: profile.id,
      hiddenMovieIds: profile.preferences.hiddenMovieIds ?? [],
    });
    res.status(StatusCodes.OK).json({ groups });
  };
}
```

Em `backend/src/modules/library/presentation/libraryRoutes.ts`, acrescentar os imports:

```ts
import { BecauseYouWatched } from '../application/BecauseYouWatched';
import { RecommendationsController } from './RecommendationsController';
```

e, no fim do arquivo:

```ts
const recommendations = new RecommendationsController(
  new BecauseYouWatched(container.playerRepository, container.myListRepository, container.titleCatalog),
);

export const recommendationRoutes = Router();

recommendationRoutes.use(authMiddleware, requireProfile);
recommendationRoutes.get('/because-you-watched', safeHandler(recommendations.becauseYouWatchedList));
```

Em `backend/src/routes/index.ts`:
- apagar a linha `import { recommendationRoutes } from '../modules/recommendation/presentation/routes/recommendationRoutes';`
- trocar o import da biblioteca por:

```ts
import { continueWatchingRoutes, myListRoutes, recommendationRoutes } from '../modules/library/presentation/libraryRoutes';
```

A linha `apiRouter.use('/recommendations', recommendationRoutes);` continua igual (agora aponta para o roteador novo).

Apagar o módulo antigo:

```bash
git rm -r backend/src/modules/recommendation
```

Em `backend/tests/integration/app.spec.ts`, apagar o teste inteiro `it('rejects requesting recommendations for another user id', …)` (as 10 linhas, do `it(` até o `});` dele).

Em `frontend/src/shared/constants/microservices.ts`, na entrada `name: 'Recommendation Service'`, trocar o array `endpoints` por:

```ts
    endpoints: [
      { method: 'GET', path: '/api/recommendations/because-you-watched', summary: 'Porque você assistiu (perfil ativo)', service: 'Recommendation', criticality: 'core' },
    ],
```

- [ ] **Step 5: Rodar e ver passar**

Run: `cd backend && npx jest tests/integration/because-you-watched.spec.ts`
Expected: PASS (6 testes).

Run: `cd backend && npx jest && npx tsc --noEmit && npm run lint`
Expected: todas as suítes passam; sem erros de tipo; lint com 0 erros.

Run: `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint`
Expected: sem erros.

- [ ] **Step 6: Commit**

```bash
git add -A backend/src/modules/library backend/src/modules/recommendation backend/src/routes/index.ts backend/tests/integration/app.spec.ts backend/tests/integration/because-you-watched.spec.ts frontend/src/shared/constants/microservices.ts
git commit -m "Troca o esqueleto de recomendações pelo Porque você assistiu"
```

---

### Task 5: Camada de dados da biblioteca no frontend

**Files:**
- Modify: `frontend/src/shared/types/index.ts`
- Create: `frontend/src/services/api/libraryService.ts`
- Create: `frontend/src/hooks/queries/useLibrary.ts`
- Create: `frontend/src/shared/utils/titleHref.ts`
- Modify: `frontend/src/pages/Watch/components/WatchProgressPanel.tsx` (~linha 99)
- Modify: `frontend/src/pages/Series/EpisodePlayerPage.tsx` (~linha 43)

**Interfaces:**
- Consumes: API das Tasks 2–4; `httpClient<T>(path, options, retried, profileId)` (204 devolve `undefined`); `profileStore.get()`; `useActiveProfile().activeProfileId`; `profileHistoryKey(profileId)`.
- Produces:
  - Tipos `TitleCard`, `MyListItem`, `ContinueWatchingItem`, `RecommendationGroup`.
  - `libraryService.getMyList/addToMyList/removeFromMyList/getContinueWatching/removeFromContinueWatching/getBecauseYouWatched`.
  - `myListKey`, `continueWatchingKey`, `becauseYouWatchedKey`, `invalidateWatchActivity(client, profileId)`.
  - Hooks `useMyList()`, `useContinueWatching()`, `useBecauseYouWatched()`, `useToggleMyList()` (`mutate({ mediaType, id, inList })`), `useRemoveFromContinueWatching()` (`mutate({ mediaType, id })`).
  - `titleHref({ mediaType, id }): string`.

O projeto não tem teste unitário de frontend; a verificação é tipo + lint + build.

- [ ] **Step 1: Tipos**

Em `frontend/src/shared/types/index.ts`, logo depois do tipo `SearchResult`:

```ts
/** Card de título nas fileiras da Home e na Minha lista. */
export type TitleCard = {
  mediaType: MediaType;
  id: number;
  title: string;
  posterUrl: string | null;
};

export type MyListItem = TitleCard & { addedAt: string };

export type ContinueWatchingItem = TitleCard & {
  progress: number; // 0-1
  href: string;
  season?: number;
  episode?: number;
};

export type RecommendationGroup = {
  seed: { mediaType: MediaType; id: number; title: string };
  items: TitleCard[];
};
```

- [ ] **Step 2: Serviço**

Criar `frontend/src/services/api/libraryService.ts`:

```ts
import { httpClient } from '../../shared/api/httpClient';
import { profileStore } from '../../shared/api/profileStore';
import type { ContinueWatchingItem, MediaType, MyListItem, RecommendationGroup } from '../../shared/types';

// profileId fixa o perfil que iniciou a chamada, como no playerService.
export const libraryService = {
  async getMyList(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ items: MyListItem[] }>('/my-list', {}, false, profileId)).items;
  },
  async addToMyList(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<MyListItem>(`/my-list/${mediaType}/${id}`, { method: 'PUT' }, false, profileId);
  },
  async removeFromMyList(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<void>(`/my-list/${mediaType}/${id}`, { method: 'DELETE' }, false, profileId);
  },
  async getContinueWatching(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ items: ContinueWatchingItem[] }>('/continue-watching', {}, false, profileId)).items;
  },
  async removeFromContinueWatching(mediaType: MediaType, id: number, profileId: string | null = profileStore.get()) {
    return httpClient<void>(`/continue-watching/${mediaType}/${id}`, { method: 'DELETE' }, false, profileId);
  },
  async getBecauseYouWatched(profileId: string | null = profileStore.get()) {
    return (await httpClient<{ groups: RecommendationGroup[] }>('/recommendations/because-you-watched', {}, false, profileId))
      .groups;
  },
};
```

- [ ] **Step 3: Hooks**

Criar `frontend/src/hooks/queries/useLibrary.ts`:

```ts
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { libraryService } from '../../services/api/libraryService';
import type { MediaType } from '../../shared/types';
import { profileHistoryKey } from './useProfileHistory';

export const myListKey = (profileId: string | null) => ['my-list', profileId] as const;
export const continueWatchingKey = (profileId: string | null) => ['continue-watching', profileId] as const;
export const becauseYouWatchedKey = (profileId: string | null) => ['because-you-watched', profileId] as const;

type TitleRef = { mediaType: MediaType; id: number };

/** Depois de salvar progresso ou remover da fileira: histórico, Continuar assistindo e recomendações. */
export const invalidateWatchActivity = (client: QueryClient, profileId: string | null) =>
  Promise.all([
    client.invalidateQueries({ queryKey: profileHistoryKey(profileId) }),
    client.invalidateQueries({ queryKey: continueWatchingKey(profileId) }),
    client.invalidateQueries({ queryKey: becauseYouWatchedKey(profileId) }),
  ]);

export const useMyList = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: myListKey(activeProfileId),
    queryFn: () => libraryService.getMyList(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 60_000,
    retry: false,
  });
};

export const useContinueWatching = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: continueWatchingKey(activeProfileId),
    queryFn: () => libraryService.getContinueWatching(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 30_000,
    retry: false,
  });
};

export const useBecauseYouWatched = () => {
  const { activeProfileId } = useActiveProfile();
  return useQuery({
    queryKey: becauseYouWatchedKey(activeProfileId),
    queryFn: () => libraryService.getBecauseYouWatched(activeProfileId),
    enabled: Boolean(activeProfileId),
    staleTime: 10 * 60_000,
    retry: false,
  });
};

/** Adiciona quando o título não está na lista; remove quando está. */
export const useToggleMyList = () => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  return useMutation({
    mutationFn: async ({ mediaType, id, inList }: TitleRef & { inList: boolean }) => {
      if (inList) await libraryService.removeFromMyList(mediaType, id, activeProfileId);
      else await libraryService.addToMyList(mediaType, id, activeProfileId);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: myListKey(activeProfileId) }),
        client.invalidateQueries({ queryKey: becauseYouWatchedKey(activeProfileId) }),
      ]),
  });
};

export const useRemoveFromContinueWatching = () => {
  const client = useQueryClient();
  const { activeProfileId } = useActiveProfile();
  return useMutation({
    mutationFn: ({ mediaType, id }: TitleRef) =>
      libraryService.removeFromContinueWatching(mediaType, id, activeProfileId),
    onSettled: () => invalidateWatchActivity(client, activeProfileId),
  });
};
```

- [ ] **Step 4: Destino do card**

Criar `frontend/src/shared/utils/titleHref.ts`:

```ts
import type { MediaType } from '../types';

/** Página do título: o filme abre o player; a série abre a página da série. */
export const titleHref = (title: { mediaType: MediaType; id: number }) =>
  title.mediaType === 'tv' ? `/series/${title.id}` : `/watch/${title.id}`;
```

- [ ] **Step 5: Invalidações depois de salvar progresso**

Em `frontend/src/pages/Watch/components/WatchProgressPanel.tsx`, trocar a linha

```ts
      void client.invalidateQueries({ queryKey: profileHistoryKey(profileId.current) });
```

por

```ts
      void invalidateWatchActivity(client, profileId.current);
```

acrescentar o import `import { invalidateWatchActivity } from '../../../hooks/queries/useLibrary';` e remover o import de `profileHistoryKey` se ele ficar sem uso.

Em `frontend/src/pages/Series/EpisodePlayerPage.tsx`, trocar a linha

```ts
        client.invalidateQueries({ queryKey: profileHistoryKey(activeProfileId) }),
```

por

```ts
        invalidateWatchActivity(client, activeProfileId),
```

acrescentar o import `import { invalidateWatchActivity } from '../../hooks/queries/useLibrary';` e remover o import de `profileHistoryKey` se ele ficar sem uso.

- [ ] **Step 6: Checagens**

Run: `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint && npm run build`
Expected: sem erros de tipo; lint 0 erros e 0 avisos; build OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/shared/types/index.ts frontend/src/services/api/libraryService.ts frontend/src/hooks/queries/useLibrary.ts frontend/src/shared/utils/titleHref.ts frontend/src/pages/Watch/components/WatchProgressPanel.tsx frontend/src/pages/Series/EpisodePlayerPage.tsx
git commit -m "Adiciona serviço e hooks da biblioteca do perfil no frontend"
```

---

### Task 6: Botão "+ Minha lista" e página Minha lista

**Files:**
- Create: `frontend/src/components/MyListButton/MyListButton.tsx`
- Create: `frontend/src/pages/MyList/MyListPage.tsx`
- Modify: `frontend/src/pages/Watch/WatchPage.tsx` (~linha 199, depois do `<h1>` do título)
- Modify: `frontend/src/pages/Series/SeriesDetailPage.tsx` (~linhas 76–80, botão "Assistir/Continuar")
- Modify: `frontend/src/routes/AppRoutes.tsx`
- Modify: `frontend/src/layouts/AppLayout.tsx` (`navItems`)

**Interfaces:**
- Consumes (Task 5): `useMyList()`, `useToggleMyList()`, `titleHref()`, `MyListItem`; `HttpError` (`frontend/src/shared/api/httpClient.ts`, com `status`); `Button`, `buttonClassName`, `Notice`, `PageHeader`, `PosterSkeleton`, `VideoCard` (props `video`, `href`, `subtitle`).
- Produces: `MyListButton({ mediaType, id })`; rota `/my-list` → `MyListPage`; item "Minha lista" no menu.

- [ ] **Step 1: Botão**

Criar `frontend/src/components/MyListButton/MyListButton.tsx`:

```tsx
import { useMyList, useToggleMyList } from '../../hooks/queries/useLibrary';
import { HttpError } from '../../shared/api/httpClient';
import { Button } from '../../shared/components/Button/Button';
import type { MediaType } from '../../shared/types';

type MyListButtonProps = {
  mediaType: MediaType;
  id: number;
};

export const MyListButton = ({ mediaType, id }: MyListButtonProps) => {
  const { data: items = [], isLoading } = useMyList();
  const toggle = useToggleMyList();
  const inList = items.some((item) => item.mediaType === mediaType && item.id === id);
  // 409 traz a mensagem de lista cheia do backend.
  const error = toggle.error instanceof HttpError && toggle.error.status === 409
    ? toggle.error.message
    : toggle.error
      ? 'Não foi possível atualizar a sua lista. Tente novamente.'
      : null;

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="secondary"
        aria-pressed={inList}
        disabled={isLoading || toggle.isPending}
        onClick={() => toggle.mutate({ mediaType, id, inList })}
      >
        {inList ? '✓ Na minha lista' : '+ Minha lista'}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-marquee">
          {error}
        </p>
      ) : null}
    </div>
  );
};
```

- [ ] **Step 2: Botão nas páginas de filme e de série**

Em `frontend/src/pages/Watch/WatchPage.tsx`, importar:

```ts
import { MyListButton } from '../../components/MyListButton/MyListButton';
```

e, logo depois de `<h1 className="font-display text-3xl text-bone">{movie.title}</h1>`:

```tsx
              <MyListButton mediaType="movie" id={movie.id} />
```

Em `frontend/src/pages/Series/SeriesDetailPage.tsx`, importar:

```ts
import { MyListButton } from '../../components/MyListButton/MyListButton';
```

e trocar o bloco

```tsx
          {target ? (
            <Link to={`/series/${details.id}/${target.season}/${target.episode}`} className={`${buttonClassName()} self-start`}>
              {target.label}
            </Link>
          ) : null}
```

por

```tsx
          <div className="flex flex-wrap items-start gap-3">
            {target ? (
              <Link to={`/series/${details.id}/${target.season}/${target.episode}`} className={buttonClassName()}>
                {target.label}
              </Link>
            ) : null}
            <MyListButton mediaType="tv" id={details.id} />
          </div>
```

- [ ] **Step 3: Página Minha lista**

Criar `frontend/src/pages/MyList/MyListPage.tsx`:

```tsx
import { Link } from 'react-router-dom';
import { VideoCard } from '../../components/VideoCard/VideoCard';
import { useMyList, useToggleMyList } from '../../hooks/queries/useLibrary';
import { Button, buttonClassName } from '../../shared/components/Button/Button';
import { Notice } from '../../shared/components/ui/Notice';
import { PageHeader } from '../../shared/components/ui/PageHeader';
import { PosterSkeleton } from '../../shared/components/ui/PosterSkeleton';
import { titleHref } from '../../shared/utils/titleHref';

const GRID = 'grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5';

export const MyListPage = () => {
  const { data: items = [], isLoading, isError, isFetching, refetch } = useMyList();
  const toggle = useToggleMyList();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Minha lista" description="Filmes e séries que você guardou para ver depois." />
      {isError ? (
        <Notice
          tone="error"
          action={
            <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          }
        >
          Não foi possível carregar a sua lista.
        </Notice>
      ) : null}
      {toggle.isError ? <Notice tone="error">Não foi possível remover o título. Tente novamente.</Notice> : null}
      {isLoading ? (
        <div className={GRID}>
          {[...Array(5)].map((_, index) => <PosterSkeleton key={index} />)}
        </div>
      ) : null}
      {!isLoading && !isError && !items.length ? (
        <Notice
          action={
            <Link to="/catalog" className={buttonClassName('secondary')}>
              Explorar o catálogo
            </Link>
          }
        >
          Sua lista está vazia. Use “+ Minha lista” na página de um filme ou série para guardar o título aqui.
        </Notice>
      ) : null}
      {items.length ? (
        <ul className={GRID}>
          {items.map((item) => (
            <li key={`${item.mediaType}:${item.id}`} className="flex flex-col gap-2">
              <VideoCard video={item} href={titleHref(item)} subtitle={item.mediaType === 'tv' ? 'Série' : undefined} />
              <Button
                variant="ghost"
                className="self-start !px-3 !py-1 text-xs"
                disabled={toggle.isPending}
                aria-label={`Remover ${item.title} da minha lista`}
                onClick={() => toggle.mutate({ mediaType: item.mediaType, id: item.id, inList: true })}
              >
                Remover
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
```

- [ ] **Step 4: Rota e menu**

Em `frontend/src/routes/AppRoutes.tsx`, importar `import { MyListPage } from '../pages/MyList/MyListPage';` e, dentro do `<Route element={<RequireProfile />}>` do layout, depois da rota `series/:tmdbId/:season/:episode`:

```tsx
        <Route path="my-list" element={<MyListPage />} />
```

Em `frontend/src/layouts/AppLayout.tsx`, em `navItems`, depois de `{ to: '/series', label: 'Séries' },`:

```ts
  { to: '/my-list', label: 'Minha lista' },
```

- [ ] **Step 5: Checagens**

Run: `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint && npm run build`
Expected: sem erros de tipo; lint 0 erros e 0 avisos; build OK.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/MyListButton frontend/src/pages/MyList frontend/src/pages/Watch/WatchPage.tsx frontend/src/pages/Series/SeriesDetailPage.tsx frontend/src/routes/AppRoutes.tsx frontend/src/layouts/AppLayout.tsx
git commit -m "Adiciona o botão Minha lista e a página Minha lista"
```

---

### Task 7: Fileiras da Home e saída dos recomendados do Catálogo

**Files:**
- Modify: `frontend/src/components/Section/Section.tsx` (prop `action`)
- Create: `frontend/src/components/ContinueCard/ContinueCard.tsx`
- Create: `frontend/src/pages/Home/components/HomeRows.tsx`
- Modify: `frontend/src/pages/Home/HomePage.tsx`
- Modify: `frontend/src/pages/Catalog/CatalogPage.tsx`

**Interfaces:**
- Consumes (Task 5): `useContinueWatching()`, `useMyList()`, `useBecauseYouWatched()`, `useRemoveFromContinueWatching()`, `becauseYouWatchedKey()`, `titleHref()`, `ContinueWatchingItem`; `useActiveProfile().activeProfileId`; `Section`, `VideoCard`, `Notice`, `Button`, `PosterSkeleton`, `TextLink`.
- Produces: `Section({ title, description?, action?, children })`; `ContinueCard({ item, onRemove, removing })`; `HomeRows()`.

- [ ] **Step 1: `Section` com área de ação**

Trocar o conteúdo de `frontend/src/components/Section/Section.tsx` por:

```tsx
import { ReactNode } from 'react';

type SectionProps = {
  title: string;
  description?: string;
  /** Link ou botão à direita do título, como "Ver tudo". */
  action?: ReactNode;
  children: ReactNode;
};

export const Section = ({ title, description, action, children }: SectionProps) => (
  <section className="flex flex-col gap-4">
    <header className="flex items-end justify-between gap-4">
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-smoke">{title}</h2>
        {description ? <p className="mt-1 text-sm text-smoke/70">{description}</p> : null}
      </div>
      {action}
    </header>
    <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [&>*]:w-[42vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-56">
      {children}
    </div>
  </section>
);
```

- [ ] **Step 2: Card do Continuar assistindo**

Criar `frontend/src/components/ContinueCard/ContinueCard.tsx`:

```tsx
import { Link } from 'react-router-dom';
import type { ContinueWatchingItem } from '../../shared/types';

type ContinueCardProps = {
  item: ContinueWatchingItem;
  onRemove: () => void;
  removing: boolean;
};

export const ContinueCard = ({ item, onRemove, removing }: ContinueCardProps) => (
  <div className="flex flex-col gap-2">
    <Link
      to={item.href}
      className="group block outline-none transition-transform duration-200 hover:scale-[1.03] focus-visible:scale-[1.03] motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-velvet ring-1 ring-white/10 transition-shadow duration-200 group-hover:ring-2 group-hover:ring-marquee group-focus-visible:ring-2 group-focus-visible:ring-marquee motion-reduce:transition-none">
        {item.posterUrl ? (
          <img src={item.posterUrl} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-bone/20" aria-hidden="true">
          {/* Largura dinâmica: não há classe Tailwind para um valor calculado. */}
          <div className="h-full bg-marquee" style={{ width: `${Math.round(item.progress * 100)}%` }} />
        </div>
      </div>
      <div className="pt-2">
        <strong className="block truncate text-sm font-medium text-bone">{item.title}</strong>
        {item.season ? (
          <small className="text-xs text-smoke">
            T{item.season}E{item.episode}
          </small>
        ) : null}
      </div>
    </Link>
    <button
      type="button"
      onClick={onRemove}
      disabled={removing}
      className="self-start rounded text-xs text-smoke underline-offset-2 transition-colors hover:text-bone hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marquee disabled:opacity-50 motion-reduce:transition-none"
    >
      Remover da fileira
    </button>
  </div>
);
```

- [ ] **Step 3: Fileiras do perfil**

Criar `frontend/src/pages/Home/components/HomeRows.tsx`:

```tsx
import { ContinueCard } from '../../../components/ContinueCard/ContinueCard';
import { Section } from '../../../components/Section/Section';
import { VideoCard } from '../../../components/VideoCard/VideoCard';
import {
  useBecauseYouWatched,
  useContinueWatching,
  useMyList,
  useRemoveFromContinueWatching,
} from '../../../hooks/queries/useLibrary';
import { Button } from '../../../shared/components/Button/Button';
import { Notice } from '../../../shared/components/ui/Notice';
import { PosterSkeleton } from '../../../shared/components/ui/PosterSkeleton';
import { TextLink } from '../../../shared/components/ui/TextLink';
import type { TitleCard } from '../../../shared/types';
import { titleHref } from '../../../shared/utils/titleHref';

const MY_LIST_ROW_SIZE = 20;

type RowQuery = { isLoading: boolean; isError: boolean; isFetching: boolean; refetch: () => unknown };

/** Fileira sem itens: esqueleto ao carregar, aviso com nova tentativa no erro, nada quando vazia. */
const EmptyRow = ({ title, query, errorText }: { title: string; query: RowQuery; errorText: string }) => {
  if (query.isLoading) {
    return (
      <Section title={title}>
        {[...Array(4)].map((_, index) => <PosterSkeleton key={index} />)}
      </Section>
    );
  }
  if (query.isError) {
    return (
      <Section title={title}>
        <Notice
          tone="error"
          className="sm:!w-96"
          action={
            <Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>
              Tentar de novo
            </Button>
          }
        >
          {errorText}
        </Notice>
      </Section>
    );
  }
  return null;
};

const TitleCardLink = ({ item }: { item: TitleCard }) => (
  <VideoCard video={item} href={titleHref(item)} subtitle={item.mediaType === 'tv' ? 'Série' : undefined} />
);

const ContinueRow = () => {
  const query = useContinueWatching();
  const remove = useRemoveFromContinueWatching();
  const items = query.data ?? [];
  if (!items.length) {
    return <EmptyRow title="Continuar assistindo" query={query} errorText="Não foi possível carregar o que você está assistindo." />;
  }
  return (
    <Section title="Continuar assistindo">
      {remove.isError ? (
        <Notice tone="error" className="sm:!w-96">Não foi possível remover o título. Tente novamente.</Notice>
      ) : null}
      {items.map((item) => (
        <ContinueCard
          key={`${item.mediaType}:${item.id}`}
          item={item}
          removing={remove.isPending}
          onRemove={() => {
            if (window.confirm(`Remover "${item.title}" de Continuar assistindo? O progresso deste título será apagado.`)) {
              remove.mutate({ mediaType: item.mediaType, id: item.id });
            }
          }}
        />
      ))}
    </Section>
  );
};

const MyListRow = () => {
  const query = useMyList();
  const items = (query.data ?? []).slice(0, MY_LIST_ROW_SIZE);
  if (!items.length) {
    return <EmptyRow title="Minha lista" query={query} errorText="Não foi possível carregar a sua lista." />;
  }
  return (
    <Section title="Minha lista" action={<TextLink to="/my-list">Ver tudo</TextLink>}>
      {items.map((item) => <TitleCardLink key={`${item.mediaType}:${item.id}`} item={item} />)}
    </Section>
  );
};

const BecauseYouWatchedRows = () => {
  const query = useBecauseYouWatched();
  const groups = query.data ?? [];
  if (!groups.length) {
    return <EmptyRow title="Recomendados para você" query={query} errorText="Não foi possível carregar as recomendações." />;
  }
  return (
    <>
      {groups.map((group) => (
        <Section key={`${group.seed.mediaType}:${group.seed.id}`} title={`Porque você assistiu ${group.seed.title}`}>
          {group.items.map((item) => <TitleCardLink key={`${item.mediaType}:${item.id}`} item={item} />)}
        </Section>
      ))}
    </>
  );
};

/** Fileiras do perfil ativo na Home: Continuar assistindo, Minha lista e Porque você assistiu. */
export const HomeRows = () => (
  <div className="flex flex-col gap-10">
    <ContinueRow />
    <MyListRow />
    <BecauseYouWatchedRows />
  </div>
);
```

- [ ] **Step 4: Home**

Em `frontend/src/pages/Home/HomePage.tsx`, importar:

```ts
import { useActiveProfile } from '../../app/providers/ProfileProvider';
import { HomeRows } from './components/HomeRows';
```

dentro do componente, depois de `const { user } = useAuth();`:

```ts
  const { activeProfileId } = useActiveProfile();
```

e, logo depois do `<Hero … />` (antes do `<div className="grid gap-8 …">`):

```tsx
      {user && activeProfileId ? <HomeRows /> : null}
```

- [ ] **Step 5: Tirar os recomendados do Catálogo**

Em `frontend/src/pages/Catalog/CatalogPage.tsx`:
- apagar o `useProfileHistory()` e o `useMemo` de `lastWatchedMovieId` (linhas ~23–31);
- apagar a query `recommended` inteira (`const { data: recommended = [], … } = useQuery({ queryKey: ['recommended', …] … });`, linhas ~33–44);
- apagar o bloco JSX `{!term && activeProfile ? (<Section title="Recomendados para você" …>…</Section>) : null}` (linhas ~107–147);
- apagar os imports que ficaram sem uso: `useProfileHistory`, `Section` e `PosterSkeleton` (o lint aponta qualquer outro).

Ainda no Catálogo, esconder um filme muda as recomendações do perfil. Importar `useQueryClient` junto com `useQuery` (`import { useQuery, useQueryClient } from '@tanstack/react-query';`), importar `import { becauseYouWatchedKey } from '../../hooks/queries/useLibrary';`, criar `const client = useQueryClient();` logo depois de `const updateProfile = useUpdateProfile();` e trocar a chamada `updateProfile.mutate({ … })` dentro de `hideMovieMutation.mutate` por:

```ts
      updateProfile.mutate(
        {
          id: activeProfile.id,
          // O backend aceita no máximo 500 ids: mantém os mais recentes.
          hiddenMovieIds: Array.from(new Set([...hiddenMovieIds, movieId])).slice(-MAX_HIDDEN_MOVIES),
        },
        { onSuccess: () => void client.invalidateQueries({ queryKey: becauseYouWatchedKey(activeProfile.id) }) },
      );
```

- [ ] **Step 6: Checagens**

Run: `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint && npm run build`
Expected: sem erros de tipo; lint 0 erros e 0 avisos; build OK.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/components/Section/Section.tsx frontend/src/components/ContinueCard frontend/src/pages/Home frontend/src/pages/Catalog/CatalogPage.tsx
git commit -m "Mostra Continuar assistindo, Minha lista e recomendações na Home"
```

---

### Task 8: Teste e2e e verificação final

Steps 1–3 por um implementador; Steps 4–7 pelo controlador.

**Files:**
- Create: `e2e/tests/library-home.spec.ts`

**Interfaces:**
- Consumes: helpers `makeTestUser()` (`e2e/helpers/testUser.ts`), `getEmailVerifyToken(email)` (`e2e/helpers/db.ts`), `submitLoginForm(page, user)` e `chooseFirstProfile(page)` (`e2e/helpers/ui.ts`); textos da Home e da página Minha lista (Tasks 6 e 7).
- Produces: teste e2e da Home com as fileiras e da página `/my-list`.

O backend do e2e roda com `TMDB_API_KEY` vazia, então o teste controla só as rotas da biblioteca e `/api/metadata/trending` no navegador (como `metadata-errors-ui.spec.ts`); login e perfil usam a API real.

- [ ] **Step 1: Escrever o teste**

Criar `e2e/tests/library-home.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { makeTestUser } from '../helpers/testUser';
import { getEmailVerifyToken } from '../helpers/db';
import { chooseFirstProfile, submitLoginForm } from '../helpers/ui';

test('Home mostra as fileiras do perfil e a página Minha lista remove o título', async ({ page, request }) => {
  const user = makeTestUser();
  expect((await request.post('/api/auth/register', { data: user })).status()).toBe(201);
  const token = await getEmailVerifyToken(user.email);
  expect((await request.get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)).ok()).toBeTruthy();

  let myList = [{ mediaType: 'tv', id: 70523, title: 'Dark', posterUrl: null, addedAt: '2026-12-21T10:00:00.000Z' }];
  await page.route('https://**/*', (route) => route.fulfill({ status: 204 }));
  await page.route((url) => url.pathname === '/api/metadata/trending', (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname.startsWith('/api/my-list'), async (route) => {
    if (route.request().method() === 'DELETE') {
      myList = [];
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({ json: { items: myList } });
  });
  await page.route((url) => url.pathname === '/api/continue-watching', (route) => route.fulfill({
    json: {
      items: [{ mediaType: 'tv', id: 70523, title: 'Dark', posterUrl: null, progress: 0.4, href: '/series/70523/2/2', season: 2, episode: 2 }],
    },
  }));
  await page.route((url) => url.pathname === '/api/recommendations/because-you-watched', (route) => route.fulfill({
    json: {
      groups: [{ seed: { mediaType: 'tv', id: 70523, title: 'Dark' }, items: [{ mediaType: 'tv', id: 90000, title: '1899', posterUrl: null }] }],
    },
  }));

  await page.goto('/');
  await submitLoginForm(page, user);
  await chooseFirstProfile(page);

  await expect(page.getByRole('heading', { name: 'Continuar assistindo' })).toBeVisible();
  await expect(page.getByRole('link', { name: /T2E2/ })).toHaveAttribute('href', '/series/70523/2/2');
  await expect(page.getByRole('heading', { name: 'Minha lista' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Porque você assistiu Dark' })).toBeVisible();
  await expect(page.getByRole('link', { name: /1899/ })).toHaveAttribute('href', '/series/90000');

  await page.getByRole('link', { name: 'Ver tudo' }).click();
  await expect(page).toHaveURL(/\/my-list$/);
  await page.getByRole('button', { name: 'Remover Dark da minha lista' }).click();
  await expect(page.getByText(/Sua lista está vazia/)).toBeVisible();
});
```

- [ ] **Step 2: Rodar o e2e com um Postgres descartável**

Subir um `postgres:16` descartável (nunca o `cryoflix-postgres` do usuário), com um banco `cryoflix_test`:

```bash
docker run -d --rm --name cryoflix-verify-pg -e POSTGRES_PASSWORD=verify -e POSTGRES_DB=cryoflix_test -p 127.0.0.1:5499:5432 postgres:16
```

Run: `cd e2e && TEST_DATABASE_URL=postgresql://postgres:verify@127.0.0.1:5499/cryoflix_test npx playwright test tests/library-home.spec.ts tests/metadata-errors-ui.spec.ts`
Expected: `library-home` passa. Em `metadata-errors-ui`, 5 de 6 passam; o teste "página inicial apresenta erro dos filmes em alta…" já falhava na `main` antes deste bloco (título repetido no destaque e no card) e continua fora do escopo.

- [ ] **Step 3: Commit**

```bash
git add e2e/tests/library-home.spec.ts
git commit -m "Adiciona o teste e2e das fileiras da Home e da Minha lista"
```

- [ ] **Step 4 (controlador): Suítes completas**

Run: `cd backend && npx jest && npx tsc --noEmit && npm run lint`
Run: `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint && npm run build`
Expected: tudo verde (backend lint com 0 erros).

- [ ] **Step 5 (controlador): Migração no Postgres descartável com dados dos blocos A e B**

No container descartável do Step 2 (ou num novo, com outro banco):
- aplicar as migrações até `20261219130000_watch_progress_episodes`;
- semear 1 usuário, 2 perfis e progresso de filme e de episódio;
- aplicar `20261221120000_my_list`;
- conferir que as linhas de progresso ficaram intactas e que a tabela `my_list` e seus índices existem;
- rodar `npx prisma migrate diff --from-url <url> --to-schema-datamodel prisma/schema.prisma --exit-code` e esperar "No difference detected" (saída 0);
- com um script temporário (apagado depois), exercitar o `PrismaMyListRepository` (adicionar, repetir, listar em ordem, contar, remover) e o `PlayerRepository.deleteTitle` direto no banco;
- apagar um perfil e conferir que a lista dele sumiu (cascata).

Derrubar o container ao terminar.

- [ ] **Step 6 (controlador): Navegador**

Com o backend apontando para um Postgres descartável e a `TMDB_API_KEY` que o usuário já colocou no `backend/.env` local (o controlador não vê nem digita a chave):
- assistir um filme até salvar um ponto e um episódio de série; a Home mostra "Continuar assistindo" com a barra e "T…E…";
- marcar um episódio como concluído: o card passa para o próximo episódio;
- "+ Minha lista" na página do filme e da série vira "✓ Na minha lista"; a Home mostra a fileira "Minha lista" e "Ver tudo" abre `/my-list`;
- remover na página `/my-list` e "Remover da fileira" na Home funcionam;
- aparecem até 2 fileiras "Porque você assistiu …" sem títulos já vistos nem da lista;
- o Catálogo não tem mais a fileira de recomendados;
- trocar de perfil troca as fileiras.

- [ ] **Step 7 (controlador): Revisão final do ramo e integração** (superpowers:requesting-code-review, depois superpowers:finishing-a-development-branch).
