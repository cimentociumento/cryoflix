import { expect, type APIRequestContext } from '@playwright/test';

// Rotas do player exigem X-Profile-Id: usa o primeiro perfil da conta.
export async function profileHeaders(
  request: APIRequestContext,
  token: string,
): Promise<Record<string, string>> {
  const response = await request.get('/api/profiles', { headers: { Authorization: `Bearer ${token}` } });
  expect(response.status()).toBe(200);
  const profiles = (await response.json()) as Array<{ id: string }>;
  expect(profiles.length).toBeGreaterThan(0);
  return { Authorization: `Bearer ${token}`, 'X-Profile-Id': profiles[0].id };
}
