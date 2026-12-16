// ui/app/admin/orders/page.tsx
"use client";

import { useEffect, useState } from "react";
import { orderApi } from "@/lib/api";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    try {
      const res = await orderApi.getMyOrders();
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to load orders");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateStatus = async (orderId: number, newStatus: string) => {
    try {
      await orderApi.updateStatus(orderId, newStatus);
      toast.success(`Order #${orderId} → ${newStatus}`);
      fetchOrders();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Update failed");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold dark:text-white mb-8">Global Orders</h1>
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Order ID</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">User</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Total</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Status</th>
              <th className="px-6 py-4 text-right text-sm font-medium text-gray-500">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="px-6 py-4 font-bold dark:text-white">#{order.id}</td>
                <td className="px-6 py-4 text-sm dark:text-gray-300">
                  {(order.user_id || "").substring(0, 8)}...
                </td>
                <td className="px-6 py-4 text-sm text-indigo-600 font-bold">
                  ${Number(order.total_amount).toFixed(2)}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      order.status === "paid"
                        ? "bg-green-100 text-green-700"
                        : order.status === "delivered"
                        ? "bg-blue-100 text-blue-700"
                        : order.status === "cancelled"
                        ? "bg-red-100 text-red-700"
                        : "bg-yellow-100 text-yellow-700"
                    }`}
                  >
                    {order.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <select
                    onChange={(e) => updateStatus(order.id, e.target.value)}
                    defaultValue=""
                    className="border rounded-lg p-1 text-sm dark:bg-gray-700 dark:text-white"
                  >
                    <option value="" disabled>
                      Update Status
                    </option>
                    <option value="paid">Paid</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && (
          <p className="p-8 text-center text-gray-500">No orders found.</p>
        )}
      </div>
    </div>
  );
}