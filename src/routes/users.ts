import { Router, Response } from 'express';
import { sqlite } from '../db';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { requireOwner } from '../middleware/rbac';
import bcrypt from 'bcryptjs';

const router = Router();

// GET /api/users — owner only
router.get('/', authenticateToken, requireOwner, (_req: AuthRequest, res: Response) => {
  const users = sqlite.prepare('SELECT id, name, email, role, is_active, created_at FROM users').all();
  return res.json(users);
});

// POST /api/users — owner only
router.post('/', authenticateToken, requireOwner, async (req: AuthRequest, res: Response) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  }

  const existing = sqlite.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return res.status(400).json({ error: 'Email sudah terdaftar' });

  const hash = await bcrypt.hash(password, 10);
  const result = sqlite.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(name, email, hash, role);
  const user = sqlite.prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(user);
});

// PUT /api/users/:id — owner only
router.put('/:id', authenticateToken, requireOwner, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { name, role, isActive, password } = req.body;

  const existing = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!existing) return res.status(404).json({ error: 'User tidak ditemukan' });

  let passwordHash = existing.password_hash;
  if (password) {
    passwordHash = await bcrypt.hash(password, 10);
  }

  sqlite.prepare(`
    UPDATE users SET name = ?, role = ?, is_active = ?, password_hash = ? WHERE id = ?
  `).run(
    name ?? existing.name,
    role ?? existing.role,
    isActive !== undefined ? (isActive ? 1 : 0) : existing.is_active,
    passwordHash,
    id
  );

  const user = sqlite.prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ?').get(id);
  return res.json(user);
});

export default router;
