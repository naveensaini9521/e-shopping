// ui/app/orders/page.tsx
'use client'

import { useState, useEffect } from 'react'
import { orderApi, paymentApi } from '@/lib/api'
import { Order } from '@/lib/types'
import toast from 'react-hot-toast'
import { 
  Package, Clock, CreditCard, Truck, CheckCircle, XCircle, 
  RefreshCw, ChevronDown, ChevronUp, Loader2 
} from 'lucide-react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'

export default function OrdersPage() {
  const { status } = useSession();
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null)
  const [processingId, setProcessingId] = useState<number | null>(null)

  useEffect(() => {
    if (status === "unauthenticated") {
      window.location.href = "/login?redirect=/orders";
      return;
    }
    if (status === "authenticated") {
      loadOrders();
    }
  }, [status])

  const loadOrders = async () => {
    try {
      setLoading(true);
      const res = await orderApi.getMyOrders();
      setOrders(res.data)
    } catch (error) {
      toast.error('Failed to load orders')
    } finally {
      setLoading(false)
    }
  }

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { icon: any; color: string; bg: string; label: string }> = {
      pending: { icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-50', label: 'Pending' },
      processing: { icon: Clock, color: 'text-blue-600', bg: 'bg-blue-50', label: 'Processing' },
      paid: { icon: CreditCard, color: 'text-green-600', bg: 'bg-green-50', label: 'Paid' },
      shipped: { icon: Truck, color: 'text-purple-600', bg: 'bg-purple-50', label: 'Shipped' },
      delivered: { icon: CheckCircle, color: 'text-emerald-600', bg: 'bg-emerald-50', label: 'Delivered' },
      cancelled: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50', label: 'Cancelled' },
    }
    return configs[status] || configs.pending
  }

  // ✅ Cancel Order Handler
  const handleCancel = async (orderId: number) => {
    if (!confirm("Are you sure you want to cancel this order? Stock will be restored.")) return;
    
    setProcessingId(orderId);
    try {
      await orderApi.cancel(orderId);
      toast.success("Order cancelled successfully");
      loadOrders();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to cancel order");
    } finally {
      setProcessingId(null);
    }
  }

  // ✅ Refund Handler
  const handleRefund = async (orderId: number) => {
    if (!confirm("Are you sure you want to request a refund?")) return;
    
    setProcessingId(orderId);
    try {
      // 1. Get payment ID for this order
      const paymentRes = await paymentApi.getByOrder(orderId);
      const paymentId = paymentRes.data.id;
      
      // 2. Request refund
      await paymentApi.refund(paymentId);
      
      toast.success("Refund processed successfully");
      loadOrders();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Refund failed");
    } finally {
      setProcessingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
        <div className="w-32 h-32 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
          <Package className="w-16 h-16 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">No orders yet</h2>
        <p className="text-gray-500 mt-2">Start shopping to place your first order!</p>
        <Link href="/products" className="mt-6 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-all">
          Start Shopping
        </Link>
      </div>
    )
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-4xl mt-10">
      <h1 className="text-3xl font-bold mb-8 dark:text-white">My Orders</h1>
      
      <div className="space-y-4">
        {orders.map((order) => {
          const statusConfig = getStatusConfig(order.status)
          const StatusIcon = statusConfig.icon
          
          return (
            <div key={order.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-md transition-all">
              {/* Order Header */}
              <div 
                className="p-6 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <div className="flex items-center gap-4">
                    <span className="font-bold text-lg dark:text-white">Order #{order.id}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${statusConfig.bg} ${statusConfig.color}`}>
                      <StatusIcon className="w-3 h-3 inline mr-1" />
                      {statusConfig.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-6 w-full md:w-auto justify-between md:justify-end">
                    <div className="text-right">
                      <p className="text-gray-500 text-xs uppercase tracking-wide">Total</p>
                      <p className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                        ${Number(order.total_amount).toFixed(2)}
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
                <div className="border-t border-gray-100 dark:border-gray-700 p-6 bg-gray-50/50 dark:bg-gray-800/50">
                  {/* Order Items */}
                  <div className="mb-4">
                    <p className="font-semibold text-sm mb-2 dark:text-gray-300">Items:</p>
                    <div className="space-y-1">
                      {order.items.map((item: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-sm py-1">
                          <span className="dark:text-gray-300">{item.quantity}x {item.product_name}</span>
                          <span className="font-semibold dark:text-white">${(item.price * item.quantity).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Shipping Address */}
                  {order.shipping_address && (
                    <div className="mb-4">
                      <p className="font-semibold text-sm mb-1 dark:text-gray-300">Shipping Address:</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{order.shipping_address}</p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    
                    {/* Track Order (for active orders) */}
                    {['pending', 'paid', 'shipped'].includes(order.status) && (
                      <button className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-white rounded-xl font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition">
                        <Truck className="w-4 h-4" /> Track Order
                      </button>
                    )}

                    {/* Cancel Order */}
                    {['pending', 'paid'].includes(order.status) && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleCancel(order.id); }}
                        disabled={processingId === order.id}
                        className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-xl font-medium hover:bg-red-100 transition disabled:opacity-50"
                      >
                        {processingId === order.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                        Cancel Order
                      </button>
                    )}

                    {/* Request Refund */}
                    {order.status === 'paid' && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleRefund(order.id); }}
                        disabled={processingId === order.id}
                        className="flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-700 rounded-xl font-medium hover:bg-yellow-100 transition disabled:opacity-50"
                      >
                        {processingId === order.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                        Request Refund
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-gray-400 mt-4">
                    Ordered on {new Date(order.created_at).toLocaleDateString('en-US', {
                      year: 'numeric', month: 'long', day: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </p>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}