import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService } from '../src/services/authService.ts';
import { makeDb, seedAdmin } from './helpers.ts';
import type { Database } from '../src/db/types.ts';

let db: Database;
let svc: AuthService;

beforeEach(async () => {
  db = await makeDb();
  svc = new AuthService(db);
});

describe('AuthService', () => {
  it('rejects unknown user and wrong password with same error', async () => {
    await seedAdmin(db);
    await expect(svc.login('nobody@example.com', 'x', {})).rejects.toMatchObject({ status: 401 });
    await expect(svc.login('admin@example.com', 'wrong', {})).rejects.toMatchObject({
      status: 401,
      message: 'Invalid email or password',
    });
  });

  it('rejects disabled users', async () => {
    await seedAdmin(db);
    await db.run('UPDATE users SET disabled = 1 WHERE email = ?', ['admin@example.com']);
    await expect(svc.login('admin@example.com', 'Password123!abcd', {})).rejects.toMatchObject({ status: 401 });
  });

  it('login creates session; authenticate resolves; logout revokes', async () => {
    await seedAdmin(db);
    const res = await svc.login('admin@example.com', 'Password123!abcd', { userAgent: 'test' });
    expect(res.user.role).toBe('admin');
    expect(res.sessionToken).toBeTruthy();
    expect(res.csrfToken).toBeTruthy();
    expect((res.user as unknown as { passwordHash?: string }).passwordHash).toBeUndefined();

    const auth = await svc.authenticate(res.sessionToken);
    expect(auth?.user.email).toBe('admin@example.com');
    expect(auth?.session.csrfToken).toBe(res.csrfToken);

    await svc.logout(res.sessionToken);
    expect(await svc.authenticate(res.sessionToken)).toBeUndefined();
  });

  it('session token is stored hashed, not raw', async () => {
    await seedAdmin(db);
    const res = await svc.login('admin@example.com', 'Password123!abcd', {});
    const rows = await db.query<{ id: string }>('SELECT id FROM sessions');
    expect(rows[0]!.id).not.toBe(res.sessionToken);
    expect(rows[0]!.id).toHaveLength(64); // sha256 hex
  });

  it('changePassword verifies current and invalidates other sessions', async () => {
    await seedAdmin(db);
    const a = await svc.login('admin@example.com', 'Password123!abcd', {});
    const b = await svc.login('admin@example.com', 'Password123!abcd', {});
    await expect(svc.changePassword(a.user.id, 'wrong', 'AnotherPassword123!')).rejects.toMatchObject({ status: 401 });
    await svc.changePassword(a.user.id, 'Password123!abcd', 'AnotherPassword123!');
    expect(await svc.authenticate(a.sessionToken)).toBeUndefined();
    expect(await svc.authenticate(b.sessionToken)).toBeUndefined();
    // new password works
    const c = await svc.login('admin@example.com', 'AnotherPassword123!', {});
    expect(c.user.email).toBe('admin@example.com');
  });

  it('createUser enforces unique email + lowercase', async () => {
    await svc.createUser({ email: 'New@Example.com', name: 'N', password: 'Password123!abcd', role: 'editor' });
    await expect(
      svc.createUser({ email: 'new@example.com', name: 'N', password: 'Password123!abcd', role: 'editor' }),
    ).rejects.toMatchObject({ status: 409 });
  });
});
