import type { Request, Response } from 'express';
import { UserRepo } from '../repositories/userRepo.ts';
import { SessionRepo } from '../repositories/sessionRepo.ts';
import { AuthService } from '../services/authService.ts';
import { param } from '../middleware/validate.ts';
import { AppError } from '../lib/httpError.ts';
import { hashPassword } from '../lib/crypto.ts';

function users(req: Request) {
  return new UserRepo(req.app.locals.db);
}
function sessions(req: Request) {
  return new SessionRepo(req.app.locals.db);
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  res.json({ success: true, data: await users(req).list() });
}

export async function createUser(req: Request, res: Response): Promise<void> {
  const { email, name, password, role } = req.body as {
    email: string;
    name: string;
    password: string;
    role: 'admin' | 'editor';
  };
  const user = await new AuthService(req.app.locals.db).createUser({ email, name, password, role });
  res.status(201).json({ success: true, data: user });
}

export async function updateUser(req: Request, res: Response): Promise<void> {
  const id = param(req, 'id');
  const patch = req.body as { name?: string; role?: 'admin' | 'editor'; disabled?: boolean; password?: string };
  const target = await users(req).findById(id);
  if (!target) throw AppError.notFound('User not found');

  // Prevent removing/disabling the last admin.
  if ((patch.role === 'editor' && target.role === 'admin') || patch.disabled === true) {
    await assertNotLastAdmin(users(req), id);
  }

  const update: Parameters<UserRepo['update']>[1] = {};
  if (patch.name !== undefined) update.name = patch.name;
  if (patch.role !== undefined) update.role = patch.role;
  if (patch.disabled !== undefined) update.disabled = patch.disabled;
  if (patch.password !== undefined) update.passwordHash = await hashPassword(patch.password);

  const updated = await users(req).update(id, update);
  if (patch.password !== undefined || patch.disabled === true || patch.role !== undefined) {
    await sessions(req).deleteForUser(id); // invalidate sessions on privilege/credential change
  }
  res.json({ success: true, data: updated });
}

export async function deleteUser(req: Request, res: Response): Promise<void> {
  const id = param(req, 'id');
  if (req.auth?.user.id === id) throw AppError.badRequest('You cannot delete your own account');
  const target = await users(req).findById(id);
  if (!target) throw AppError.notFound('User not found');
  if (target.role === 'admin') await assertNotLastAdmin(users(req), id);
  await users(req).delete(id);
  res.json({ success: true, data: null });
}

async function assertNotLastAdmin(repo: UserRepo, excludingId: string): Promise<void> {
  const all = await repo.list();
  const admins = all.filter((u) => u.role === 'admin' && !u.disabled && u.id !== excludingId);
  if (admins.length === 0) throw AppError.conflict('Cannot remove or disable the last admin');
}
