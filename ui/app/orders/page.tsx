// app/orders/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { orderApi, paymentApi } from '@/lib/api'
import { Order } from '@/lib/types'
import toast from 'react-hot-toast'
import { 
  Package, Clock, CreditCard, Truck, CheckCircle, XCircle, 
  RefreshCw, Eye, ChevronDown, ChevronUp 
} from 'lucide-react'
import Link from 'next/link'

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null)
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null)
  const [processingPayment, setProcessingPayment] = useState<number | null>(null)
  const userId = 1

  useEffect(() => {
    loadOrders()
  }, [])

  const loadOrders = async () => {
    try {
      const res = await orderApi.getByUser(userId)
      setOrders(res.data)
    } catch (error) {
      toast.error('Failed to load orders')
    } finally {
      setLoading(false)
    }
  }

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { icon: any; color: string; bg: string; label: string }> = {
      pending: { icon: Clock, color: 'text-yellow-500', bg: 'bg-yellow-50', label: 'Pending' },
      processing: { icon: Clock, color: 'text-blue-500', bg: 'bg-blue-50', label: 'Processing' },
      paid: { icon: CreditCard, color: 'text-green-500', bg: 'bg-green-50', label: 'Paid' },
      shipped: { icon: Truck, color: 'text-purple-500', bg: 'bg-purple-50', label: 'Shipped' },
      delivered: { icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50', label: 'Delivered' },
      cancelled: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', label: 'Cancelled' },
    }
    return configs[status] || configs.pending
  }

  const retryPayment = async (orderId: number) => {
    setProcessingPayment(orderId)
    try {
      const response = await orderApi.retryPayment(orderId)
      toast.success('Payment successful!')
      loadOrders()
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Payment failed')
    } finally {
      setProcessingPayment(null)
    }
  }

  const getPaymentStatus = (order: Order) => {
    if (order.payment_status === 'paid') {
      return { text: 'Paid', color: 'text-green-600', bg: 'bg-green-50' }
    } else if (order.status === 'cancelled') {
      return { text: 'Cancelled', color: 'text-red-600', bg: 'bg-red-50' }
    } else {
      return { text: 'Pending', color: 'text-yellow-600', bg: 'bg-yellow-50' }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">Loading orders...</p>
        </div>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center px-4">
        <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mb-6">
          <Package className="w-16 h-16 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800">No orders yet</h2>
        <p className="text-gray-500 mt-2">Start shopping to place your first order!</p>
        <Link href="/" className="mt-6 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-semibold hover:shadow-lg transition-all">
          Start Shopping
        </Link>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-4xl">
      <h1 className="text-3xl font-bold mb-8">My Orders</h1>
      
      <div className="space-y-4">
        {orders.map((order) => {
          const status = getStatusConfig(order.status)
          const StatusIcon = status.icon
          const paymentStatus = getPaymentStatus(order)
          
          return (
            <div 
              key={order.id} 
              className="bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all"
            >
              {/* Order Header */}
              <div 
                className="p-6 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-lg">Order #{order.id}</span>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${status.bg} ${status.color}`}>
                      <StatusIcon className="w-4 h-4 inline mr-1" />
                      {status.label}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${paymentStatus.bg} ${paymentStatus.color}`}>
                      {paymentStatus.text}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-gray-500 text-sm">Total</p>
                      <p className="text-2xl font-bold text-indigo-600">
                        ${order.total_amount.toFixed(2)}
                      </p>
                    </div>
                    {expandedOrder === order.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Order Details */}
              {expandedOrder === order.id && (
                <div className="border-t border-gray-100 p-6 bg-gray-50/50">
                  {/* Order Items */}
                  <div className="mb-4">
                    <p className="font-semibold mb-2">Items:</p>
                    <div className="space-y-1">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex justify-between text-sm py-1">
                          <span>{item.quantity}x {item.product_name}</span>
                          <span className="font-semibold">${(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Shipping Address */}
                  {order.shipping_address && (
                    <div className="mb-4">
                      <p className="font-semibold text-sm mb-1">Shipping Address:</p>
                      <p className="text-sm text-gray-600">{order.shipping_address}</p>
                    </div>
                  )}

                  {/* Payment Actions */}
                  <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-200">
                    {order.payment_status !== 'paid' && order.status !== 'cancelled' && (
                      <button
                        onClick={() => retryPayment(order.id)}
                        disabled={processingPayment === order.id}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition disabled:opacity-50"
                      >
                        <RefreshCw className={`w-4 h-4 ${processingPayment === order.id ? 'animate-spin' : ''}`} />
                        {processingPayment === order.id ? 'Processing...' : 'Retry Payment'}
                      </button>
                    )}
                    
                    {order.payment_status === 'paid' && order.status !== 'delivered' && (
                      <button className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition">
                        <Truck className="w-4 h-4" />
                        Track Order
                      </button>
                    )}
                  </div>

                  {/* Order Timeline */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <p className="text-xs text-gray-400">
                      Ordered on {new Date(order.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}