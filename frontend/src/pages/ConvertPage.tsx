import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { quotesApi, transactionsApi, ConversionPreview } from '../services/api'
import { Loader2, ArrowRight, Copy, Check } from 'lucide-react'

const NETWORKS = {
  BTC: [{ value: 'LIGHTNING', label: 'Lightning Network' }],
  USDT: [
    { value: 'TRC20', label: 'TRC20 (Tron)' },
    { value: 'BEP20', label: 'BEP20 (BNB Chain)' },
    { value: 'POLYGON', label: 'Polygon' },
    { value: 'ERC20', label: 'ERC20 (Ethereum)' },
  ],
}

const convertSchema = z.object({
  amountBRL: z.number().min(10, 'Mínimo R$ 10').max(10000, 'Máximo R$ 10.000'),
  asset: z.enum(['BTC', 'USDT']),
  destinationNetwork: z.string().min(1, 'Selecione uma rede'),
  destinationAddress: z.string().min(10, 'Endereço inválido'),
})

type ConvertForm = z.infer<typeof convertSchema>

export default function ConvertPage() {
  const navigate = useNavigate()
  const [preview, setPreview] = useState<ConversionPreview | null>(null)
  const [showPayment, setShowPayment] = useState(false)
  const [transaction, setTransaction] = useState<any>(null)
  const [copied, setCopied] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ConvertForm>({
    resolver: zodResolver(convertSchema),
    defaultValues: {
      asset: 'USDT',
      destinationNetwork: 'TRC20',
    },
  })

  const asset = watch('asset')
  const amountBRL = watch('amountBRL')

  // Fetch preview
  const previewMutation = useMutation({
    mutationFn: () => quotesApi.getPreview(amountBRL, asset),
    onSuccess: (response) => {
      setPreview(response.data.data)
    },
  })

  // Create transaction
  const createMutation = useMutation({
    mutationFn: (data: ConvertForm) =>
      transactionsApi.create({
        amountBRL: data.amountBRL,
        asset: data.asset,
        destinationAddress: data.destinationAddress,
        destinationNetwork: data.destinationNetwork,
      }),
    onSuccess: (response) => {
      setTransaction(response.data.data)
      setShowPayment(true)
      toast.success('Transação criada! Pague o PIX para continuar.')
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Erro ao criar transação')
    },
  })

  const handlePreview = () => {
    if (amountBRL >= 10) {
      previewMutation.mutate()
    }
  }

  const onSubmit = (data: ConvertForm) => {
    createMutation.mutate(data)
  }

  const handleCopyPix = () => {
    if (transaction?.pixCode) {
      navigator.clipboard.writeText(transaction.pixCode)
      setCopied(true)
      toast.success('Código PIX copiado!')
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

  const formatCrypto = (value: number, asset: string) =>
    `${value.toFixed(asset === 'BTC' ? 8 : 2)} ${asset}`

  // Payment screen
  if (showPayment && transaction) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8">
        <div className="card text-center">
          <h1 className="text-2xl font-bold mb-2">Pague o PIX</h1>
          <p className="text-gray-600 mb-6">
            Escaneie o QR Code ou copie o código para pagar
          </p>

          {transaction.qrCodeBase64 && (
            <div className="mb-6">
              <img
                src={`data:image/png;base64,${transaction.qrCodeBase64}`}
                alt="QR Code PIX"
                className="w-64 h-64 mx-auto rounded-lg"
              />
            </div>
          )}

          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <p className="text-sm text-gray-500 mb-2">Código copia e cola:</p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={transaction.pixCode}
                readOnly
                className="input text-sm font-mono flex-1"
              />
              <button
                onClick={handleCopyPix}
                className="btn-primary flex items-center gap-2"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="bg-primary-50 rounded-lg p-4 mb-6">
            <div className="flex justify-between mb-2">
              <span className="text-gray-600">Valor:</span>
              <span className="font-semibold">{formatBRL(transaction.amountBRL)}</span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-gray-600">Você recebe:</span>
              <span className="font-semibold">
                {formatCrypto(transaction.amountCrypto, transaction.cryptoAsset)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Rede:</span>
              <span className="font-semibold">{transaction.destinationNetwork}</span>
            </div>
          </div>

          <p className="text-sm text-gray-500 mb-4">
            Após o pagamento, a conversão será processada automaticamente.
          </p>

          <button
            onClick={() => navigate(`/transactions/${transaction.id}`)}
            className="btn-primary w-full"
          >
            Acompanhar transação
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="card">
        <h1 className="text-2xl font-bold mb-6">Converter PIX para Crypto</h1>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Valor */}
          <div>
            <label className="label">Valor em Reais (R$)</label>
            <input
              type="number"
              className="input text-lg"
              placeholder="100.00"
              step="0.01"
              {...register('amountBRL', { valueAsNumber: true })}
              onBlur={handlePreview}
            />
            {errors.amountBRL && (
              <p className="text-red-500 text-sm mt-1">{errors.amountBRL.message}</p>
            )}
            <p className="text-sm text-gray-500 mt-1">Mínimo R$ 10 • Máximo R$ 10.000</p>
          </div>

          {/* Asset */}
          <div>
            <label className="label">Criptomoeda</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setValue('asset', 'BTC')
                  setValue('destinationNetwork', 'LIGHTNING')
                  if (amountBRL >= 10) previewMutation.mutate()
                }}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  asset === 'BTC'
                    ? 'border-primary-600 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className="text-2xl">₿</span>
                <p className="font-semibold mt-1">Bitcoin</p>
                <p className="text-sm text-gray-500">Lightning</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setValue('asset', 'USDT')
                  setValue('destinationNetwork', 'TRC20')
                  if (amountBRL >= 10) previewMutation.mutate()
                }}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  asset === 'USDT'
                    ? 'border-primary-600 bg-primary-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <span className="text-2xl">₮</span>
                <p className="font-semibold mt-1">USDT</p>
                <p className="text-sm text-gray-500">Stablecoin</p>
              </button>
            </div>
          </div>

          {/* Network */}
          <div>
            <label className="label">Rede</label>
            <select className="input" {...register('destinationNetwork')}>
              {NETWORKS[asset].map((network) => (
                <option key={network.value} value={network.value}>
                  {network.label}
                </option>
              ))}
            </select>
            {errors.destinationNetwork && (
              <p className="text-red-500 text-sm mt-1">{errors.destinationNetwork.message}</p>
            )}
          </div>

          {/* Address */}
          <div>
            <label className="label">
              {asset === 'BTC' ? 'Lightning Invoice' : 'Endereço da carteira'}
            </label>
            <textarea
              className="input min-h-[80px] font-mono text-sm"
              placeholder={
                asset === 'BTC'
                  ? 'lnbc...'
                  : 'T... (TRC20) ou 0x... (ERC20/BEP20/Polygon)'
              }
              {...register('destinationAddress')}
            />
            {errors.destinationAddress && (
              <p className="text-red-500 text-sm mt-1">{errors.destinationAddress.message}</p>
            )}
          </div>

          {/* Preview */}
          {preview && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold mb-3">Resumo da conversão</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Valor:</span>
                  <span>{formatBRL(preview.amountBRL)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Taxa:</span>
                  <span>{formatBRL(preview.fee)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Spread:</span>
                  <span>{preview.spread}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Cotação:</span>
                  <span>{formatBRL(preview.rateWithSpread)}</span>
                </div>
                <hr className="my-2" />
                <div className="flex justify-between font-semibold text-base">
                  <span>Você recebe:</span>
                  <span className="text-primary-600">
                    {formatCrypto(preview.amountCrypto, preview.asset)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={createMutation.isPending || !preview}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-lg"
          >
            {createMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Criando...
              </>
            ) : (
              <>
                Gerar PIX
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
