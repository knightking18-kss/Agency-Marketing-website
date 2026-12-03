import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, randomToken, sha256, safeEqual } from '../src/lib/crypto.ts';

describe('password hashing (scrypt)', () => {
  it('hashes and verifies', async () => {
    const h = await hashPassword('correct horse battery staple');
    expect(h.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('correct horse battery staple', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
  });
  it('produces unique salts', async () => {
    const a = await hashPassword('x');
    const b = await hashPassword('x');
    expect(a).not.toBe(b);
  });
  it('never throws on malformed hash', async () => {
    expect(await verifyPassword('x', 'garbage')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$1$1$1$!!!$!!!')).toBe(false);
  });
  it('normalizes unicode', async () => {
    const h = await hashPassword('é');
    expect(await verifyPassword('é'.normalize('NFD'), h)).toBe(true);
  });
});

describe('tokens', () => {
  it('randomToken is unique + url-safe', () => {
    const a = randomToken(16);
    const b = randomToken(16);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('sha256 stable', () => {
    expect(sha256('x')).toBe(sha256('x'));
    expect(sha256('x')).not.toBe(sha256('y'));
  });
  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('a', 'aa')).toBe(false);
  });
});
