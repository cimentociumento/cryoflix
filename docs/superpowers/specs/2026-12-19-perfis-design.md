# Bloco A — Perfis estilo Netflix

Data: 2026-12-19
Status: aprovado no brainstorming, aguardando revisão da spec

## Contexto

O CryoFlix passa por uma reestruturação em quatro blocos, nesta ordem:

- **A. Perfis** (esta spec)
- **B. Séries**: catálogo TMDB de TV, temporadas e episódios, players SuperFlix e UnLimPlay
- **C. Minha lista, "Continuar assistindo" e recomendações por perfil**
- **D. Repaginação visual**: navbar, billboard, fileiras e cards

Perfis vêm primeiro porque lista, progresso e recomendações dos blocos seguintes são por perfil.

## Objetivo

Uma conta passa a ter até 5 perfis. Depois do login, a pessoa escolhe quem está assistindo. Progresso, histórico e títulos ocultos ficam separados por perfil.

## Escopo

Entra:

- até 5 perfis por conta, cada um com nome e cor (o avatar é a inicial sobre a cor);
- a tela "Quem está assistindo?";
- gerenciar perfis: criar, editar e excluir;
- trocar de perfil pelo menu do header.

Não entra:

- perfil infantil;
- PIN por perfil;
- galeria de avatares;
- tudo o que é dos blocos B, C e D.

## Decisões

- **O backend identifica o perfil pela tabela `Profile` e pelo cabeçalho `X-Profile-Id`.** Descartados:
  - perfis em `User.preferences`, porque dificulta as consultas por perfil;
  - um JWT por perfil, porque mexe no fluxo de refresh e é desnecessário para um site pessoal.
- **O perfil ativo fica só no cliente (localStorage).** O backend não guarda sessão de perfil.
- **Os dados existentes migram para um perfil padrão** criado para cada usuário.
- **O histórico passa a ser derivado de `WatchProgress`.** `preferences.history` deixa de ser escrito.

## Backend

### Modelo de dados (Prisma)

```prisma
model Profile {
  id            String          @id @default(uuid())
  userId        String
  user          User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  name          String          @db.VarChar(20)
  color         String          // um de 8 tons fixos (lista em PROFILE_COLORS)
  preferences   Json?           // { hiddenMovieIds: number[] }
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt
  watchProgress WatchProgress[]

  @@index([userId])
  @@map("profiles")
}
```

Mudanças em modelos existentes:

- **`User`** ganha a relação `profiles Profile[]`.
- **`WatchProgress`** ganha `profileId String` (relação com `Profile`, `onDelete: Cascade`). A chave única passa de `@@unique([userId, movieId])` para `@@unique([profileId, movieId])`. `userId` continua existindo.

`PROFILE_COLORS` é uma constante compartilhada pelo validador do backend e pelo frontend: 8 hex derivados da paleta do DESIGN.md, sem `#FFF` ou `#000` puros.

### Migração

Uma migração Prisma com SQL manual roda dentro de uma transação, nesta ordem:

1. Cria a tabela `profiles`.
2. Cria um perfil para cada usuário não excluído, com `name = left(coalesce(displayName, username), 20)` e a primeira cor da lista.
3. Adiciona `watch_progress.profile_id` (nullable) e o preenche com o perfil padrão do dono.
4. Para cada entrada de `users.preferences -> history` que ainda não tenha linha em `watch_progress` para o mesmo `(profile, movieId)`, insere uma linha com `progress`, `timestamp` e `updatedAt = watchedAt`.
5. Copia `users.preferences -> hiddenMovieIds` para `profiles.preferences`.
6. Torna `profile_id` NOT NULL, remove a chave única antiga, cria a nova e cria a FK.

`users.preferences` não é apagado, para permitir rollback manual. Ele só deixa de ser escrito.

### Módulo `backend/src/modules/profile/`

Segue o padrão de camadas do repositório: `domain`, `application`, `infrastructure` e `presentation`.

- **`domain`:**
  - a entidade `Profile`;
  - a interface `IProfileRepository`, com `listByUser`, `findById`, `countByUser`, `create`, `update` e `delete`.
- **`infrastructure`:**
  - `PrismaProfileRepository`;
  - `InMemoryProfileRepository`, usado quando falta `DATABASE_URL`. Ambos são registrados em `shared/container.ts`.
- **`application`, um caso de uso por operação:**
  - `ListProfiles`;
  - `CreateProfile`, que devolve 409 quando a conta já tem 5 perfis;
  - `UpdateProfile`;
  - `DeleteProfile`, que devolve 409 se for o último perfil da conta;
  - `CreateDefaultProfile`, chamado no cadastro.
- **`presentation`, rotas montadas em `/profiles`, todas com autenticação:**

| Método | Rota | Corpo | Resposta |
|---|---|---|---|
| GET | `/profiles` | — | `Profile[]` |
| POST | `/profiles` | `{ name, color }` | `201 Profile` / `409` |
| PATCH | `/profiles/:id` | `{ name?, color? }` | `Profile` / `404` |
| DELETE | `/profiles/:id` | — | `204` / `404` / `409` |

Validação com zod:

- `name`: trim, 1 a 20 caracteres, sem caracteres de controle;
- `color`: um dos valores de `PROFILE_COLORS`;
- `:id`: uuid.

Um perfil de outra conta responde 404.

### Middleware `requireProfile`

- Lê o cabeçalho `X-Profile-Id`.
- Faz `profileRepository.findById(id)` e confere se `profile.userId === req.user.id`.
- Se bater, coloca o perfil em `req.profile`.
- Respostas de erro:
  - **400:** cabeçalho ausente ou com formato inválido;
  - **404:** perfil inexistente ou de outra conta. O status é o mesmo nos dois casos para não revelar se o perfil existe.

Onde é aplicado:

- `POST /player/progress` e `GET /player/:movieId/progress`: o repositório de progresso passa a usar `profileId`;
- o histórico, que hoje é `GET /users/:id/history` e muda para ler `WatchProgress` do perfil ativo;
- `PATCH /users/me/preferences` para `hiddenMovieIds`: a escrita passa para `profiles.preferences`;
- as rotas novas dos blocos B e C.

O CORS passa a liberar o cabeçalho `X-Profile-Id`.

### Cadastro

`RegisterUser` chama `CreateDefaultProfile` depois de criar o usuário, com o nome tirado de `displayName ?? username`.

## Frontend

### Dados e estado

- **`services/api/profileService.ts`:** `list`, `create`, `update` e `remove`. Segue o padrão existente `services/api/*Service.ts`.
- **`hooks/queries/useProfiles.ts`:**
  - a query `['profiles']`, com `staleTime` de 5 minutos;
  - as mutations `useCreateProfile`, `useUpdateProfile` e `useDeleteProfile`, que invalidam `['profiles']`.
- **`shared/api/profileStore.ts`:** `get`, `set` e `clear` do id do perfil ativo. Grava no localStorage com a chave `cryoflix_profile`, mantendo também uma cópia em memória.
- **`httpClient`:** inclui `X-Profile-Id` quando há perfil ativo. Numa resposta 404 com `code: 'PROFILE_NOT_FOUND'`, chama `profileStore.clear()` e dispara o mesmo evento usado para redirecionar a `/profiles`.
- **`app/providers/ProfileProvider.tsx` (Context), dentro do `AuthProvider`:**
  - expõe só `activeProfileId`, `selectProfile(id)` e `clearProfile()`;
  - o objeto do perfil ativo vem da query `['profiles']`, procurado pelo id;
  - se o id não estiver na lista, ou se o usuário logado mudar, chama `clearProfile()`.
- **Ao trocar de perfil:** chama `queryClient.removeQueries`, preservando `['profiles']`, `['movies', ...]` e `['metadata', ...]`. As queries que dependem do perfil incluem `profileId` na `queryKey`.
- **No logout:** chama `clearProfile()`.

### Rotas e telas

As telas novas usam Tailwind e seguem o DESIGN.md e a skill `anti-slop-design`.

- **`/profiles`, "Quem está assistindo?":**
  - fica fora do `AppLayout`, em tela cheia;
  - mostra a grade de avatares: inicial em `font-display` sobre a cor do perfil, com o nome embaixo;
  - aceita navegação por teclado, mostra `focus-visible` e respeita `prefers-reduced-motion`;
  - o botão "Gerenciar perfis" leva a `/profiles/manage`.
- **`/profiles/manage`:**
  - a mesma grade em modo edição;
  - clicar num perfil abre um `Modal` com nome, seletor de cor e "Excluir", com confirmação;
  - o card "+ Adicionar" abre o mesmo modal vazio e fica oculto quando a conta tem 5 perfis;
  - o botão "Concluído" volta a `/profiles`.
- **Guard `RequireProfile`:** envolve as rotas protegidas. Quem está logado sem perfil ativo vai para `/profiles`, mantendo a rota de origem em `state.from`. Ficam de fora:
  - login;
  - `/verify-email`, `/forgot-password` e `/reset-password`;
  - o próprio `/profiles`.
- **Header (`AppLayout`):**
  - o avatar mostra o perfil ativo;
  - o menu do avatar lista os outros perfis (troca rápida), seguidos de "Gerenciar perfis", "Conta" e "Sair".

### Páginas existentes

- **`CatalogPage`:** `hiddenMovieIds` e a recomendação baseada no último assistido passam a vir do perfil ativo.
- **`WatchPage`:** não muda; o progresso passa a ser por perfil por causa do cabeçalho.
- **`AccountPage`:** continua sendo da conta (dados do usuário).

## Erros

- **Perfil apagado em outra aba ou dispositivo:** a próxima requisição recebe 404 `PROFILE_NOT_FOUND`. O perfil ativo é limpo e a pessoa vai para `/profiles`.
- **Mutations:** o erro aparece num `Notice` dentro do modal. Os 409 têm texto específico: "Limite de 5 perfis" e "A conta precisa de ao menos um perfil".
- **Falha na migração:** é transacional, então nada muda.

## Testes

Testes do backend, em jest:

- `requireProfile`:
  - cabeçalho ausente: 400;
  - uuid inválido: 400;
  - perfil de outra conta: 404;
  - perfil da própria conta: passa e preenche `req.profile`.
- Casos de uso:
  - criar o sexto perfil: 409;
  - apagar o último: 409;
  - nome vazio ou longo e cor fora da lista: 400.
- Isolamento: dois perfis da mesma conta salvando progresso do mesmo filme geram duas linhas independentes.
- Cadastro: cria exatamente um perfil padrão.

Frontend, que ainda não tem testes:

- `tsc --noEmit` e lint limpos;
- roteiro manual no navegador:
  1. logar e ver o redirecionamento para `/profiles`;
  2. criar um segundo perfil;
  3. assistir com o perfil 1 e salvar o progresso;
  4. trocar para o perfil 2 e confirmar que o progresso não aparece;
  5. apagar o perfil 2 com ele ativo em outra aba e ver o redirecionamento;
  6. confirmar que não dá para criar um sexto perfil nem apagar o último.

## Pendências registradas para o bloco B

- O player SuperFlix usa `sandbox` com `allow-scripts` e `allow-same-origin`, o que contraria a skill `streaming-player` e anula o sandbox.
- O domínio do SuperFlix no código (`superflixapi.help`) está desatualizado. O atual é `superflixapi.boats`, para onde `.fun` redireciona.
- Séries no SuperFlix e na UnLimPlay exigem TMDB ID, e o código atual usa IMDb ID.
