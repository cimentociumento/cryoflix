import { randomUUID } from 'crypto';
import request from 'supertest';
import type { Express } from 'express';
import { container } from '../../../src/shared/container';

export const TEST_PASSWORD = 'TesteSeguro1!';

export async function account(app: Express, name = 'Pessoa de teste') {
  const email = `conta-${randomUUID()}@example.test`;
  const registered = await request(app).post('/api/auth/register').send({ email, password: TEST_PASSWORD, name });
  expect(registered.status).toBe(201);
  const user = await container.userRepository.findByEmail(email);
  const verified = await request(app).get('/api/auth/verify-email').query({ token: user?.emailVerifyToken });
  expect(verified.status).toBe(200);
  const login = await request(app).post('/api/auth/login').send({ email, password: TEST_PASSWORD });
  expect(login.status).toBe(200);
  const token = login.body.accessToken as string;
  const profiles = await request(app).get('/api/profiles').set('Authorization', `Bearer ${token}`);
  expect(profiles.status).toBe(200);
  return { email, userId: user!.id, token, profileId: profiles.body[0].id as string };
}
