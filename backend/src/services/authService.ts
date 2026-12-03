import type { Database } from '../db/types.ts';
import type { Session, User } from '../models/index.ts';
import { UserRepo } from '../repositories/userRepo.ts';
import { SessionRepo } from '../repositories/sessionRepo.ts';
import { hashPassword, verifyPassword, randomToken, sha256, uuid } from '../lib/crypto.ts';
import { AppError } from '../lib/httpError.ts';
import { env } from '../config/env.ts';

export interface AuthResult {
  user: User;
  /** raw session token to put in the httpOnly cookie (never returned in body) */
  sessionToken: string;
  /** raw CSRF token to put in a readable cookie + return to client */
  csrfToken: string;
  session: Session;
}

export class AuthService {
  private readonly users: UserRepo;
  private readonly sessions: SessionRepo;
  private readonly db: Database;

  constructor(db: Database) {
    this.db = db;
    this.users = new UserRepo(db);
    this.sessions = new SessionRepo(db);
  }

  async login(
    email: string,
    password: string,
    meta: { userAgent?: string | null; ip?: string | null },
  ): Promise<AuthResult> {
    const user = await this.users.findByEmailWithSecret(email.trim().toLowerCase());
    // Always run verify to reduce user-enumeration timing signal.
    const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, DUMMY_HASH);
    if (!user || !ok || user.disabled) {
      throw AppError.unauthenticated('Invalid email or password');
    }

    const sessionToken = randomToken(32);
    const csrfToken = randomToken(24);
    const sessionId = sha256(sessionToken);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_DAYS * 86_400_000).toISOString();

    await this.sessions.create({
      id: sessionId,
      userId: user.id,
      csrfToken,
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    });
    await this.users.touchLastLogin(user.id);

    const session = (await this.sessions.findValid(sessionId))!;
    const { passwordHash: _omit, ...safeUser } = user;
    return { user: safeUser, sessionToken, csrfToken, session };
  }

  async logout(sessionToken: string | undefined): Promise<void> {
    if (!sessionToken) return;
    await this.sessions.delete(sha256(sessionToken));
  }

  /** Resolve a raw session token to { user, session }. */
  async authenticate(sessionToken: string | undefined): Promise<{ user: User; session: Session } | undefined> {
    if (!sessionToken) return undefined;
    const session = await this.sessions.findValid(sha256(sessionToken));
    if (!session) return undefined;
    const user = await this.users.findById(session.userId);
    if (!user || user.disabled) return undefined;
    // sliding refresh of last_seen
    await this.sessions.touch(session.id).catch(() => {});
    return { user, session };
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.db.get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', [userId]);
    if (!user) throw AppError.notFound('User not found');
    const ok = await verifyPassword(currentPassword, user.password_hash);
    if (!ok) throw AppError.unauthenticated('Current password is incorrect');
    const passwordHash = await hashPassword(newPassword);
    await this.users.update(userId, { passwordHash });
    // invalidate other sessions
    await this.sessions.deleteForUser(userId);
  }

  async createUser(input: { email: string; name: string; password: string; role: User['role'] }): Promise<User> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmailWithSecret(email);
    if (existing) throw AppError.conflict('A user with that email already exists');
    const passwordHash = await hashPassword(input.password);
    return this.users.create({ email, name: input.name, passwordHash, role: input.role });
  }
}

// Precomputed scrypt hash of a random string, to equalize timing when user is missing.
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

export { uuid };
