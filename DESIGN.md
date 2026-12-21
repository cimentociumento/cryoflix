# DESIGN.md — Direção Visual do Projeto

> Este arquivo é a "cara" do produto. Claude e qualquer plugin de design leem
> daqui a direção estética ANTES de escrever CSS. É o que impede o site de cair
> no visual genérico de IA. Escolha UMA direção e comprometa-se com ela.

---

## O produto

Site de streaming de filmes e séries. Público: quem quer descobrir e assistir
rápido, no sofá ou no celular. O trabalho de cada tela: **fazer o usuário
encontrar algo e dar play com o mínimo de atrito.**

## A direção estética escolhida: "Cryo"

Puxa o nome da marca. Referência mental: gelo sob luz fria — uma vitrine escura,
limpa e tecnológica, onde as capas são a única coisa quente e colorida. A
interface é o vidro gelado; o filme é o que está atrás dele.

Isto NÃO é: dashboard de SaaS, landing page de startup, três cards em linha com
ícones. É uma prateleira de streaming em tela cheia.

## Paleta (tokens do Tailwind em `frontend/src/index.css`)

| Token     | Hex        | Uso                                                       |
|-----------|------------|-----------------------------------------------------------|
| `bg`      | `#070B10`  | fundo base (azul-petróleo quase preto, não preto puro)    |
| `surface` | `#101820`  | cartões, painéis, modais, barra inferior                  |
| `text`    | `#EAF2F7`  | texto primário (branco frio, não #FFF puro)               |
| `muted`   | `#7D8B99`  | texto secundário, metadados                               |
| `frost`   | `#6FD3FF`  | único acento vibrante: botão principal, ativo, foco, progresso |
| `amber`   | `#F2C14E`  | acento raro: nota (★) e avisos de erro                    |

Regras da paleta:
- Branco puro (#FFFFFF) e preto puro (#000000) são PROIBIDOS. Use `text` e `bg`.
- `frost` é o único acento vibrante. Use com moderação — play, estado ativo,
  foco, progresso. Se estiver em todo lugar, perde o efeito de gelo.
- Botão principal: fundo `frost`, texto `bg` (texto claro sobre ciano não passa
  no contraste).
- Gradiente roxo/índigo (a digital clássica de IA) é PROIBIDO.
- Overlays sobre imagem: `bg` com opacidade, nunca outra cor.

## Tipografia

- **Display** (`font-display`): **Unbounded**, 500–600. Larga e geométrica.
  Só em títulos grandes: herói, detalhes, "Quem está assistindo?", títulos de
  página. Nunca em parágrafo nem em botão.
- **Body/UI** (`font-body`): **Instrument Sans**, 400–600. Navegação,
  metadados, botões, títulos de fileira (600, tamanho médio).
- NÃO use Inter, Roboto, Arial nem Space Grotesk (digitais de IA).
- Metadados (ano, nota, duração) em `muted`, tamanho pequeno; a nota em `amber`.

## Layout

- **Tela cheia.** O conteúdo usa a largura toda, com margem lateral de `4vw`.
- **Cabeçalho** fixo e transparente sobre o herói; ganha fundo `bg/95` com
  desfoque ao rolar. No celular, a navegação vai para uma **barra inferior**.
- **Herói da Home:** carrossel dos 5 em alta, backdrop em tela cheia, título em
  Unbounded, Assistir + Minha lista. Gira a cada 8 s, pausa no hover/foco.
- **Fileiras** com scroll horizontal e `scroll-snap`; no desktop, setas ‹ › nas
  bordas. Títulos curtos ("Em alta", "Continuar assistindo", "Porque você
  assistiu X").
- **Cartões 16:9** (backdrop). Pôster 2:3 só como reserva quando falta backdrop.
- **Detalhes** de filme e série no mesmo layout: backdrop em tela cheia com o
  texto à esquerda, ações logo abaixo da sinopse.

## Assinatura (o elemento memorável)

**A "geada".** O cartão em foco (hover no desktop, foco de teclado) cresce 1.08 e
ganha uma borda fina `frost` com um brilho ciano leve, como gelo pegando luz.
É o único efeito chamativo do site — tudo ao redor fica quieto.

## Movimento (deliberado, não decorativo)

- Hover/foco: escala 1.08 + geada, 150–200 ms.
- Fileiras: `scroll-snap`; as setas usam `scrollBy` suave.
- Carrossel: troca por opacidade; um único `setInterval`.
- Respeite `prefers-reduced-motion`: sem escala, sem brilho animado, sem giro
  automático do carrossel, rolagem das setas instantânea.

## Copy (voz da interface)

- Verbos ativos e diretos. Botão diz o que faz: "Assistir", não "Ver detalhes"
  quando a ação é dar play.
- Estados vazios convidam à ação: "Nada por aqui ainda. Explore os lançamentos."
- Erros do player não pedem desculpa e não são vagos: "Não foi possível carregar
  este título. Tente outro servidor." — em vez de "Ops! Algo deu errado."
- Sem texto de marketing vago ("a melhor experiência de streaming"). Nomeie o que
  a pessoa controla e reconhece.

## Piso de qualidade (sempre)

- Responsivo até mobile (o uso no celular é primário num site de streaming).
- Foco de teclado visível (`focus-visible` com `frost`).
- `prefers-reduced-motion` respeitado.
- Contraste `text`/`bg` e `muted`/`surface` ≥ 4.5:1 para texto.
- Nunca use label como placeholder; label sempre visível.
- Nunca bloqueie pinch-to-zoom no viewport.
