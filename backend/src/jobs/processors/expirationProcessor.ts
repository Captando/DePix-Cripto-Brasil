import { Job } from 'bull';
import { transactionsService } from '../../modules/transactions';
import { logger } from '../../common/utils/logger';

export async function processExpirationCheck(job: Job): Promise<void> {
  logger.debug('Running expiration check');

  const count = await transactionsService.markExpired();

  if (count > 0) {
    logger.info(`Marked ${count} transactions as expired`);
  }
}
