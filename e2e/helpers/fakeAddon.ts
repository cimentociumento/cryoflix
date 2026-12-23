import type { Page, Route } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';

const fixtures = path.resolve(__dirname, '../fixtures');
const cors = { 'access-control-allow-origin': '*' };

export const ADDON = 'https://addon.example.test';
export const manifestUrl = (name: string) => `${ADDON}/${name}/manifest.json`;

const SRT = Buffer.from('1\r\n00:00:00,000 --> 00:00:04,500\r\nLegenda de avaliação\r\n', 'latin1');

const fulfillFile = (route: Route, file: string, contentType: string) => {
  const body = readFileSync(path.join(fixtures, file));
  const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range ?? '');
  if (!range) return route.fulfill({ body, contentType, headers: { ...cors, 'accept-ranges': 'bytes' } });
  const start = Number(range[1]);
  const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
  return route.fulfill({
    status: 206,
    body: body.subarray(start, end + 1),
    contentType,
    headers: { ...cors, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${body.length}` },
  });
};

const manifest = (name: string, extra: object = {}) => ({
  id: `test.${name}`, version: '1.0.0', name, description: `Addon ${name}`,
  resources: ['stream', 'subtitles'], types: ['movie', 'series'], idPrefixes: ['tt'], catalogs: [], ...extra,
});

const streams = [
  { name: 'Fonte sem gente', title: 'Filme Dublado\n👤 2 💾 1 GB', infoHash: 'c'.repeat(40) },
  { name: 'Fonte MP4', title: 'Filme.PT.2 1080p 🇬🇧', url: `${ADDON}/files/flower.mp4` },
  { name: 'Fonte HLS', title: 'Multi 🇪🇸 / 🇵🇹', url: `${ADDON}/files/hls/master.m3u8` },
  { name: 'Fonte quebrada', url: `${ADDON}/files/nada.mp4` },
  { name: 'Fonte MKV', title: 'Filme.PT.2\n🇬🇧 / 🇧🇷', url: `${ADDON}/files/filme.mkv` },
  { name: 'Fonte torrent', infoHash: 'A'.repeat(40), sources: ['tracker:udp://rastreador.example.test:1337', 'dht:x'] },
  { name: 'Fonte magnet', url: `magnet:?xt=urn:btih:${'b'.repeat(40)}` },
  { name: 'Fonte roteador', url: 'http://192.168.0.1/reiniciar' },
  { name: 'Fonte http', url: 'http://addon.example.test/filme.mp4' },
  { name: 'Página oficial', externalUrl: 'https://streaming.example.test/titulo' },
  { name: 'Página maliciosa', externalUrl: 'javascript:alert(1)' },
];

/** Addons falsos: "Bom" responde tudo, "Fora" falha nas fontes, os outros não podem ser instalados. */
export async function mockAddons(page: Page): Promise<{ requests: string[] }> {
  const requests: string[] = [];
  await page.route(`${ADDON}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    requests.push(decodeURIComponent(pathname));
    const json = (body: object) => route.fulfill({ json: body, headers: cors });
    if (pathname === '/files/flower.mp4') return fulfillFile(route, 'flower.mp4', 'video/mp4');
    if (pathname.startsWith('/files/hls/')) {
      const file = path.basename(pathname);
      return fulfillFile(route, `hls/${file}`, file.endsWith('.mpegts') ? 'video/mp2t' : 'application/vnd.apple.mpegurl');
    }
    if (pathname === '/files/legenda.srt') return route.fulfill({ body: SRT, headers: cors });
    if (pathname === '/bom/manifest.json') return json(manifest('Bom'));
    if (pathname === '/fora/manifest.json') return json(manifest('Fora', { resources: ['stream'] }));
    if (pathname === '/catalogo/manifest.json') return json(manifest('Catálogo', { resources: ['catalog'] }));
    if (pathname === '/configurar/manifest.json') {
      return json(manifest('Configurar', { behaviorHints: { configurationRequired: true } }));
    }
    if (pathname.startsWith('/bom/stream/')) return json({ streams });
    if (pathname.startsWith('/bom/subtitles/')) {
      return json({
        subtitles: [
          { id: '1', lang: 'eng', url: `${ADDON}/files/english.srt` },
          { id: '2', lang: 'pob', url: `${ADDON}/files/legenda.srt` },
        ],
      });
    }
    return route.fulfill({ status: 500, headers: cors });
  });
  return { requests };
}

export const TRANSLATOR = 'http://127.0.0.1:11480';

/** Tradutor local falso: torrent vira MP4, http://…/filme.mp4 vira HLS, "b…b" não tem quem compartilhe, "c…c" nunca responde. */
export async function mockTranslator(page: Page) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const state = { online: true };
  await page.route(`${TRANSLATOR}/**`, (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    calls.push({ method: request.method(), path: pathname, body: request.method() === 'POST' ? request.postDataJSON() : null });
    const json = (body: object, status = 200) => route.fulfill({ status, json: body, headers: cors });
    if (!state.online) return route.abort('connectionrefused');
    if (pathname === '/status') return json({ ok: true });
    if (pathname === `/${'a'.repeat(40)}/create`) return json({ guessedFileIdx: 2 });
    if (pathname === `/${'c'.repeat(40)}/create`) return;
    if (pathname === `/${'a'.repeat(40)}/2`) return fulfillFile(route, 'flower.mp4', 'video/mp4');
    if (pathname === '/hlsv2/probe') {
      // Link https direto com dois áudios.
      if (url.searchParams.get('mediaURL')?.includes('flower.mp4')) {
        const audio = { track: 'audio', codec: 'aac' };
        return json({ format: { name: 'mov,mp4,m4a' }, streams: [{ track: 'video', codec: 'h264' }, audio, audio] });
      }
      const mp4 = url.searchParams.get('mediaURL')?.includes('a'.repeat(40));
      return json({
        format: { name: mp4 ? 'mov,mp4,m4a' : 'matroska,webm' },
        streams: [{ track: 'video', codec: 'h264' }, { track: 'audio', codec: mp4 ? 'aac' : 'ac3', language: 'eng' }],
      });
    }
    if (/^\/hlsv2\/\w+\/(destroy)$/.test(pathname) || pathname.endsWith('/remove')) return json({});
    if (pathname.startsWith('/hlsv2/')) {
      const file = path.basename(pathname);
      return fulfillFile(route, `hls/${file}`, file.endsWith('.mpegts') ? 'video/mp2t' : 'application/vnd.apple.mpegurl');
    }
    return json({}, 500);
  });
  return { calls, state };
}
