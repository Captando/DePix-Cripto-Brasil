import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default api

// Types
export interface Quote {
  pair: string
  buyRate: number
  sellRate: number
  source: string
  timestamp: number
  expiresAt: number
}

export interface ConversionPreview {
  amountBRL: number
  amountCrypto: number
  asset: string
  rate: number
  rateWithSpread: number
  spread: number
  fee: number
  total: number
  expiresAt: number
}

export interface Transaction {
  id: string
  status: string
  type: string
  amountBRL: number
  amountCrypto: number
  cryptoAsset: string
  destinationAddress: string
  destinationNetwork: string
  quotedRate: number
  expiresAt: string
  createdAt: string
  completedAt?: string
  pixCode?: string
  qrCodeBase64?: string
}

export interface User {
  id: string
  email: string
  kycLevel: string
  dailyLimit: number
  monthlyLimit: number
}

// API functions
export const quotesApi = {
  getCurrent: () => api.get<{ success: boolean; data: Record<string, Quote> }>('/quotes/current'),
  getPreview: (amountBRL: number, asset: 'BTC' | 'USDT') =>
    api.post<{ success: boolean; data: ConversionPreview }>('/quotes/preview', { amountBRL, asset }),
}

export const authApi = {
  register: (email: string, password: string) =>
    api.post<{ success: boolean; data: { user: User; token: string } }>('/users/register', {
      email,
      password,
    }),
  login: (email: string, password: string) =>
    api.post<{ success: boolean; data: { user: User; token: string } }>('/users/login', {
      email,
      password,
    }),
  getProfile: () => api.get<{ success: boolean; data: User }>('/users/profile'),
}

export const transactionsApi = {
  create: (data: {
    amountBRL: number
    asset: 'BTC' | 'USDT'
    destinationAddress: string
    destinationNetwork: string
  }) => api.post<{ success: boolean; data: Transaction }>('/transactions', data),
  list: (page = 1, limit = 20) =>
    api.get<{
      success: boolean
      transactions: Transaction[]
      pagination: { page: number; limit: number; total: number; pages: number }
    }>('/transactions', { params: { page, limit } }),
  getById: (id: string) => api.get<{ success: boolean; data: Transaction }>(`/transactions/${id}`),
}
