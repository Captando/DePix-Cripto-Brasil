import { Request, Response } from 'express';
import { z } from 'zod';
import { CryptoNetwork } from '@prisma/client';
import { transactionsService } from './transactions.service';
import { asyncHandler } from '../../common/middleware';

const createTransactionSchema = z.object({
  amountBRL: z.number().min(10).max(10000),
  asset: z.enum(['BTC', 'USDT']),
  destinationAddress: z.string().min(10),
  destinationNetwork: z.nativeEnum(CryptoNetwork),
});

const listQuerySchema = z.object({
  page: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 1)),
  limit: z.string().optional().transform((v) => (v ? parseInt(v, 10) : 20)),
});

export const transactionsController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const input = createTransactionSchema.parse(req.body);
    const userId = req.user?.id; // Será definido pelo middleware de auth

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const transaction = await transactionsService.create({
      userId,
      ...input,
    });

    res.status(201).json({
      success: true,
      data: transaction,
    });
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const userId = req.user?.id;

    const transaction = await transactionsService.getById(id, userId);

    res.json({
      success: true,
      data: transaction,
    });
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const { page, limit } = listQuerySchema.parse(req.query);
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const result = await transactionsService.listByUser(userId, page, limit);

    res.json({
      success: true,
      ...result,
    });
  }),
};
