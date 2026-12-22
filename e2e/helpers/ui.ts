import { Page, expect } from '@playwright/test';
import type { TestUser } from './testUser';

// O header também tem um botão "Entrar" para visitantes; as abas do formulário
// ficam num grupo próprio ("Modo de acesso"), então o seletor nunca colide.
const loginFormToggle = (page: Page) => page.getByRole('group', { name: 'Modo de acesso' });

export async function switchToRegisterMode(page: Page): Promise<void> {
  await loginFormToggle(page).getByRole('button', { name: 'Criar conta' }).click();
}

export async function switchToLoginMode(page: Page): Promise<void> {
  await loginFormToggle(page).getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function submitRegisterForm(page: Page, user: TestUser): Promise<void> {
  await switchToRegisterMode(page);
  await page.getByLabel('Nome').fill(user.name);
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.locator('button[type="submit"]').click();
}

export async function submitLoginForm(
  page: Page,
  user: Pick<TestUser, 'email' | 'password'>,
): Promise<void> {
  await page.getByLabel('E-mail').fill(user.email);
  await page.getByLabel('Senha').fill(user.password);
  await page.locator('button[type="submit"]').click();
}

export async function expectFormError(page: Page, text: string): Promise<void> {
  await expect(page.getByRole('alert').filter({ hasText: text })).toBeVisible();
}

// Com perfil ativo, o cabeçalho mostra o menu do avatar. O perfil padrão leva o
// nome da pessoa, então passar `name` confere quem está logado.
export async function expectSignedIn(page: Page, name?: string): Promise<void> {
  const menu = name
    ? page.getByLabel(`Perfil ${name}, abrir menu`, { exact: true })
    : page.getByLabel(/^Perfil .+, abrir menu$/);
  await expect(menu).toBeVisible();
}

// Após login, RequireProfile leva a /profiles; escolher o primeiro perfil
// devolve a pessoa à página de onde veio.
export async function chooseFirstProfile(page: Page): Promise<void> {
  await expect(page).toHaveURL(/\/profiles$/);
  await page.getByRole('button', { name: /^Entrar como / }).first().click();
  await expect(page).not.toHaveURL(/\/profiles/);
}

// "Sair" fica dentro do menu do avatar (ProfileMenu), que começa fechado.
export async function logoutFromProfileMenu(page: Page): Promise<void> {
  await page.getByLabel(/^Perfil .+, abrir menu$/).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
}
