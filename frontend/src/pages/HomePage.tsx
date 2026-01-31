import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { quotesApi } from '../services/api'
import { Zap, Shield, Clock, ArrowRight } from 'lucide-react'

export default function HomePage() {
  const { data: quotesData } = useQuery({
    queryKey: ['quotes'],
    queryFn: () => quotesApi.getCurrent(),
    refetchInterval: 30000,
  })

  const quotes = quotesData?.data?.data

  const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 to-primary-800 text-white py-20">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <h1 className="text-4xl md:text-5xl font-bold mb-6">
            Converta PIX em Crypto
            <br />
            em segundos
          </h1>
          <p className="text-xl text-primary-100 mb-8 max-w-2xl mx-auto">
            Envie USDT ou Bitcoin Lightning de forma rápida e segura.
            Pague com PIX e receba suas criptos instantaneamente.
          </p>
          <Link to="/register" className="inline-flex items-center gap-2 bg-white text-primary-600 px-8 py-4 rounded-lg font-semibold text-lg hover:bg-primary-50 transition-colors">
            Começar agora
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Cotações */}
      <section className="py-16 bg-white">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-8">Cotações em tempo real</h2>
          <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
            <div className="card">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                  <span className="text-2xl">₿</span>
                </div>
                <div>
                  <h3 className="font-semibold">Bitcoin</h3>
                  <p className="text-sm text-gray-500">Lightning Network</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {quotes?.BTC_BRL ? formatBRL(quotes.BTC_BRL.sellRate) : '---'}
              </p>
            </div>

            <div className="card">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-2xl">₮</span>
                </div>
                <div>
                  <h3 className="font-semibold">USDT</h3>
                  <p className="text-sm text-gray-500">Múltiplas redes</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900">
                {quotes?.USDT_BRL ? formatBRL(quotes.USDT_BRL.sellRate) : '---'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-12">Por que usar o Cripto?</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Zap className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Rápido</h3>
              <p className="text-gray-600">
                Conversão instantânea após confirmação do PIX. Receba suas criptos em segundos.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Shield className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Seguro</h3>
              <p className="text-gray-600">
                Pagamentos via PIX com confirmação automática. Sem intermediários.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="font-semibold text-lg mb-2">24/7</h3>
              <p className="text-gray-600">
                Disponível a qualquer hora, todos os dias. Converta quando precisar.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-white">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold mb-4">Pronto para começar?</h2>
          <p className="text-gray-600 mb-8">
            Crie sua conta gratuita e faça sua primeira conversão em minutos.
          </p>
          <Link to="/register" className="btn-primary inline-flex items-center gap-2 px-8 py-3 text-lg">
            Criar conta grátis
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  )
}
