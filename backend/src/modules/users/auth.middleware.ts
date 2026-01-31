import { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service';
import { UnauthorizedError } from '../../common/errors';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
      };
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('No token provided');
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = usersService.verifyToken(token);

    req.user = {
      id: payload.userId,
      email: payload.email,
    };

    next();
  } catch (error) {
    throw new UnauthorizedError('Invalid token');
  }
}

export function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = usersService.verifyToken(token);

    req.user = {
      id: payload.userId,
      email: payload.email,
    };
  } catch (error) {
    // Ignore invalid token for optional auth
  }

  next();
}
