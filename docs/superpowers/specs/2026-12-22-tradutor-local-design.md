# Tradutor local de fontes

Data: 2026-12-22. Aprovado pelo dono do projeto em conversa. Complementa
`2026-12-22-addons-design.md`; continua valendo a regra de só somar.

## Objetivo

Tocar fontes de addons que o navegador não abre sozinho (torrent, `http://`, cabeçalhos
especiais, MKV), usando o servidor oficial do Stremio no computador de quem assiste.
Desligado por padrão. Desligado, tudo se comporta como antes.

## Peças

1. **`tradutor/`** — Docker Compose com dois serviços a partir da imagem oficial
   `stremio/server`, fixada por digest:
   - `stremio`: converte. Sem porta publicada.
   - `porteiro`: única porta, `127.0.0.1:11480`. Só atende pedidos cujo `Origin` é o CryoFlix
     e só as rotas usadas. Assim `NO_CORS`, que liberaria qualquer site, não é necessário.
2. **Site** — `services/addons/translator.ts` pede a conversão; o player recebe uma URL comum.

## Fluxo

- Torrent: `POST /{hash}/create` (o servidor escolhe o arquivo quando o addon não diz) e
  depois `/{hash}/{arquivo}`.
- `http://` e cabeçalhos: `/proxy/{opções}/{caminho}`. Endereços da rede local são recusados.
- `/hlsv2/probe` diz o formato. MP4 com codecs comuns e um áudio toca direto; o resto vira HLS.
- Ao sair do player, o site manda remover o torrent e encerrar a conversão, para parar o envio.

## Tela

Bloco "Tradutor local" em `/account/addons`: comando para iniciar, estado da conexão, ligar e
desligar. Ligar mostra antes o aviso de IP exposto, envio de partes e direitos autorais.
A escolha fica no navegador (`localStorage`), porque o tradutor pertence ao computador.

## Fora do escopo

Celular e TV (exigem `https` na rede de casa), tradutor hospedado na internet, addons só de catálogo.
