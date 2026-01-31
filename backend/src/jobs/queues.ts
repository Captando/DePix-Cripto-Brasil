import Queue from 'bull';
import { config } from '../config';

export const cryptoQueue = new Queue('crypto-processing', config.REDIS_URL, {
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
  },
});

export const expirationQueue = new Queue('expiration-checker', config.REDIS_URL, {
  defaultJobOptions: {
    removeOnComplete: true,
    removeOnFail: 10,
  },
});

// Queue event handlers
cryptoQueue.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed:`, err);
});

cryptoQueue.on('completed', (job) => {
  console.log(`Job ${job.id} completed`);
});
