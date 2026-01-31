import { Job } from 'bull';
import { TransactionStatus, CryptoNetwork } from '@prisma/client';
import { prisma } from '../../config/database';
import { lightningService } from '../../modules/lightning';
import { usdtService } from '../../modules/usdt';
import { quotesService } from '../../modules/quotes';
import { transactionsService } from '../../modules/transactions';
import { logger } from '../../common/utils/logger';

interface CryptoJobData {
  transactionId: string;
}

export async function processCryptoSend(job: Job<CryptoJobData>): Promise<void> {
  const { transactionId } = job.data;

  logger.info('Processing crypto send', { transactionId, jobId: job.id });

  // Get transaction
  const transaction = await prisma.transaction.findUnique({
    where: { id: transactionId },
  });

  if (!transaction) {
    logger.error('Transaction not found', { transactionId });
    throw new Error('Transaction not found');
  }

  // Verify status
  if (transaction.status !== TransactionStatus.PIX_RECEIVED) {
    logger.warn('Transaction not in PIX_RECEIVED status', {
      transactionId,
      status: transaction.status,
    });
    return;
  }

  // Update status to processing
  await transactionsService.updateStatus(transactionId, TransactionStatus.PROCESSING);

  try {
    let result: { success: boolean; txId?: string; error?: string };

    if (transaction.destinationNetwork === CryptoNetwork.LIGHTNING) {
      // Send via Lightning
      result = await lightningService.payInvoice(transaction.destinationAddress);
    } else {
      // Send USDT
      result = await usdtService.transfer(
        transaction.destinationAddress,
        Number(transaction.amountCrypto),
        transaction.destinationNetwork
      );
    }

    if (result.success) {
      await transactionsService.updateStatus(
        transactionId,
        TransactionStatus.COMPLETED,
        result.txId
      );

      logger.info('Crypto send completed', {
        transactionId,
        txId: result.txId,
      });
    } else {
      throw new Error(result.error || 'Unknown error');
    }
  } catch (error: any) {
    logger.error('Crypto send failed', {
      transactionId,
      error: error.message,
    });

    await transactionsService.updateStatus(transactionId, TransactionStatus.FAILED);

    // Re-throw to trigger retry
    throw error;
  }
}
