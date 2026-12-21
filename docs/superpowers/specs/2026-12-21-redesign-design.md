# Bloco D — Repaginação visual "Cryo"

Data: 2026-12-21. Blocos A (perfis), B (séries) e C (Minha lista, Continuar assistindo e recomendações) já estão na `main`.

## Objetivo

Repaginar o site inteiro no estilo dos serviços de streaming atuais: layout em tela cheia, herói em carrossel, fileiras de cartões paisagem, uma página de detalhes única e barra inferior no celular. A identidade nova se chama "Cryo" e substitui a "Cinema noturno" do `DESIGN.md`.

O comportamento das telas não muda. Continuam iguais as regras de dados, as rotas existentes, a lógica dos players e a do progresso.

## Decisões tomadas com o usuário

| Tema | Decisão |
|---|---|
| Escopo | Site inteiro: estrutura, Home, Catálogo, Séries, detalhes, Minha lista, busca, perfis, login/cadastro/senha, conta e players |
| Identidade | Nova, "Cryo: gelo azul" |
| Cartões | Paisagem 16:9; no hover ou foco mostra as ações |
| Herói da Home | Carrossel dos 5 primeiros em alta, sem trailer |
| Clique no cartão | Página de detalhes; o layout é o mesmo para filme e série |
| Celular | Barra inferior fixa |
| Código | Tokens semânticos novos, trocados numa tarefa mecânica inicial |
| Busca global | Página nova `/search` sobre a busca mista que já existe |
| Código morto | Apagar os componentes de `features/` que não são importados |

## 1. Identidade

### Cores (`@theme` em `frontend/src/index.css`)

| Token | Hex | Uso |
|---|---|---|
| `bg` | `#070B10` | fundo base |
| `surface` | `#101820` | cartões, painéis, modais, barra inferior |
| `text` | `#EAF2F7` | texto primário |
| `muted` | `#7D8B99` | texto secundário, metadados |
| `frost` | `#6FD3FF` | único acento vibrante: botão principal, estado ativo, foco, progresso |
| `amber` | `#F2C14E` | acento raro: nota |

As classes ficam como utilities do Tailwind: `bg-bg`, `bg-surface`, `text-text`, `text-muted`, `text-frost`, `ring-frost`, `text-amber`.

Regras:
- Proibidos branco puro, preto puro e gradiente roxo/índigo.
- Overlays sobre imagem são feitos de `bg` com opacidade, nunca de outra cor.
- O botão principal tem fundo `frost` e texto `bg`.
- Os pares de texto (`text` sobre `bg`, `muted` sobre `surface`) mantêm contraste ≥ 4.5:1.

### Tipografia

- **Display** (`font-display`): **Unbounded**, pesos 500 e 600. Só em títulos grandes: herói, detalhes, "Quem está assistindo?" e títulos de página.
- **Corpo e interface** (`font-body`): **Instrument Sans**, pesos 400, 500 e 600.
- As duas carregam do Google Fonts, no `index.html`, no lugar de Fraunces e Geist.
- Títulos de fileira usam Instrument Sans 600, em tamanho médio, sem caixa alta espaçada.

### Assinatura e movimento

- **"Geada":** o cartão em hover ou foco ganha `ring-1 ring-frost/70` e uma sombra ciano leve. É o único efeito chamativo do site.
- **Transições:** duram de 150 a 200 ms. A escala do cartão em hover/foco é 1.08 no desktop.
- **`prefers-reduced-motion`:** sem escala, sem sombra animada, sem giro automático do carrossel.
- **Foco de teclado:** sempre visível, com `outline-frost`.

O `DESIGN.md` é reescrito com esta seção e mantém as partes de produto, copy e piso de qualidade. O `CLAUDE.md` não muda.

## 2. Estrutura (`AppLayout`)

- Sai `max-w-6xl`. O conteúdo ocupa a tela toda, com margem lateral `px-[4vw]`.
- **Cabeçalho desktop (≥ md):**
  - fixo no topo e transparente;
  - ganha fundo `bg/95` com desfoque depois de 16 px de rolagem, com um listener de scroll passivo num hook pequeno;
  - à esquerda, o logo "CryoFlix" em Unbounded `frost` e os links Início, Catálogo, Séries e Minha lista;
  - à direita, o ícone de busca (link para `/search`) e o `ProfileMenu`;
  - "Minha conta" sai da barra e entra como item do `ProfileMenu`;
  - visitante sem login vê o botão Entrar.
- **Celular (< md):**
  - topo só com logo e ícone de busca;
  - barra inferior fixa `bg-surface/95` com Início, Catálogo, Séries, Minha lista e Perfil;
  - Perfil é o avatar e leva a `/account`; visitante vê Entrar;
  - o item ativo fica em `frost`;
  - o `main` ganha padding inferior para não ficar sob a barra, respeitando `env(safe-area-inset-bottom)`.
- **Páginas sem herói** (Catálogo, Séries, Minha lista, Busca, Conta) começam com padding-top igual à altura do cabeçalho.
- **Rodapé:** uma linha discreta em `muted`.

## 3. Home

### Herói em carrossel

- Novo componente `HeroCarousel`, que substitui o uso de `Hero` na Home.
- Recebe até 5 itens dos filmes em alta.
- Ocupa ~80vh em tela cheia, sob o cabeçalho.
- Mostra:
  - backdrop TMDb `w1280`;
  - gradientes `bg` de baixo e da esquerda;
  - título em `font-display`;
  - linha de metadados: ano, nota em `amber`;
  - sinopse de 3 linhas;
  - ações: Assistir (`/watch/:id`) e `MyListButton` quando há perfil ativo.
- Visitante sem login vê Entrar e Criar conta (`/account`) no lugar das ações.
- **Giro:** troca a cada 8 s com um único `setInterval`. Pausa com hover/foco dentro do herói e com `prefers-reduced-motion`.
- **Pontos de navegação:** botões com `aria-label` "Destaque N de 5"; o ativo tem `aria-current`.
- A troca de slide é por opacidade em CSS.

### Fileiras

- `Section` vira a fileira nova:
  - título;
  - `action` opcional ("Ver tudo");
  - trilho com `overflow-x-auto snap-x`;
  - no desktop, botões ‹ › nas bordas, visíveis no hover da fileira, que rolam ~90% da largura com `scrollBy({ behavior: 'smooth' })`, ou `auto` com reduced-motion.
- O trilho tem padding vertical para o cartão crescer sem ser cortado.
- Largura dos cartões: 70vw no celular, ~42vw em sm, ~28vw em md, ~19vw em lg e ~15.5vw em xl.
- **Ordem na Home logada:** Continuar assistindo, Minha lista, Em alta (filmes), Séries em alta e os grupos "Porque você assistiu X". Fileiras vazias não aparecem.
- **Visitante:** herói, Em alta e Séries em alta. Sai o painel lateral de login e o `LoginForm` da Home.

### Cartão paisagem (`MediaCard`, novo, substitui `VideoCard`)

- O nome é `MediaCard` porque `TitleCard` já é o nome do tipo de dados do cartão.
- Props: `title`, `href`, `backdropUrl?`, `posterUrl?`, `year?`, `voteAverage?`, `subtitle?`, `actions?` (ReactNode) e `overlay?` (ReactNode, para a barra de progresso).
- Imagem 16:9. Usa o backdrop TMDb `w780`; sem backdrop, o pôster com `object-cover object-top`; sem nenhum dos dois, uma superfície com o título.
- O título fica sobre a imagem, embaixo, com gradiente `bg`.
- **No hover ou foco (desktop):**
  - escala 1.08 e a "geada";
  - um painel dentro do próprio cartão sobe de baixo com ▶ (link para `href`), `actions` (+ Minha lista), ano e nota;
  - feito só com CSS (`group-hover`, `group-focus-within`).
- **No toque (celular):** o cartão inteiro é o link, sem painel.
- **`ContinueCard`:** passa a usar o mesmo visual paisagem. Mantém a barra de progresso (agora em `frost`), o rótulo T/E e o botão de remover.

### Dados para o cartão paisagem (mudança pequena no backend)

Hoje o `TitleCard` da biblioteca só tem `mediaType`, `id`, `title` e `posterUrl`.

- O `TitleCard` do backend ganha `backdropUrl` (`w780` ou `null`), `year` (número ou `null`) e `voteAverage` (número ou `null`).
- `TitleCatalog` passa a guardar `backdropPath`, `year` e `voteAverage` no `TitleInfo`. As chaves de cache mudam para `library:title:v2:...` e `library:recommendations:v2:...`, para não servir dados antigos sem esses campos.
- Continuar assistindo e Porque você assistiu preenchem os três campos.
- **Minha lista:** uma migração nova adiciona a coluna opcional `backdropPath` em `my_list`. Itens adicionados a partir daqui guardam o backdrop; itens antigos ficam com `null` e mostram o pôster recortado. `year` e `voteAverage` vêm `null` na Minha lista. O usuário precisa rodar `npx prisma migrate deploy` no próprio banco.
- O tipo do frontend `TitleCard` ganha os mesmos campos.
- Os testes do backend que conferem o formato do cartão são atualizados.

## 4. Detalhes de filme e série

- **Componente comum `TitleDetailHero`:**
  - backdrop em tela cheia (~70vh) com gradientes `bg` da esquerda e de baixo;
  - título em `font-display`;
  - metadados: ano, nota em `amber` e, na série, nº de temporadas (o filme não tem duração nos dados de hoje);
  - sinopse;
  - slot de ações.
- **Filme (`/watch/:id`):**
  - no topo, `TitleDetailHero` com Assistir, `MyListButton` e o seletor de servidor;
  - o `MyListButton` fica no herói e aparece sempre que há perfil ativo, mesmo se o embed do player falhar (resolve o M7 do bloco C);
  - Assistir abre o player como hoje; a lógica de embed, legenda, dublagem, progresso e o modal do player não mudam, só as classes;
  - abaixo, o painel de progresso e a fileira "Parecidos" com cartões paisagem;
  - sai a grade lateral;
  - visitante vê o herói e "Entre para assistir" com o `LoginForm` num painel.
- **Série (`/series/:id`):**
  - `TitleDetailHero` com o botão Continuar/Assistir (regra atual, inclusive "Assistir de novo") e `MyListButton`;
  - abaixo, o seletor de temporada estilizado e os episódios;
  - `EpisodeRow` vira linha com miniatura 16:9 (still do TMDb ou backdrop da série), número, título, duração, sinopse de 2 linhas e barra de progresso `frost`.

## 5. Catálogo, Séries, Minha lista e Busca

- **Catálogo e Séries:**
  - título da página em `font-display` e um campo de busca grande com label visível;
  - grade responsiva de `TitleCard`: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6`;
  - a busca de cada página continua sendo a própria.
- **Minha lista:** a mesma grade. O estado vazio convida a explorar o Catálogo.
- **`/search` (nova):**
  - campo com foco automático;
  - o termo vai na URL (`?q=`) e a busca roda quando há termo, como no Catálogo hoje;
  - dados via o hook `useSearch` que já existe em `hooks/queries/` (TanStack Query sobre `searchService.search`, que chama `/api/search` e mistura filmes e séries); nenhum hook novo;
  - resultados numa grade de `TitleCard`, ligando a `/watch/:id` (filme) ou `/series/:id` (série);
  - estados: vazio antes de digitar, carregando com skeleton, "Nada encontrado para X" e erro com Tentar novamente.
  - A rota fica dentro do layout e não exige login, igual ao Catálogo.

## 6. Perfis, autenticação e conta

- **Perfis (`/profiles`, `/profiles/manage`):**
  - tela centrada com "Quem está assistindo?" em `font-display`;
  - avatares grandes em grade; o foco ou hover mostra contorno `frost`;
  - "Gerenciar perfis" é um botão secundário;
  - o `ProfileEditorModal` fica no estilo novo; a lógica não muda.
- **Login, cadastro, verificar e-mail, esqueci e redefinir senha:**
  - fundo de tela cheia com mosaico escurecido de backdrops em alta, vindo da query de em alta que já existe;
  - sem dados, o fundo é `bg` liso;
  - formulário num painel `surface` central;
  - labels sempre visíveis.
  - A estrutura e os nomes acessíveis dos campos e botões não mudam, porque o e2e depende deles.
  - Os 2 testes de `e2e` de cadastro e login que já falhavam (não acham o botão que alterna entre entrar e criar conta) são investigados e consertados neste bloco. A causa decide onde está o conserto: se o teste procura algo que a tela deveria ter, a tela ganha o controle; se o teste está desatualizado, o teste muda.
- **Minha conta:** uma coluna (`max-w-2xl`) com seções em painéis, como dados, senha e perfis. A lógica não muda.

## 7. Players

`EpisodePlayerPage`, `SuperFlixPlayerPage` e o modal do player do filme ganham fundo `bg` de ponta a ponta, ← Voltar e o título por cima.

Os atributos dos iframes (sandbox, referrerPolicy, allow), a escolha de servidor e o salvamento de progresso ficam intocados. Valem as regras da skill `streaming-player`.

## 8. Componentes compartilhados

- `Button`, `Modal`, `Field`, `Notice`, `Panel`, `PageHeader`, `PosterSkeleton`, `TextLink`, `ProfileAvatar`, `ProfileMenu` e `MyListButton` migram para os tokens novos.
- `PosterSkeleton` ganha uma variante 16:9 para as fileiras e grades.
- `Hero` e `VideoCard` são apagados depois que ninguém mais os usa.

## 9. Limpeza

Apagar os diretórios não importados por nenhum arquivo:
- `features/analytics`
- `features/api`
- `features/catalog/components/ContentShowcase`
- `features/video`

Antes de apagar, um `grep` confirma que não há importação.

## 10. Fora do escopo

- Trailer, autoplay e Top 10 numerado.
- Modal de detalhes no lugar de página.
- Mudança de rotas existentes.
- Lógica nova de dados além de `/search`, dos campos extras do cartão e da coluna `backdropPath` em `my_list`.
- O admin (`admin/`).
- Os follow-ups do bloco C: M5, M8, a falha antiga do teste de erro de metadados na Home e o `/api/auth/refresh` com 500. (M7 e os 2 testes de cadastro e login entram no bloco; ver seções 4 e 6.)

## 11. Testes e verificação

- **Em toda tarefa:**
  - `cd frontend && npx tsc -p tsconfig.json --noEmit && npm run lint && npm run build`;
  - na tarefa do backend, `cd backend && npx jest && npx tsc --noEmit && npm run lint`.
- **No navegador:**
  - cada tela em desktop (1280 px) e celular (375 px);
  - backend em memória ou com Postgres descartável, e TMDb real;
  - conferir o giro e a pausa do carrossel, o hover do cartão, as setas das fileiras, a barra inferior, a busca, os detalhes, os perfis, o login e os players;
  - conferir o foco de teclado e o reduced-motion.
- **e2e:**
  - no fim, `e2e` completo;
  - ajustar os seletores que mudarem, como o link "Minha conta" saindo da barra;
  - os 2 testes de cadastro e login passam a passar;
  - a falha antiga do teste de erro de metadados na Home continua anotada à parte e não é escondida.
- **Proibido:** `console.log`, CSS vanilla novo fora do `index.css` (tokens, keyframes e utilitários mínimos) e mudança de atributo de iframe.
