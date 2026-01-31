import { Router } from 'express';
import { quotesController } from './quotes.controller';
import { apiRateLimiter } from '../../common/middleware';

const router = Router();

router.get('/current', apiRateLimiter, quotesController.getCurrentQuotes);
router.post('/preview', apiRateLimiter, quotesController.getPreview);

export { router as quotesRouter };
