import { Router } from 'express';
import { pixWebhook } from './pix.webhook';

const router = Router();

// Asaas webhook - no auth required (uses signature validation)
router.post('/webhook/asaas', pixWebhook.handleAsaasWebhook);

export { router as pixRouter };
