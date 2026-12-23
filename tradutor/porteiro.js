/**
 * Porteiro do tradutor local: fica na frente do servidor do Stremio e só atende
 * o CryoFlix. Sem ele, qualquer site aberto no navegador poderia iniciar torrents.
 * Roda no Node 14 da imagem stremio/server, sem dependências.
 */
const http = require('http');

const UPSTREAM = new URL(process.env.UPSTREAM || 'http://127.0.0.1:11470');
const PORT = Number(process.env.PORT || 11480);
const ALLOWED_ORIGINS = new Set((process.env.ALLOWED_ORIGINS || '').split(',').map((item) => item.trim()).filter(Boolean));

// Endereço do servidor visto por ele mesmo: a única origem de mídia aceita na conversão.
const MEDIA_PREFIX = 'http://127.0.0.1:11470/';

const ROUTES = [
  ['POST', /^\/[a-f0-9]{40}\/create$/],
  ['GET', /^\/[a-f0-9]{40}\/(\d+|remove)$/],
  ['GET', /^\/hlsv2\/probe$/],
  ['GET', /^\/hlsv2\/\w+\/(destroy|\w+\.m3u8|\w+\/(init\.mp4|segment\d+\.\w+))$/],
  ['GET', /^\/proxy\/[^/]+\/.*$/],
];

const isAllowed = (method, url) => {
  const [path, query] = url.split(/\?(.*)/s);
  if (!ROUTES.some(([verb, pattern]) => verb === method && pattern.test(path))) return false;
  if (!path.startsWith('/hlsv2/') || path.endsWith('/destroy')) return true;
  return new URLSearchParams(query).getAll('mediaURL').every((media) => media.startsWith(MEDIA_PREFIX));
};

const reply = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const forward = (req, res, path, onResponse) => {
  const headers = { ...req.headers, host: UPSTREAM.host };
  delete headers.origin;
  delete headers.referer;
  delete headers.cookie;
  const upstream = http.request(
    { hostname: UPSTREAM.hostname, port: UPSTREAM.port, method: req.method, path, headers },
    onResponse,
  );
  upstream.on('error', () => {
    if (res.headersSent) res.destroy();
    else reply(res, 502, { message: 'O servidor do Stremio não respondeu' });
  });
  // Fechar o player no meio precisa interromper o download.
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
};

const server = http.createServer((req, res) => {
  const { origin } = req.headers;
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    reply(res, 403, { message: 'Origem não permitida' });
    return;
  }
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST',
      'Access-Control-Allow-Headers': 'Content-Type, Range',
      'Access-Control-Allow-Private-Network': 'true',
      'Access-Control-Max-Age': '600',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/status') {
    forward(req, res, '/settings', (upstream) => {
      upstream.resume();
      reply(res, upstream.statusCode === 200 ? 200 : 502, { ok: upstream.statusCode === 200 });
    });
    return;
  }

  if (!isAllowed(req.method, req.url)) {
    reply(res, 404, { message: 'Rota não disponível' });
    return;
  }

  forward(req, res, req.url, (upstream) => {
    Object.entries(upstream.headers).forEach(([name, value]) => {
      if (!name.startsWith('access-control-') && !['vary', 'set-cookie', 'connection'].includes(name)) {
        res.setHeader(name, value);
      }
    });
    res.writeHead(upstream.statusCode);
    upstream.pipe(res);
  });
});

server.listen(PORT);
