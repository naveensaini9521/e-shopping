// ui/app/seller/orders/page.tsx
"use client";

import { useEffect, useState } from "react";
import { orderApi } from "@/lib/api";
import { Loader2, Package, Store, Truck, CheckCircle2 } from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";

interface SellerOrder {
  id: number;
  user_id: string;
  total_amount: number;
  status: string;
  created_at: string;
  shipping_address: string;
  items: {
    product_id: number;
    product_name: string;
    quantity: number;
    price: number;
  }[];
}

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await orderApi.getStoreOrders();
        setOrders(res.data || []);
      } catch (error) {
        toast.error("Failed to load your sales data");
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen pt-20 pb-12">
      <div className="container mx-auto px-4 max-w-5xl">
        
        <div className="mb-8 flex items-center justify-between">
          <div>
            <Link href="/seller/products" className="text-sm text-indigo-600 hover:underline mb-2 inline-block">
              ← Back to My Products
            </Link>
            <h1 className="text-3xl font-bold dark:text-white flex items-center gap-2">
              <Store className="w-8 h-8 text-indigo-600" /> My Sales
            </h1>
            <p className="text-gray-500 mt-1">Orders containing your products.</p>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-12 text-center border border-gray-100 dark:border-gray-700">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold dark:text-white mb-2">No sales yet</h2>
            <p className="text-gray-500">Orders for your products will appear here.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div key={order.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
                
                {/* Header */}
                <div className="bg-gray-50 dark:bg-gray-900 px-6 py-4 border-b border-gray-100 dark:border-gray-700 flex flex-wrap justify-between items-center gap-4">
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-semibold">Order ID</p>
                    <p className="font-bold dark:text-white text-lg">#{order.id}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-semibold">Date</p>
                    <p className="font-medium dark:text-white">{new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase font-semibold">Status</p>
                    <span className={`inline-flex items-center gap-1 font-bold ${
                      order.status === 'delivered' ? 'text-green-600' : 'text-orange-500'
                    }`}>
                      {order.status === 'delivered' ? <CheckCircle2 className="w-4 h-4" /> : <Truck className="w-4 h-4" />}
                      {order.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-gray-500 uppercase font-semibold">Your Revenue</p>
                    {/* Calculate revenue just from this seller's items */}
                    <p className="font-bold text-indigo-600 dark:text-indigo-400 text-lg">
                      ${order.items.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2)}
                    </p>
                  </div>
                </div>

                {/* Body */}
                <div className="p-6">
                  <div className="space-y-3 mb-6">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                            <Package className="w-5 h-5 text-indigo-600" />
                          </div>
                          <div>
                            <p className="font-semibold dark:text-white">{item.product_name}</p>
                            <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                          </div>
                        </div>
                        <p className="font-medium dark:text-white">${Number(item.price).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-gray-100 dark:border-gray-700">
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Ship To:</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{order.shipping_address}</p>
                  </div>
                </div>

              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}