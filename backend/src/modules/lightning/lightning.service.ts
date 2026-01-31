import axios, { AxiosInstance } from 'axios';
import { config } from '../../config';
import { ExternalServiceError } from '../../common/errors';
import { logger } from '../../common/utils/logger';

export interface LightningPaymentResult {
  success: boolean;
  txId?: string;
  error?: string;
}

export interface DecodedInvoice {
  amount: number; // satoshis
  description: string;
  expiry: number;
  paymentHash: string;
}

export class LightningService {
  private api: AxiosInstance | null = null;
  private useMock: boolean;

  constructor() {
    this.useMock = !config.OPENNODE_API_KEY;

    if (!this.useMock) {
      this.api = axios.create({
        baseURL: config.OPENNODE_API_URL,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': config.OPENNODE_API_KEY,
        },
      });
    }
  }

  async decodeInvoice(invoice: string): Promise<DecodedInvoice> {
    if (this.useMock) {
      return this.mockDecodeInvoice(invoice);
    }

    try {
      const response = await this.api!.post('/decode', { bolt11: invoice });

      return {
        amount: response.data.data.satoshis,
        description: response.data.data.description || '',
        expiry: response.data.data.expiry,
        paymentHash: response.data.data.payment_hash,
      };
    } catch (error: any) {
      logger.error('Failed to decode Lightning invoice', {
        error: error.response?.data || error.message,
      });
      throw new ExternalServiceError('OpenNode', 'Failed to decode invoice');
    }
  }

  async payInvoice(invoice: string): Promise<LightningPaymentResult> {
    if (this.useMock) {
      return this.mockPayInvoice(invoice);
    }

    try {
      const response = await this.api!.post('/withdrawals', {
        type: 'ln',
        address: invoice,
      });

      const data = response.data.data;

      if (data.status === 'paid' || data.status === 'pending') {
        logger.info('Lightning payment sent', {
          withdrawalId: data.id,
          status: data.status,
        });

        return {
          success: true,
          txId: data.id,
        };
      }

      return {
        success: false,
        error: data.status,
      };
    } catch (error: any) {
      logger.error('Failed to pay Lightning invoice', {
        error: error.response?.data || error.message,
      });

      return {
        success: false,
        error: error.response?.data?.message || 'Payment failed',
      };
    }
  }

  // Mock implementations for development
  private mockDecodeInvoice(invoice: string): DecodedInvoice {
    // Extract amount from invoice (simplified)
    // In reality, this needs proper BOLT11 decoding
    const mockAmount = Math.floor(Math.random() * 100000) + 1000;

    return {
      amount: mockAmount,
      description: 'Mock payment',
      expiry: 3600,
      paymentHash: `mock_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    };
  }

  private async mockPayInvoice(invoice: string): Promise<LightningPaymentResult> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // 95% success rate in mock
    const success = Math.random() > 0.05;

    if (success) {
      const txId = `mock_ln_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      logger.info('Mock Lightning payment sent', { txId });

      return {
        success: true,
        txId,
      };
    }

    return {
      success: false,
      error: 'Mock payment failed',
    };
  }
}

export const lightningService = new LightningService();
