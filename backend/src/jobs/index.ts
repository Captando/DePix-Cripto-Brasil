import { cryptoQueue, expirationQueue } from './queues';
import { processCryptoSend } from './processors/cryptoProcessor';
import { processExpirationCheck } from './processors/expirationProcessor';
import { logger } from '../common/utils/logger';

export async function startWorkers(): Promise<void> {
  // Crypto processing worker
  cryptoQueue.process('send-crypto', 5, processCryptoSend);
  logger.info('Crypto processing worker started');

  // Expiration checker worker
  expirationQueue.process('check-expired', processExpirationCheck);

  // Schedule expiration check every minute
  await expirationQueue.add(
    'check-expired',
    {},
    {
      repeat: {
        every: 60000, // Every minute
      },
    }
  );

  logger.info('Expiration checker worker started');
}

export { cryptoQueue, expirationQueue } from './queues';
