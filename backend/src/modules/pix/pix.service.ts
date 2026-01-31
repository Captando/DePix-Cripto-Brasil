import axios, { AxiosInstance } from 'axios';
import { config } from '../../config';
import { ExternalServiceError } from '../../common/errors';
import { logger } from '../../common/utils/logger';

export interface CreatePixChargeInput {
  transactionId: string;
  amount: number;
  description: string;
  expiresAt: Date;
}

export interface PixChargeResult {
  asaasPaymentId: string;
  pixCode: string;
  qrCodeBase64: string;
}

export interface AsaasWebhookPayload {
  event: string;
  payment: {
    id: string;
    status: string;
    value: number;
    netValue: number;
    dateCreated: string;
    paymentDate?: string;
    clientPaymentDate?: string;
    invoiceUrl?: string;
    bankSlipUrl?: string;
    pixTransaction?: {
      endToEndIdentifier: string;
      finalizationDate: string;
    };
  };
}

export class PixService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: config.ASAAS_API_URL,
      headers: {
        'Content-Type': 'application/json',
        'access_token': config.ASAAS_API_KEY,
      },
    });
  }

  async createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult> {
    const { transactionId, amount, description, expiresAt } = input;

    try {
      // 1. Criar cliente genérico (ou buscar existente)
      // Em produção, associar ao usuário real
      const customerId = await this.getOrCreateCustomer();

      // 2. Criar cobrança PIX
      const dueDate = expiresAt.toISOString().split('T')[0];

      const paymentResponse = await this.api.post('/payments', {
        customer: customerId,
        billingType: 'PIX',
        value: amount,
        dueDate,
        description,
        externalReference: transactionId,
      });

      const paymentId = paymentResponse.data.id;

      // 3. Buscar QR Code PIX
      const pixResponse = await this.api.get(`/payments/${paymentId}/pixQrCode`);

      logger.info('PIX charge created', {
        transactionId,
        paymentId,
        amount,
      });

      return {
        asaasPaymentId: paymentId,
        pixCode: pixResponse.data.payload,
        qrCodeBase64: pixResponse.data.encodedImage,
      };
    } catch (error: any) {
      logger.error('Failed to create PIX charge', {
        error: error.response?.data || error.message,
        transactionId,
      });

      throw new ExternalServiceError(
        'Asaas',
        error.response?.data?.errors?.[0]?.description || 'Failed to create PIX charge'
      );
    }
  }

  async getPaymentStatus(paymentId: string): Promise<string> {
    try {
      const response = await this.api.get(`/payments/${paymentId}`);
      return response.data.status;
    } catch (error: any) {
      logger.error('Failed to get payment status', {
        paymentId,
        error: error.response?.data || error.message,
      });
      throw new ExternalServiceError('Asaas', 'Failed to get payment status');
    }
  }

  async refundPayment(paymentId: string): Promise<void> {
    try {
      await this.api.post(`/payments/${paymentId}/refund`);
      logger.info('Payment refunded', { paymentId });
    } catch (error: any) {
      logger.error('Failed to refund payment', {
        paymentId,
        error: error.response?.data || error.message,
      });
      throw new ExternalServiceError('Asaas', 'Failed to refund payment');
    }
  }

  validateWebhookSignature(payload: string, signature: string): boolean {
    // Asaas usa um token fixo configurado no painel
    // Em produção, validar o access_token do webhook
    if (!config.ASAAS_WEBHOOK_SECRET) {
      return true; // Skip validation in dev
    }

    return signature === config.ASAAS_WEBHOOK_SECRET;
  }

  private async getOrCreateCustomer(): Promise<string> {
    // Em produção, buscar/criar cliente por email do usuário
    // Por enquanto, usar cliente genérico

    try {
      // Tentar buscar cliente existente
      const searchResponse = await this.api.get('/customers', {
        params: { email: 'cliente@cripto.app' },
      });

      if (searchResponse.data.data?.length > 0) {
        return searchResponse.data.data[0].id;
      }

      // Criar novo cliente
      const createResponse = await this.api.post('/customers', {
        name: 'Cliente Cripto',
        email: 'cliente@cripto.app',
        cpfCnpj: '00000000000', // Em produção, usar CPF real
      });

      return createResponse.data.id;
    } catch (error: any) {
      logger.error('Failed to get/create customer', {
        error: error.response?.data || error.message,
      });
      throw new ExternalServiceError('Asaas', 'Failed to setup customer');
    }
  }
}

export const pixService = new PixService();
