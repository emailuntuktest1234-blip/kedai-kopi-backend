import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';

export function requireOwner(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Akses ditolak. Hanya owner yang diizinkan.' });
  }
  next();
}

export function requireStaff(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Autentikasi diperlukan' });
  }
  next();
}
