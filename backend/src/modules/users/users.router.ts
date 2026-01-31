import { Router } from 'express';
import { usersController } from './users.controller';
import { authMiddleware } from './auth.middleware';
import { authRateLimiter } from '../../common/middleware';

const router = Router();

router.post('/register', authRateLimiter, usersController.register);
router.post('/login', authRateLimiter, usersController.login);
router.get('/profile', authMiddleware, usersController.getProfile);

export { router as usersRouter };
