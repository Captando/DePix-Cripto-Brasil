import { Request, Response } from 'express';
import { z } from 'zod';
import { quotesService } from './quotes.service';
import { asyncHandler } from '../../common/middleware';

const previewSchema = z.object({
  amountBRL: z.number().min(10, 'Minimum amount is R$ 10').max(10000, 'Maximum amount is R$ 10.000'),
  asset: z.enum(['BTC', 'USDT']),
});

export const quotesController = {
  getCurrentQuotes: asyncHandler(async (req: Request, res: Response) => {
    const quotes = await quotesService.getCurrentQuotes();

    res.json({
      success: true,
      data: quotes,
    });
  }),

  getPreview: asyncHandler(async (req: Request, res: Response) => {
    const { amountBRL, asset } = previewSchema.parse(req.body);

    const preview = await quotesService.calculatePreview(amountBRL, asset);

    res.json({
      success: true,
      data: preview,
    });
  }),
};
