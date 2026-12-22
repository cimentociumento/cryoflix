import { test, expect } from '@playwright/test';
import { makeTestUser } from '../helpers/testUser';
import { getEmailVerifyToken } from '../helpers/db';
import { chooseFirstProfile, submitLoginForm } from '../helpers/ui';

test('Home mostra as fileiras do perfil e a página Minha lista remove o título', async ({ page, request }) => {
  const user = makeTestUser();
  expect((await request.post('/api/auth/register', { data: user })).status()).toBe(201);
  // Sem SMTP configurado a conta já nasce verificada e não há token pendente.
  const token = await getEmailVerifyToken(user.email).catch(() => null);
  if (token) {
    expect((await request.get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)).ok()).toBeTruthy();
  }

  let myList = [{ mediaType: 'tv', id: 70523, title: 'Dark', posterUrl: null, backdropUrl: null, year: null, voteAverage: null, addedAt: '2026-12-21T10:00:00.000Z' }];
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
      items: [{ mediaType: 'tv', id: 70523, title: 'Dark', posterUrl: null, backdropUrl: null, year: null, voteAverage: null, progress: 0.4, href: '/series/70523/2/2', season: 2, episode: 2 }],
    },
  }));
  await page.route((url) => url.pathname === '/api/recommendations/because-you-watched', (route) => route.fulfill({
    json: {
      groups: [{ seed: { mediaType: 'tv', id: 70523, title: 'Dark' }, items: [{ mediaType: 'tv', id: 90000, title: '1899', posterUrl: null, backdropUrl: null, year: null, voteAverage: null }] }],
    },
  }));

  await page.goto('/account');
  await submitLoginForm(page, user);
  await chooseFirstProfile(page);
  await page.goto('/');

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
