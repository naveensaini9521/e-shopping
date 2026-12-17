// ui/app/seller/orders/page.tsx
"use client";

import { useEffect, useState } from "react";
import { orderApi } from "@/lib/api";
import { Loader2, Package, Store, Truck } from "lucide-react";
import toast from "react-hot-toast";

export default function SellerOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackingData, setTrackingData] = useState<
    Record<number, { status: string; location: string }>
  >({});

  const fetchOrders = async () => {
    try {
      const res = await orderApi.getStoreOrders();
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleUpdateTracking = async (orderId: number) => {
    const data = trackingData[orderId];
    if (!data?.status) return toast.error("Please select a status");

    try {
      // ✅ Use the existing Order Service status endpoint (authenticated)
      await orderApi.updateStatus(orderId, data.status.toLowerCase());

      toast.success("Tracking status updated!");
      setTrackingData((prev) => ({
        ...prev,
        [orderId]: { status: "", location: "" },
      }));
      fetchOrders();
    } catch (error: any) {
      console.error("Tracking update failed:", error?.response?.data);
      toast.error(
        error?.response?.data?.detail || "Failed to update tracking"
      );
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 mt-16 max-w-5xl">
      <h1 className="text-3xl font-bold dark:text-white mb-8 flex items-center gap-2">
        <Store className="w-8 h-8 text-indigo-600" /> My Sales & Shipments
      </h1>

      {orders.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl">
          <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No orders yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700"
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="font-bold text-lg dark:text-white">
                    Order #{order.id}
                  </p>
                  <p className="text-sm text-gray-500">
                    Buyer ID: {order.user_id}
                  </p>
                  <p className="text-sm text-gray-500">
                    Ship To: {order.shipping_address}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-bold text-indigo-600">
                    ${Number(order.total_amount).toFixed(2)}
                  </p>
                  <p className="text-sm text-orange-500 font-bold uppercase">
                    {order.status}
                  </p>
                </div>
              </div>

              {/* Update Tracking Form */}
              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm font-semibold mb-2 dark:text-gray-300">
                  Add Tracking Update
                </p>

                <div className="flex gap-2">
                  <select
                    className="border rounded-lg p-2 text-sm dark:bg-gray-700 dark:text-white"
                    value={trackingData[order.id]?.status || ""}
                    onChange={(e) =>
                      setTrackingData({
                        ...trackingData,
                        [order.id]: {
                          ...trackingData[order.id],
                          status: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="">Select Status...</option>
                    <option value="paid">PAID</option>
                    <option value="shipped">SHIPPED</option>
                    <option value="delivered">DELIVERED</option>
                    <option value="cancelled">CANCELLED</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Location (e.g. Mumbai Hub)"
                    className="border rounded-lg p-2 text-sm flex-1 dark:bg-gray-700 dark:text-white"
                    value={trackingData[order.id]?.location || ""}
                    onChange={(e) =>
                      setTrackingData({
                        ...trackingData,
                        [order.id]: {
                          ...trackingData[order.id],
                          location: e.target.value,
                        },
                      })
                    }
                  />

                  <button
                    onClick={() => handleUpdateTracking(order.id)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700 flex items-center gap-2"
                  >
                    <Truck className="w-4 h-4" /> Update
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}