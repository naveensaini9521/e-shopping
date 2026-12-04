// app/order-confirmation/[orderId]/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { orderApi } from "@/lib/api";
import { Order } from "@/lib/types";
import toast from "react-hot-toast";
import {
  CheckCircle,
  Package,
  Truck,
  CreditCard,
  Calendar,
  MapPin,
} from "lucide-react";
import Link from "next/link";

export default function OrderConfirmationPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = parseInt(params.orderId as string);

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (orderId) {
      loadOrder();
    }
  }, [orderId]);

  const loadOrder = async () => {
    try {
      const res = await orderApi.getById(orderId);
      setOrder(res.data);
    } catch (error) {
      toast.error("Failed to load order");
      router.push("/orders");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Loading order confirmation...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>

          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Order Placed!
          </h1>
          <p className="text-gray-500 mb-2">Thank you for your order</p>
          <p className="text-sm text-gray-400 mb-6">
            Order #{order.id} •{" "}
            {new Date(order.created_at).toLocaleDateString()}
          </p>

          <div className="border-t border-gray-200 pt-6 mb-6 text-left">
            <h3 className="font-semibold mb-4">Order Details</h3>

            <div className="space-y-3">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm">
                  <span className="text-gray-600">
                    {item.quantity}x {item.product_name}
                  </span>
                  <span className="font-medium">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}

              <div className="border-t pt-3 flex justify-between font-bold">
                <span>Total</span>
                <span className="text-indigo-600">
                  ${order.total_amount.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-gray-50 rounded-xl p-3">
              <Package className="w-5 h-5 text-gray-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Status</p>
              <p className="font-semibold text-sm capitalize">{order.status}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3">
              <CreditCard className="w-5 h-5 text-gray-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Payment</p>
              <p className="font-semibold text-sm capitalize">
                {order.payment_status}
              </p>
            </div>
          </div>

          {order.shipping_address && (
            <div className="bg-gray-50 rounded-xl p-4 mb-6 text-left">
              <p className="text-sm font-medium text-gray-700 mb-1">
                Shipping Address
              </p>
              <p className="text-sm text-gray-500">{order.shipping_address}</p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/orders"
              className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition"
            >
              View All Orders
            </Link>
            <Link
              href="/"
              className="flex-1 px-6 py-3 border border-gray-200 rounded-xl font-semibold hover:bg-gray-50 transition"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
