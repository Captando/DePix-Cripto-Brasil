import { Request, Response } from 'express';
import { TransactionStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { pixService, AsaasWebhookPayload } from './pix.service';
import { cryptoQueue } from '../../jobs/queues';
import { asyncHandler } from '../../common/middleware';
import { logger } from '../../common/utils/logger';

export const pixWebhook = {
  handleAsaasWebhook: asyncHandler(async (req: Request, res: Response) => {
    const signature = req.headers['asaas-access-token'] as string;
    const payload: AsaasWebhookPayload = req.body;

    // Validate signature
    if (!pixService.validateWebhookSignature(JSON.stringify(req.body), signature)) {
      logger.warn('Invalid webhook signature');
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    logger.info('Asaas webhook received', {
      event: payload.event,
      paymentId: payload.payment?.id,
      status: payload.payment?.status,
    });

    // Only process payment confirmations
    if (payload.event !== 'PAYMENT_RECEIVED' && payload.event !== 'PAYMENT_CONFIRMED') {
      res.json({ received: true });
      return;
    }

    const asaasPaymentId = payload.payment.id;

    // Find payment intent
    const paymentIntent = await prisma.paymentIntent.findUnique({
      where: { asaasPaymentId },
      include: { transaction: true },
    });

    if (!paymentIntent) {
      logger.warn('Payment intent not found', { asaasPaymentId });
      res.json({ received: true });
      return;
    }

    // Skip if already processed
    if (paymentIntent.status === PaymentStatus.CONFIRMED) {
      logger.info('Payment already confirmed', { asaasPaymentId });
      res.json({ received: true });
      return;
    }

    const transaction = paymentIntent.transaction;

    // Check if transaction is still valid
    if (transaction.status !== TransactionStatus.PENDING) {
      logger.warn('Transaction not in pending status', {
        transactionId: transaction.id,
        status: transaction.status,
      });
      res.json({ received: true });
      return;
    }

    // Update payment intent
    await prisma.paymentIntent.update({
      where: { id: paymentIntent.id },
      data: {
        status: PaymentStatus.CONFIRMED,
        confirmedAt: new Date(),
      },
    });

    // Update transaction status
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { status: TransactionStatus.PIX_RECEIVED },
    });

    logger.info('PIX payment confirmed', {
      transactionId: transaction.id,
      amount: Number(transaction.amountBRL),
    });

    // Add to crypto processing queue
    await cryptoQueue.add('send-crypto', {
      transactionId: transaction.id,
    }, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });

    res.json({ received: true, transactionId: transaction.id });
  }),
};
