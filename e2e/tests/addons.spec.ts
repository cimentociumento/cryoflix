import { test, expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { getEmailVerifyToken, prismaTest } from '../helpers/db';
import { manifestUrl, mockAddons, mockTranslator } from '../helpers/fakeAddon';
import { profileHeaders } from '../helpers/profiles';
import { makeTestUser } from '../helpers/testUser';
import { chooseFirstProfile, submitLoginForm } from '../helpers/ui';

const movie = {
  id: 550, title: 'Filme com addons', overview: 'Dados de catálogo controlados.',
  releaseDate: '2026-01-01', posterUrl: null, backdropPath: null,
  voteAverage: 8, genreIds: [], isHighRated: true, imdbId: 'tt0137523',
};
const series = {
  id: 1396, name: 'Série com addons', overview: '', firstAirDate: '2026-01-01', posterUrl: null,
  backdropPath: null, voteAverage: 8, imdbId: 'tt0903747',
  seasons: [{ seasonNumber: 1, name: 'Temporada 1', episodeCount: 2, airDate: '2026-01-01' }],
};
const episodes = [1, 2].map((episodeNumber) => ({
  seasonNumber: 1, episodeNumber, name: `Episódio ${episodeNumber}`, overview: '', runtime: 40,
  stillUrl: null, airDate: '2026-01-01',
}));

/** Conta verificada, já dentro do primeiro perfil, com os addons pedidos instalados. */
async function setup(page: Page, request: APIRequestContext, addons: string[] = []) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('https://**/*', (route) => route.fulfill({ status: 204 }));
  const { requests } = await mockAddons(page);
  await page.route((url) => url.pathname.startsWith('/api/metadata/'), (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({
      json: pathname === '/api/metadata/550' ? movie : pathname.endsWith('/recommendations') ? [] : [movie],
    });
  });
  await page.route((url) => url.pathname === '/api/series/1396', (route) => route.fulfill({ json: series }));
  await page.route((url) => url.pathname === '/api/series/1396/season/1', (route) => route.fulfill({ json: episodes }));
  await page.route((url) => url.pathname.startsWith('/api/subtitles'), (route) => route.fulfill({ json: [] }));
  await page.route((url) => url.pathname === '/api/player/550/embed', (route) => route.fulfill({
    json: { movieId: 550, embedUrl: 'https://multiembed.mov/?video_id=550&tmdb=1', quality: '1080p' },
  }));

  const user = makeTestUser();
  expect((await request.post('/api/auth/register', { data: user })).status()).toBe(201);
  const token = await getEmailVerifyToken(user.email);
  expect((await request.get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)).ok()).toBeTruthy();
  const login = await request.post('/api/auth/login', { data: user });
  const headers = await profileHeaders(request, (await login.json()).accessToken as string);
  for (const name of addons) {
    const data = { manifestUrl: manifestUrl(name.toLowerCase()), name };
    expect((await request.post('/api/addons', { headers, data })).status()).toBe(201);
  }

  await page.goto('/account');
  await submitLoginForm(page, user);
  await chooseFirstProfile(page);
  await expect(page.getByRole('heading', { name: user.name, exact: true })).toBeVisible();
  return { user, errors, requests, headers };
}

const source = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name });
const currentTime = (video: Locator) => video.evaluate((element: HTMLVideoElement) => element.currentTime);
const playMuted = async (video: Locator) => {
  // Antes de o endereço chegar ao <video>, play() é interrompido pelo carregamento.
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThan(0);
  await video.evaluate(async (element: HTMLVideoElement) => {
    element.muted = true;
    await element.play();
  });
};
const progressOf = (email: string, movieId: string) =>
  prismaTest.watchProgress.findFirst({ where: { user: { email }, movieId, timestamp: { gt: 0 } } });

test('instala, recusa o que não serve, desativa, reordena e remove addons', async ({ page, request }) => {
  const { errors } = await setup(page, request);
  await page.getByRole('link', { name: 'Addons', exact: true }).click();
  await expect(page.getByText('Nenhum addon neste perfil.', { exact: false })).toBeVisible();

  const check = async (url: string) => {
    await page.getByLabel('Endereço do addon').fill(url);
    await page.getByRole('button', { name: 'Verificar' }).click();
  };
  await check('https://addon.example.test/bom');
  await expect(page.getByRole('alert')).toContainText('termine em /manifest.json');
  await check(manifestUrl('inexistente'));
  await expect(page.getByRole('alert')).toContainText('Não foi possível ler este addon');
  await check(manifestUrl('catalogo'));
  await expect(page.getByText('só oferece catálogo', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Instalar neste perfil' })).toHaveCount(0);
  await check(manifestUrl('configurar'));
  await expect(page.getByRole('link', { name: 'Configurar no site do addon' })).toBeVisible();

  await check(manifestUrl('bom').replace('https://', 'stremio://'));
  await page.getByRole('button', { name: 'Instalar neste perfil' }).click();
  await expect(page.getByLabel('Usar Bom')).toBeChecked();
  await check(manifestUrl('fora'));
  await page.getByRole('button', { name: 'Instalar neste perfil' }).click();
  await expect(page.getByLabel('Usar Fora')).toBeChecked();

  const switches = page.getByRole('checkbox');
  await page.getByRole('button', { name: 'Subir Fora' }).click();
  await expect(switches.first()).toHaveAccessibleName('Usar Fora');
  await page.getByLabel('Usar Bom').click();
  await expect(page.getByLabel('Usar Bom')).not.toBeChecked();
  await page.getByRole('button', { name: 'Remover Fora' }).click();
  await page.getByRole('button', { name: 'Confirmar remoção' }).click();
  await expect(switches).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel('Usar Bom')).not.toBeChecked();
  expect(errors).toEqual([]);
});

test('sem addons, filme e episódio continuam só com os players de antes', async ({ page, request }) => {
  const { errors, requests } = await setup(page, request);
  await page.goto('/watch/550');
  await page.getByRole('button', { name: '▶ Assistir', exact: true }).click();
  await expect(page.getByRole('dialog').or(page.getByText('Escolher API de Streaming'))).toBeVisible();
  await expect(page.getByText('SuperFlix', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Pomfy', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('region', { name: 'Fontes dos addons' })).toHaveCount(0);

  await page.goto('/series/1396/1/1');
  await expect(page.getByRole('group', { name: 'Player' }).getByRole('button')).toHaveCount(2);
  await expect(page.locator('iframe')).toBeVisible();
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('filme: lista as fontes, toca, salva o ponto, retoma e mostra legenda', async ({ page, request }) => {
  const { user, errors, requests } = await setup(page, request, ['Fora', 'Bom']);
  await page.goto('/watch/550');
  await page.getByRole('button', { name: '▶ Assistir', exact: true }).click();
  // Um addon com erro não esconde o outro nem os provedores do site.
  await expect(page.getByRole('group', { name: 'Fora' })).toContainText('Este addon não respondeu.');
  await expect(source(page, 'Fonte MP4').getByRole('button', { name: '▶ Assistir' })).toBeVisible();
  await expect(page.getByText('SuperFlix', { exact: false }).first()).toBeVisible();
  await expect(page.getByText('Pomfy', { exact: false }).first()).toBeVisible();
  expect(requests).toContain('/bom/stream/movie/tt0137523.json');
  // Brasil, Portugal, português quase sem gente, depois a ordem do addon ("PT.2" é parte 2, não idioma).
  const items = page.getByRole('group', { name: 'Bom' }).getByRole('listitem');
  await expect(items.nth(0)).toContainText('Fonte MKV');
  await expect(items.nth(1)).toContainText('Fonte HLS');
  await expect(items.nth(2)).toContainText('Fonte sem gente');
  await expect(items.nth(3)).toContainText('Fonte MP4');
  await expect(items.nth(4)).toContainText('Fonte quebrada');
  // A lista dos addons pode ser enorme: fica depois dos players do site.
  const lastPlayer = await page.getByText('VidSpark', { exact: true }).boundingBox();
  const addonList = await page.getByRole('region', { name: 'Fontes dos addons' }).boundingBox();
  expect(addonList!.y).toBeGreaterThan(lastPlayer!.y);

  await expect(source(page, 'Fonte MKV')).toContainText('Pode não funcionar no navegador');
  await expect(source(page, 'Fonte torrent')).toContainText('Torrent não toca no navegador');
  await expect(source(page, 'Fonte torrent').getByRole('button')).toHaveCount(0);
  await expect(source(page, 'Fonte http')).toContainText('não é https');
  await expect(source(page, 'Fonte http').getByRole('button')).toHaveCount(0);
  await expect(source(page, 'Página oficial').getByRole('link')).toHaveAttribute('rel', /noopener/);
  await expect(page.getByText('Página maliciosa')).toHaveCount(0);

  await source(page, 'Fonte MP4').getByRole('button').click();
  const video = page.getByLabel('Vídeo: Filme com addons');
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(2);
  await video.evaluate((element: HTMLVideoElement) => element.pause());
  await expect.poll(async () => (await progressOf(user.email, '550'))?.timestamp ?? 0).toBeGreaterThanOrEqual(2);
  const saved = (await progressOf(user.email, '550')).timestamp as number;

  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  await source(page, 'Fonte MP4').getByRole('button').click();
  // Lido no início da reprodução: precisa partir do ponto salvo, não do zero.
  await expect.poll(() => currentTime(video)).toBeGreaterThanOrEqual(saved);
  await video.evaluate((element: HTMLVideoElement) => element.pause());

  const subtitles = page.getByLabel('Legendas');
  await expect(subtitles.getByRole('option').nth(1)).toHaveText('Português (Brasil)');
  await subtitles.selectOption({ label: 'Português (Brasil)' });
  // Arquivo em Windows-1252: os acentos precisam chegar inteiros.
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) =>
    (element.textTracks[0]?.cues?.[0] as VTTCue | undefined)?.text)).toBe('Legenda de avaliação');
  expect(errors).toEqual([]);
});

test('HLS toca com o áudio dublado escolhido e fonte quebrada deixa escolher outra', async ({ page, request }) => {
  const { errors } = await setup(page, request, ['Bom']);
  await page.goto('/watch/550');
  await page.getByRole('button', { name: '▶ Assistir', exact: true }).click();
  await source(page, 'Fonte quebrada').getByRole('button').click();
  await expect(page.getByRole('alert')).toContainText('Esta fonte não tocou');
  await page.getByRole('button', { name: 'Escolher outra fonte' }).click();

  await source(page, 'Fonte HLS').getByRole('button').click();
  const video = page.getByLabel('Vídeo: Filme com addons');
  // Faixas com o mesmo nome só se distinguem pelo idioma; português já vem escolhido.
  await expect(page.getByLabel('Áudio').getByRole('option')).toHaveText([
    'Inglês · Original', 'Português · Dublado', 'Espanhol · Original', 'Idioma não informado · DD 5.1',
  ]);
  await expect(page.getByLabel('Áudio').locator('option:checked')).toHaveText('Português · Dublado');
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(1);
  await page.getByLabel('Áudio').selectOption({ label: 'Espanhol · Original' });
  await expect(page.getByLabel('Áudio').locator('option:checked')).toHaveText('Espanhol · Original');
  await expect.poll(() => currentTime(video)).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});

test('episódio: salva na série certa e "Próximo episódio" abre as fontes do seguinte', async ({ page, request }) => {
  const { user, errors, requests } = await setup(page, request, ['Bom']);
  await page.goto('/series/1396/1/1');
  await expect(page.locator('iframe')).toBeVisible();
  await page.getByRole('button', { name: 'Fontes dos addons' }).click();
  await source(page, 'Fonte HLS').getByRole('button').click();
  await expect(page.getByLabel('Áudio').getByRole('option')).toHaveCount(4);
  await expect(page.getByLabel('Áudio').locator('option:checked')).toHaveText('Português · Dublado');
  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  await source(page, 'Fonte MP4').getByRole('button').click();
  const video = page.getByLabel('Vídeo: Série com addons · T1E1');
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(1.2);
  // Sair sem pausar também precisa salvar.
  await page.getByRole('link', { name: 'Próximo episódio' }).click();
  await expect(page).toHaveURL(/\/series\/1396\/1\/2$/);
  await expect(source(page, 'Fonte MP4')).toBeVisible();
  expect(requests).toContain('/bom/stream/series/tt0903747:1:1.json');
  expect(requests).toContain('/bom/stream/series/tt0903747:1:2.json');
  await expect.poll(async () => {
    const row = await progressOf(user.email, '1396');
    return row && { mediaType: row.mediaType, season: row.season, episode: row.episode };
  }).toEqual({ mediaType: 'tv', season: 1, episode: 1 });
  expect(errors).toEqual([]);
});

test('tradutor local: avisa o risco, toca torrent e http, e para o envio ao sair', async ({ page, request }) => {
  const { user, errors } = await setup(page, request, ['Bom']);
  const { calls, state } = await mockTranslator(page);
  await page.goto('/account/addons');
  const panel = page.getByRole('region', { name: 'Tradutor local' });
  await expect(panel).toBeVisible();
  expect(calls).toEqual([]);

  state.online = false;
  await panel.getByRole('button', { name: 'Ligar tradutor' }).click();
  await expect(panel).toContainText('seu endereço IP aparece');
  await panel.getByRole('button', { name: 'Entendi, ligar' }).click();
  await expect(panel.getByRole('alert')).toContainText('O tradutor não respondeu');
  state.online = true;
  await panel.getByRole('button', { name: 'Testar conexão' }).click();
  await expect(panel).toContainText('Tradutor funcionando neste computador');

  await page.goto('/watch/550');
  await page.getByRole('button', { name: '▶ Assistir', exact: true }).click();
  // Um addon não pode usar o tradutor para alcançar a rede de casa.
  await expect(source(page, 'Fonte roteador')).toBeVisible();
  await expect(source(page, 'Fonte roteador').getByRole('button')).toHaveCount(0);
  await expect(page.getByText('SuperFlix', { exact: false }).first()).toBeVisible();
  await source(page, 'Fonte torrent').getByRole('button').click();
  const video = page.getByLabel('Vídeo: Filme com addons');
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(2);
  await expect(page.getByText('Só um áudio: Inglês')).toBeVisible();
  const created = calls.find(({ method }) => method === 'POST');
  expect(created?.body).toMatchObject({
    guessFileIdx: {},
    peerSearch: { sources: [`dht:${'a'.repeat(40)}`, 'tracker:udp://rastreador.example.test:1337'] },
  });
  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  await expect.poll(() => calls.map(({ path }) => path)).toContain(`/${'a'.repeat(40)}/remove`);
  await expect.poll(async () => (await progressOf(user.email, '550'))?.timestamp ?? 0).toBeGreaterThanOrEqual(2);

  await source(page, 'Fonte http').getByRole('button').click();
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(1);
  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  await expect.poll(() => calls.some(({ path }) => /^\/hlsv2\/\w+\/destroy$/.test(path))).toBe(true);

  await source(page, 'Fonte magnet').getByRole('button').click();
  await expect(page.getByRole('alert')).toContainText('Ninguém está compartilhando este torrent');
  await expect.poll(() => calls.map(({ path }) => path)).toContain(`/${'b'.repeat(40)}/remove`);
  await page.getByRole('button', { name: 'Escolher outra fonte' }).click();
  // Desistir no meio da busca também encerra o torrent.
  await expect(source(page, 'Fonte sem gente')).toContainText('Só 2 pessoas compartilhando');
  await source(page, 'Fonte sem gente').getByRole('button').click();
  await expect(page.getByText('Preparando o vídeo no tradutor local')).toBeVisible();
  await expect.poll(() => calls.map(({ path }) => path)).toContain(`/${'c'.repeat(40)}/create`);
  expect(calls.map(({ path }) => path)).not.toContain(`/${'c'.repeat(40)}/remove`);
  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  await expect.poll(() => calls.map(({ path }) => path)).toContain(`/${'c'.repeat(40)}/remove`);
  // Link https direto: o tradutor entra só para dar a escolha de áudio, e a fonte toca sem ele.
  await expect(source(page, 'Fonte MP4')).not.toContainText('Pelo tradutor local');
  await source(page, 'Fonte MP4').getByRole('button').click();
  await expect(page.getByLabel('Áudio').getByRole('option')).toHaveCount(4);
  await page.getByRole('button', { name: 'Trocar fonte' }).click();
  state.online = false;
  await source(page, 'Fonte MP4').getByRole('button').click();
  await expect(video).toHaveAttribute('src', /addon\.example\.test\/files\/flower\.mp4$/);
  await playMuted(video);
  await expect.poll(() => currentTime(video)).toBeGreaterThan(1);
  await expect(page.getByLabel('Áudio')).toHaveCount(0);
  expect(errors).toEqual([]);
});
