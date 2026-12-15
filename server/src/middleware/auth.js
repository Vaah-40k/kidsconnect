import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

export async function auth(req, res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ message: 'Необходима авторизация' });
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_change_me');
    const user = await User.findByPk(payload.id);
    if (!user) return res.status(401).json({ message: 'Пользователь не найден' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Недействительный токен' });
  }
}

// Reads a valid session when supplied, while keeping public endpoints public.
export async function optionalAuth(req, _res, next) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (token) {
      const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_change_me');
      const user = await User.findByPk(payload.id);
      if (user) req.user = user;
    }
  } catch {
    // An invalid or expired token must not make a public catalogue unavailable.
  }
  next();
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Недостаточно прав' });
  next();
}
