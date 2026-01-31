import { Router } from 'express';
import { transactionsController } from './transactions.controller';
import { transactionRateLimiter } from '../../common/middleware';
import { authMiddleware } from '../users/auth.middleware';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

router.post('/', transactionRateLimiter, transactionsController.create);
router.get('/', transactionsController.list);
router.get('/:id', transactionsController.getById);

export { router as transactionsRouter };
