import {
  type NextFunction,
  type Request,
  type Response,
  Router,
} from 'express';
import mongoose from 'mongoose';

import { deleteAccount, login, register } from '../controllers/authController';
import { verifyAccessToken } from '../services/authService';

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication token required.',
    });
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    if (!mongoose.isValidObjectId(payload.sub)) {
      res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
      return;
    }

    req.userId = payload.sub;
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }
}

const router = Router();

// POST /api/auth/register
router.post('/register', register);

// POST /api/auth/login
router.post('/login', login);

// DELETE /api/auth/account
router.delete('/account', authenticate, deleteAccount);

export default router;
