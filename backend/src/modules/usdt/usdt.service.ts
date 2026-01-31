import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto';
import { CryptoNetwork } from '@prisma/client';
import { config } from '../../config';
import { ExternalServiceError, ValidationError } from '../../common/errors';
import { logger } from '../../common/utils/logger';

export interface UsdtTransferResult {
  success: boolean;
  txId?: string;
  error?: string;
}

export interface NetworkFee {
  network: CryptoNetwork;
  fee: number;
  feeAsset: string;
}

const NETWORK_CONFIGS: Record<CryptoNetwork, { coin: string; network: string }> = {
  [CryptoNetwork.TRC20]: { coin: 'USDT', network: 'TRX' },
  [CryptoNetwork.ERC20]: { coin: 'USDT', network: 'ETH' },
  [CryptoNetwork.BEP20]: { coin: 'USDT', network: 'BSC' },
  [CryptoNetwork.POLYGON]: { coin: 'USDT', network: 'MATIC' },
  [CryptoNetwork.LIGHTNING]: { coin: 'BTC', network: 'LIGHTNING' }, // Not used for USDT
};

export class UsdtService {
  private api: AxiosInstance | null = null;
  private useMock: boolean;

  constructor() {
    this.useMock = !config.BINANCE_API_KEY || !config.BINANCE_API_SECRET;

    if (!this.useMock) {
      this.api = axios.create({
        baseURL: 'https://api.binance.com',
        headers: {
          'Content-Type': 'application/json',
          'X-MBX-APIKEY': config.BINANCE_API_KEY!,
        },
      });
    }
  }

  async transfer(
    address: string,
    amount: number,
    network: CryptoNetwork
  ): Promise<UsdtTransferResult> {
    if (network === CryptoNetwork.LIGHTNING) {
      throw new ValidationError('Lightning is not supported for USDT');
    }

    if (this.useMock) {
      return this.mockTransfer(address, amount, network);
    }

    const networkConfig = NETWORK_CONFIGS[network];

    try {
      const timestamp = Date.now();
      const params = new URLSearchParams({
        coin: networkConfig.coin,
        network: networkConfig.network,
        address,
        amount: amount.toFixed(2),
        timestamp: timestamp.toString(),
      });

      const signature = this.sign(params.toString());
      params.append('signature', signature);

      const response = await this.api!.post(
        `/sapi/v1/capital/withdraw/apply?${params.toString()}`
      );

      logger.info('USDT transfer initiated', {
        withdrawId: response.data.id,
        address,
        amount,
        network,
      });

      return {
        success: true,
        txId: response.data.id,
      };
    } catch (error: any) {
      logger.error('Failed to transfer USDT', {
        error: error.response?.data || error.message,
        address,
        amount,
        network,
      });

      return {
        success: false,
        error: error.response?.data?.msg || 'Transfer failed',
      };
    }
  }

  async getNetworkFees(): Promise<NetworkFee[]> {
    if (this.useMock) {
      return this.mockGetFees();
    }

    try {
      const timestamp = Date.now();
      const params = new URLSearchParams({
        coin: 'USDT',
        timestamp: timestamp.toString(),
      });

      const signature = this.sign(params.toString());
      params.append('signature', signature);

      const response = await this.api!.get(
        `/sapi/v1/capital/config/getall?${params.toString()}`
      );

      const usdtConfig = response.data.find((c: any) => c.coin === 'USDT');

      if (!usdtConfig) {
        return this.mockGetFees();
      }

      return usdtConfig.networkList.map((n: any) => ({
        network: this.mapBinanceNetwork(n.network),
        fee: parseFloat(n.withdrawFee),
        feeAsset: 'USDT',
      })).filter((n: NetworkFee) => n.network !== null);
    } catch (error) {
      logger.error('Failed to get network fees, using defaults');
      return this.mockGetFees();
    }
  }

  validateAddress(address: string, network: CryptoNetwork): boolean {
    if (network === CryptoNetwork.TRC20) {
      return address.startsWith('T') && address.length === 34;
    }

    if ([CryptoNetwork.ERC20, CryptoNetwork.BEP20, CryptoNetwork.POLYGON].includes(network)) {
      return /^0x[a-fA-F0-9]{40}$/.test(address);
    }

    return false;
  }

  private sign(queryString: string): string {
    return crypto
      .createHmac('sha256', config.BINANCE_API_SECRET!)
      .update(queryString)
      .digest('hex');
  }

  private mapBinanceNetwork(binanceNetwork: string): CryptoNetwork | null {
    const mapping: Record<string, CryptoNetwork> = {
      TRX: CryptoNetwork.TRC20,
      ETH: CryptoNetwork.ERC20,
      BSC: CryptoNetwork.BEP20,
      MATIC: CryptoNetwork.POLYGON,
    };
    return mapping[binanceNetwork] || null;
  }

  // Mock implementations
  private async mockTransfer(
    address: string,
    amount: number,
    network: CryptoNetwork
  ): Promise<UsdtTransferResult> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // 95% success rate in mock
    const success = Math.random() > 0.05;

    if (success) {
      const txId = `mock_usdt_${network}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      logger.info('Mock USDT transfer sent', { txId, address, amount, network });

      return {
        success: true,
        txId,
      };
    }

    return {
      success: false,
      error: 'Mock transfer failed',
    };
  }

  private mockGetFees(): NetworkFee[] {
    return [
      { network: CryptoNetwork.TRC20, fee: 1, feeAsset: 'USDT' },
      { network: CryptoNetwork.BEP20, fee: 0.8, feeAsset: 'USDT' },
      { network: CryptoNetwork.POLYGON, fee: 0.1, feeAsset: 'USDT' },
      { network: CryptoNetwork.ERC20, fee: 15, feeAsset: 'USDT' },
    ];
  }
}

export const usdtService = new UsdtService();
