import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { transactionsApi } from '../services/api'
import toast from 'react-hot-toast'
import {
  Loader2,
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react'

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any; description: string }> = {
  PENDING: {
    label: 'Aguardando PIX',
    color: 'text-yellow-600 bg-yellow-50 border-yellow-200',
    icon: Clock,
    description: 'Aguardando confirmação do pagamento PIX.',
  },
  PIX_RECEIVED: {
    label: 'PIX Recebido',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    icon: CheckCircle,
    description: 'Pagamento confirmado. Processando envio de crypto.',
  },
  PROCESSING: {
    label: 'Processando',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    icon: Loader2,
    description: 'Enviando criptomoeda para o endereço informado.',
  },
  COMPLETED: {
    label: 'Concluída',
    color: 'text-green-600 bg-green-50 border-green-200',
    icon: CheckCircle,
    description: 'Transação concluída com sucesso!',
  },
  FAILED: {
    label: 'Falhou',
    color: 'text-red-600 bg-red-50 border-red-200',
    icon: XCircle,
    description: 'Ocorreu um erro no processamento. Entre em contato com o suporte.',
  },
  EXPIRED: {
    label: 'Expirada',
    color: 'text-gray-600 bg-gray-50 border-gray-200',
    icon: AlertCircle,
    description: 'O tempo para pagamento expirou.',
  },
}

export default function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [copiedField, setCopiedField] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['transaction', id],
    queryFn: () => transactionsApi.getById(id!),
    refetchInterval: (query) => {
      const status = query.state.data?.data?.data?.status
      return status === 'PENDING' || status === 'PIX_RECEIVED' || status === 'PROCESSING'
        ? 5000
        : false
    },
  })

  const transaction = data?.data?.data

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text)
    setCopiedField(field)
    toast.success('Copiado!')
    setTimeout(() => setCopiedField(null), 2000)
  }

  const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

  const formatCrypto = (value: number, asset: string) =>
    `${value.toFixed(asset === 'BTC' ? 8 : 2)} ${asset}`

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    )
  }

  if (!transaction) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="card text-center py-12">
          <p className="text-gray-500 mb-4">Transação não encontrada.</p>
          <Link to="/transactions" className="btn-primary">
            Voltar ao histórico
          </Link>
        </div>
      </div>
    )
  }

  const status = STATUS_CONFIG[transaction.status] || STATUS_CONFIG.PENDING
  const Icon = status.icon

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link
        to="/transactions"
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ArrowLeft className="w-5 h-5" />
        Voltar ao histórico
      </Link>

      <div className="card">
        {/* Status */}
        <div className={`p-4 rounded-lg border ${status.color} mb-6`}>
          <div className="flex items-center gap-3">
            <Icon
              className={`w-6 h-6 ${transaction.status === 'PROCESSING' ? 'animate-spin' : ''}`}
            />
            <div>
              <p className="font-semibold">{status.label}</p>
              <p className="text-sm opacity-80">{status.description}</p>
            </div>
          </div>
        </div>

        {/* PIX QR Code (if pending) */}
        {transaction.status === 'PENDING' && transaction.qrCodeBase64 && (
          <div className="text-center mb-6 pb-6 border-b">
            <p className="text-sm text-gray-500 mb-3">Escaneie o QR Code para pagar:</p>
            <img
              src={`data:image/png;base64,${transaction.qrCodeBase64}`}
              alt="QR Code PIX"
              className="w-48 h-48 mx-auto rounded-lg mb-4"
            />
            <div className="flex items-center gap-2 max-w-md mx-auto">
              <input
                type="text"
                value={transaction.pixCode}
                readOnly
                className="input text-xs font-mono flex-1"
              />
              <button
                onClick={() => copyToClipboard(transaction.pixCode!, 'pix')}
                className="btn-primary flex items-center gap-1"
              >
                {copiedField === 'pix' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* Details */}
        <div className="space-y-4">
          <h2 className="font-semibold text-lg">Detalhes da transação</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Valor pago</p>
              <p className="font-semibold">{formatBRL(transaction.amountBRL)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Valor recebido</p>
              <p className="font-semibold">
                {formatCrypto(transaction.amountCrypto, transaction.cryptoAsset)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Cotação</p>
              <p className="font-semibold">{formatBRL(transaction.quotedRate)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Rede</p>
              <p className="font-semibold">{transaction.destinationNetwork}</p>
            </div>
          </div>

          <div>
            <p className="text-sm text-gray-500 mb-1">Endereço de destino</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-gray-50 px-3 py-2 rounded text-sm font-mono break-all">
                {transaction.destinationAddress}
              </code>
              <button
                onClick={() => copyToClipboard(transaction.destinationAddress, 'address')}
                className="btn-secondary p-2"
              >
                {copiedField === 'address' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {transaction.cryptoTxId && (
            <div>
              <p className="text-sm text-gray-500 mb-1">ID da transação crypto</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-gray-50 px-3 py-2 rounded text-sm font-mono break-all">
                  {transaction.cryptoTxId}
                </code>
                <button
                  onClick={() => copyToClipboard(transaction.cryptoTxId!, 'txid')}
                  className="btn-secondary p-2"
                >
                  {copiedField === 'txid' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Criada em</p>
              <p>{formatDate(transaction.createdAt)}</p>
            </div>
            {transaction.completedAt && (
              <div>
                <p className="text-gray-500">Concluída em</p>
                <p>{formatDate(transaction.completedAt)}</p>
              </div>
            )}
            <div>
              <p className="text-gray-500">Expira em</p>
              <p>{formatDate(transaction.expiresAt)}</p>
            </div>
            <div>
              <p className="text-gray-500">ID</p>
              <p className="font-mono text-xs">{transaction.id}</p>
            </div>
          </div>
        </div>
      </div>

      {transaction.status === 'COMPLETED' && (
        <div className="mt-6 text-center">
          <Link to="/convert" className="btn-primary inline-flex items-center gap-2">
            Fazer nova conversão
          </Link>
        </div>
      )}
    </div>
  )
}
