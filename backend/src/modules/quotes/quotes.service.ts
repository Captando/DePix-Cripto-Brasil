import { config } from '../../config';
import { redis } from '../../config/redis';
import { logger } from '../../common/utils/logger';

export interface Quote {
  pair: string;
  buyRate: number;
  sellRate: number;
  source: string;
  timestamp: number;
  expiresAt: number;
}

export interface ConversionPreview {
  amountBRL: number;
  amountCrypto: number;
  asset: string;
  rate: number;
  rateWithSpread: number;
  spread: number;
  fee: number;
  total: number;
  expiresAt: number;
}

// Mock rates (em produção, buscar de APIs reais)
const MOCK_RATES = {
  BTC_BRL: 350000, // R$ 350.000 por BTC
  USDT_BRL: 5.10,  // R$ 5,10 por USDT
};

const QUOTE_CACHE_KEY = 'quotes:current';
const QUOTE_TTL = config.QUOTE_TTL_SECONDS;

export class QuotesService {
  async getCurrentQuotes(): Promise<Record<string, Quote>> {
    // Try cache first
    const cached = await redis.get(QUOTE_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }

    // Generate new quotes
    const quotes = await this.fetchQuotes();

    // Cache
    await redis.setex(QUOTE_CACHE_KEY, 30, JSON.stringify(quotes));

    return quotes;
  }

  async getQuote(pair: string): Promise<Quote | null> {
    const quotes = await this.getCurrentQuotes();
    return quotes[pair] || null;
  }

  async calculatePreview(
    amountBRL: number,
    asset: 'BTC' | 'USDT'
  ): Promise<ConversionPreview> {
    const pair = `${asset}_BRL`;
    const quote = await this.getQuote(pair);

    if (!quote) {
      throw new Error(`Quote not available for ${pair}`);
    }

    const spreadPercent = config.SPREAD_PERCENT;
    const spread = quote.sellRate * (spreadPercent / 100);
    const rateWithSpread = quote.sellRate + spread;

    // Fee fixo de R$ 2 para simplificar
    const fee = 2;
    const amountAfterFee = amountBRL - fee;

    const amountCrypto = amountAfterFee / rateWithSpread;

    const expiresAt = Date.now() + QUOTE_TTL * 1000;

    return {
      amountBRL,
      amountCrypto: Number(amountCrypto.toFixed(8)),
      asset,
      rate: quote.sellRate,
      rateWithSpread: Number(rateWithSpread.toFixed(2)),
      spread: spreadPercent,
      fee,
      total: amountBRL,
      expiresAt,
    };
  }

  private async fetchQuotes(): Promise<Record<string, Quote>> {
    // Em produção, integrar com APIs de cotação reais
    // Por enquanto, usar mock com pequena variação
    const now = Date.now();
    const expiresAt = now + QUOTE_TTL * 1000;

    const quotes: Record<string, Quote> = {};

    for (const [pair, baseRate] of Object.entries(MOCK_RATES)) {
      // Adiciona variação aleatória de até 0.5%
      const variation = 1 + (Math.random() - 0.5) * 0.01;
      const rate = baseRate * variation;

      quotes[pair] = {
        pair,
        buyRate: Number((rate * 0.99).toFixed(8)), // 1% spread para compra
        sellRate: Number(rate.toFixed(8)),
        source: 'mock',
        timestamp: now,
        expiresAt,
      };
    }

    logger.debug('Fetched quotes:', quotes);

    return quotes;
  }

  async lockQuote(
    transactionId: string,
    preview: ConversionPreview
  ): Promise<void> {
    const key = `quote:locked:${transactionId}`;
    await redis.setex(key, QUOTE_TTL, JSON.stringify(preview));
  }

  async getLockedQuote(transactionId: string): Promise<ConversionPreview | null> {
    const key = `quote:locked:${transactionId}`;
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  }
}

export const quotesService = new QuotesService();
