# Addons por perfil (protocolo do Stremio)

Data: 2026-12-22. Aprovado pelo dono do projeto em conversa.

## Objetivo

Cada perfil instala addons colando a URL de um `manifest.json` no formato do Stremio.
Ao assistir um filme ou episódio, o CryoFlix pergunta a cada addon quais fontes ele tem
e toca a escolhida num player próprio, que salva o ponto exato.

## Regra: só somar

Nenhum funcionamento existente é removido ou alterado: provedores atuais (filmes e séries),
vídeo do dispositivo, marcador manual, legendas para baixar, "Continuar", Minha lista.
Sem addon ativo, as telas de assistir se comportam como antes.

## Backend

Tabela `profile_addons`: `id`, `profileId` (cascade), `manifestUrl`, `name`, `enabled`,
`position`, `createdAt`. Única por `(profileId, manifestUrl)`. Limite de 20 por perfil.

Rotas em `/api/addons`, com `authMiddleware` + `requireProfile`:

| Rota | Efeito |
|---|---|
| `GET /` | `{ items }` na ordem do perfil |
| `POST /` `{ manifestUrl, name }` | instala no fim; 409 se repetido ou no limite |
| `PATCH /:id` `{ enabled }` | ativa ou desativa |
| `PUT /order` `{ ids }` | reordena; `ids` precisa ser exatamente o conjunto atual |
| `DELETE /:id` | remove (idempotente) |
| `POST /copy` `{ fromProfileId }` | copia os que faltam de outro perfil da mesma conta |

`manifestUrl`: `https://`, sem usuário/senha, terminando em `/manifest.json`, até 2048 caracteres.

**O backend nunca acessa a URL** (sem SSRF). Ela pode conter tokens de configuração: só
trafega no corpo e só volta para o dono do perfil.

## Cliente do protocolo (navegador)

- Requisições sem cookies e sem referrer, com limite de 12 s por addon. Um addon fora do ar
  não afeta os outros.
- `stremio://` é aceito e vira `https://`.
- Filme: `/stream/movie/tt123.json`. Episódio: `/stream/series/tt123:1:2.json`.
- Só consulta addons cujo manifest declara o recurso, o tipo e o prefixo do ID.
- Toda resposta é tratada como não confiável: campos conferidos um a um, URLs só `https://`.

Classificação das fontes:

| Fonte | Resultado |
|---|---|
| `url` https (MP4, HLS) | toca no player |
| `url` https MKV/AVI ou `notWebReady` sem ser HLS | toca, com aviso "pode não funcionar" |
| `externalUrl` https ou `ytId` | abre em nova aba |
| `infoHash` (torrent), `http://`, exige cabeçalhos especiais | listada, desativada, com o motivo |

O YouTube abre em nova aba porque o player incorporado dele recusa páginas sem referrer.

## Telas

- `/account/addons`: verificar URL, ver nome/descrição/o que oferece, instalar, ativar,
  reordenar, remover, copiar de outro perfil. Avisa que o addon vê o IP e o título aberto.
  Addon sem `stream` nem `subtitles`, ou que exige configuração, não é instalado e explica por quê.
- Filme: as fontes dos addons aparecem no topo do modal atual; os provedores seguem abaixo.
- Episódio: botão "Fontes dos addons" ao lado dos players atuais.
- `/player/addon/...`: player próprio.

## Player próprio

- `<video>` nativo; `hls.js` carregado sob demanda.
- Retoma do ponto salvo. Salva ao pausar, avançar, a cada 10 s, ao terminar e ao sair,
  usando as rotas de progresso existentes.
- Legendas dos addons e da própria fonte, português primeiro; SRT convertido para VTT.
- Episódio: "Próximo episódio" abre o seguinte já na lista de fontes.
- Falha ao tocar: mensagem e volta para escolher outra fonte.

## Fora do escopo

Catálogos de addons, torrent, conversão de vídeo, addons sugeridos ou pré-instalados.
