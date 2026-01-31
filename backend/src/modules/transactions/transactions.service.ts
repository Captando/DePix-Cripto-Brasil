import { Prisma, TransactionStatus, TransactionType, CryptoNetwork } from '@prisma/client';
import { prisma } from '../../config/database';
import { config } from '../../config';
import { quotesService, ConversionPreview } from '../quotes';
import { pixService } from '../pix';
import { NotFoundError, ValidationError, LimitExceededError, TransactionExpiredError } from '../../common/errors';
import { logger } from '../../common/utils/logger';

export interface CreateTransactionInput {
  userId: string;
  amountBRL: number;
  asset: 'BTC' | 'USDT';
  destinationAddress: string;
  destinationNetwork: CryptoNetwork;
}

export interface TransactionWithPayment {
  id: string;
  status: TransactionStatus;
  amountBRL: number;
  amountCrypto: number;
  cryptoAsset: string;
  destinationAddress: string;
  destinationNetwork: CryptoNetwork;
  quotedRate: number;
  expiresAt: Date;
  createdAt: Date;
  pixCode?: string;
  qrCodeBase64?: string;
}

export class TransactionsService {
  async create(input: CreateTransactionInput): Promise<TransactionWithPayment> {
    const { userId, amountBRL, asset, destinationAddress, destinationNetwork } = input;

    // Validar destino
    this.validateDestination(destinationAddress, destinationNetwork, asset);

    // Verificar limites do usuário
    await this.checkUserLimits(userId, amountBRL);

    // Calcular preview/cotação
    const preview = await quotesService.calculatePreview(amountBRL, asset);

    // Definir tipo de transação
    const type = asset === 'BTC' ? TransactionType.PIX_TO_BTC : TransactionType.PIX_TO_USDT;

    // Calcular expiração
    const expiresAt = new Date(Date.now() + config.PIX_EXPIRATION_MINUTES * 60 * 1000);

    // Criar transação no banco
    const transaction = await prisma.transaction.create({
      data: {
        userId,
        type,
        status: TransactionStatus.PENDING,
        amountBRL: new Prisma.Decimal(amountBRL),
        amountCrypto: new Prisma.Decimal(preview.amountCrypto),
        cryptoAsset: asset,
        destinationAddress,
        destinationNetwork,
        quotedRate: new Prisma.Decimal(preview.rateWithSpread),
        fee: new Prisma.Decimal(preview.fee),
        spreadPercent: new Prisma.Decimal(preview.spread),
        expiresAt,
      },
    });

    // Travar cotação
    await quotesService.lockQuote(transaction.id, preview);

    // Criar cobrança PIX via Asaas
    const pixPayment = await pixService.createPixCharge({
      transactionId: transaction.id,
      amount: amountBRL,
      description: `Conversão para ${asset}`,
      expiresAt,
    });

    // Atualizar transação com ID do pagamento
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { pixPaymentId: pixPayment.asaasPaymentId },
    });

    // Criar PaymentIntent
    await prisma.paymentIntent.create({
      data: {
        transactionId: transaction.id,
        pixCode: pixPayment.pixCode,
        qrCodeBase64: pixPayment.qrCodeBase64,
        amount: new Prisma.Decimal(amountBRL),
        asaasPaymentId: pixPayment.asaasPaymentId,
        expiresAt,
      },
    });

    logger.info('Transaction created', {
      transactionId: transaction.id,
      userId,
      amountBRL,
      asset,
    });

    return {
      id: transaction.id,
      status: transaction.status,
      amountBRL,
      amountCrypto: preview.amountCrypto,
      cryptoAsset: asset,
      destinationAddress,
      destinationNetwork,
      quotedRate: preview.rateWithSpread,
      expiresAt,
      createdAt: transaction.createdAt,
      pixCode: pixPayment.pixCode,
      qrCodeBase64: pixPayment.qrCodeBase64,
    };
  }

  async getById(id: string, userId?: string): Promise<TransactionWithPayment> {
    const where: Prisma.TransactionWhereInput = { id };
    if (userId) {
      where.userId = userId;
    }

    const transaction = await prisma.transaction.findFirst({
      where,
      include: {
        paymentIntent: true,
      },
    });

    if (!transaction) {
      throw new NotFoundError('Transaction');
    }

    return {
      id: transaction.id,
      status: transaction.status,
      amountBRL: Number(transaction.amountBRL),
      amountCrypto: Number(transaction.amountCrypto),
      cryptoAsset: transaction.cryptoAsset,
      destinationAddress: transaction.destinationAddress,
      destinationNetwork: transaction.destinationNetwork,
      quotedRate: Number(transaction.quotedRate),
      expiresAt: transaction.expiresAt,
      createdAt: transaction.createdAt,
      pixCode: transaction.paymentIntent?.pixCode,
      qrCodeBase64: transaction.paymentIntent?.qrCodeBase64 || undefined,
    };
  }

  async listByUser(userId: string, page: number = 1, limit: number = 20) {
    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.transaction.count({ where: { userId } }),
    ]);

    return {
      transactions: transactions.map((t) => ({
        id: t.id,
        status: t.status,
        type: t.type,
        amountBRL: Number(t.amountBRL),
        amountCrypto: Number(t.amountCrypto),
        cryptoAsset: t.cryptoAsset,
        createdAt: t.createdAt,
        completedAt: t.completedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async updateStatus(
    transactionId: string,
    status: TransactionStatus,
    cryptoTxId?: string
  ): Promise<void> {
    const data: Prisma.TransactionUpdateInput = { status };

    if (status === TransactionStatus.COMPLETED) {
      data.completedAt = new Date();
    }

    if (cryptoTxId) {
      data.cryptoTxId = cryptoTxId;
    }

    await prisma.transaction.update({
      where: { id: transactionId },
      data,
    });

    logger.info('Transaction status updated', { transactionId, status });
  }

  async markExpired(): Promise<number> {
    const result = await prisma.transaction.updateMany({
      where: {
        status: TransactionStatus.PENDING,
        expiresAt: { lt: new Date() },
      },
      data: {
        status: TransactionStatus.EXPIRED,
      },
    });

    if (result.count > 0) {
      logger.info(`Marked ${result.count} transactions as expired`);
    }

    return result.count;
  }

  private validateDestination(
    address: string,
    network: CryptoNetwork,
    asset: 'BTC' | 'USDT'
  ): void {
    // Lightning invoice
    if (network === CryptoNetwork.LIGHTNING) {
      if (asset !== 'BTC') {
        throw new ValidationError('Lightning is only available for BTC');
      }
      if (!address.toLowerCase().startsWith('ln')) {
        throw new ValidationError('Invalid Lightning invoice');
      }
      return;
    }

    // USDT addresses
    if (asset === 'USDT') {
      const validNetworks = [CryptoNetwork.TRC20, CryptoNetwork.ERC20, CryptoNetwork.BEP20, CryptoNetwork.POLYGON];
      if (!validNetworks.includes(network)) {
        throw new ValidationError('Invalid network for USDT');
      }

      // Basic address validation
      if (network === CryptoNetwork.TRC20 && !address.startsWith('T')) {
        throw new ValidationError('Invalid TRC20 address');
      }
      if ([CryptoNetwork.ERC20, CryptoNetwork.BEP20, CryptoNetwork.POLYGON].includes(network)) {
        if (!address.startsWith('0x') || address.length !== 42) {
          throw new ValidationError('Invalid EVM address');
        }
      }
    }
  }

  private async checkUserLimits(userId: string, amountBRL: number): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundError('User');
    }

    // Check daily limit
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyTotal = await prisma.transaction.aggregate({
      where: {
        userId,
        createdAt: { gte: today },
        status: { notIn: [TransactionStatus.EXPIRED, TransactionStatus.FAILED] },
      },
      _sum: { amountBRL: true },
    });

    const dailyUsed = Number(dailyTotal._sum.amountBRL || 0);
    if (dailyUsed + amountBRL > Number(user.dailyLimit)) {
      throw new LimitExceededError('daily');
    }

    // Check monthly limit
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const monthlyTotal = await prisma.transaction.aggregate({
      where: {
        userId,
        createdAt: { gte: monthStart },
        status: { notIn: [TransactionStatus.EXPIRED, TransactionStatus.FAILED] },
      },
      _sum: { amountBRL: true },
    });

    const monthlyUsed = Number(monthlyTotal._sum.amountBRL || 0);
    if (monthlyUsed + amountBRL > Number(user.monthlyLimit)) {
      throw new LimitExceededError('monthly');
    }
  }
}

export const transactionsService = new TransactionsService();
