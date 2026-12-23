# Tradutor local

Converte fontes de addons que o navegador não abre (torrent, `http://`, MKV) usando o
servidor oficial do Stremio, no seu computador. Precisa do Docker Desktop aberto.

Na pasta do projeto:

    docker compose -f tradutor/docker-compose.yml up -d     # ligar
    docker compose -f tradutor/docker-compose.yml down      # desligar
    docker compose -f tradutor/docker-compose.yml down -v   # desligar e apagar o cache (até 2 GB)

Depois, ligue em **Minha conta > Addons > Tradutor local**.

- Na primeira vez, o navegador pede acesso à rede local: permita.
- Só responde ao CryoFlix e só neste computador (`127.0.0.1:11480`). Para usar com o site em
  outro endereço: variável `CRYOFLIX_ORIGINS`, separada por vírgulas.
- Torrent mostra seu IP a quem compartilha o arquivo e envia partes dele enquanto você assiste.
  Use com conteúdo que você tem direito de ver e compartilhar.
- Teste do porteiro: `node --test tradutor/porteiro.test.js`
