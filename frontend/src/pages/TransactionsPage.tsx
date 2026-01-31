import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { transactionsApi } from '../services/api'
import { Loader2, ArrowRight, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react'

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  PENDING: { label: 'Aguardando PIX', color: 'text-yellow-600 bg-yellow-50', icon: Clock },
  PIX_RECEIVED: { label: 'PIX Recebido', color: 'text-blue-600 bg-blue-50', icon: Clock },
  PROCESSING: { label: 'Processando', color: 'text-blue-600 bg-blue-50', icon: Loader2 },
  COMPLETED: { label: 'Concluída', color: 'text-green-600 bg-green-50', icon: CheckCircle },
  FAILED: { label: 'Falhou', color: 'text-red-600 bg-red-50', icon: XCircle },
  EXPIRED: { label: 'Expirada', color: 'text-gray-600 bg-gray-50', icon: AlertCircle },
}

export default function TransactionsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => transactionsApi.list(),
  })

  const transactions = data?.data?.transactions || []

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
    })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Histórico de transações</h1>
        <Link to="/convert" className="btn-primary">
          Nova conversão
        </Link>
      </div>

      {transactions.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-500 mb-4">Você ainda não fez nenhuma transação.</p>
          <Link to="/convert" className="btn-primary inline-flex items-center gap-2">
            Fazer primeira conversão
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {transactions.map((tx) => {
            const status = STATUS_CONFIG[tx.status] || STATUS_CONFIG.PENDING
            const Icon = status.icon

            return (
              <Link
                key={tx.id}
                to={`/transactions/${tx.id}`}
                className="card block hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                      <span className="text-xl">{tx.cryptoAsset === 'BTC' ? '₿' : '₮'}</span>
                    </div>
                    <div>
                      <p className="font-semibold">
                        {formatCrypto(tx.amountCrypto, tx.cryptoAsset)}
                      </p>
                      <p className="text-sm text-gray-500">{formatBRL(tx.amountBRL)}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm ${status.color}`}
                    >
                      <Icon className={`w-4 h-4 ${tx.status === 'PROCESSING' ? 'animate-spin' : ''}`} />
                      {status.label}
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{formatDate(tx.createdAt)}</p>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
