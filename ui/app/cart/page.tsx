// ui/app/cart/page.tsx
"use client";

import { useState, useEffect } from "react";
import { cartApi } from "@/lib/api";
import toast from "react-hot-toast";
import { Trash2, ShoppingBag, CreditCard, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

export default function CartPage() {
  const { status } = useSession();
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (status === "authenticated") {
      loadCart();
    } else if (status === "unauthenticated") {
      setLoading(false);
    }
  }, [status]);

  const loadCart = async () => {
    try {
      setLoading(true);
      const res = await cartApi.getCart();
      setCart(res.data);
    } catch (error) {
      console.error("Failed to load cart:", error);
      toast.error("Failed to load cart");
    } finally {
      setLoading(false);
    }
  };

  const removeItem = async (itemId: number) => {
    try {
      await cartApi.removeItem(itemId);
      toast.success("Item removed");
      loadCart();
    } catch (error) {
      toast.error("Failed to remove item");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
        <div className="w-32 h-32 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
          <ShoppingBag className="w-16 h-16 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Please log in</h2>
        <p className="text-gray-500 mt-2">You need to be logged in to view your cart.</p>
        <Link href="/login?redirect=/cart" className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700">
          Log In Now
        </Link>
      </div>
    );
  }

  const items = cart?.items || [];
  const total = cart?.total || 0;

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
        <div className="w-32 h-32 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-6">
          <ShoppingBag className="w-16 h-16 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Your cart is empty</h2>
        <p className="text-gray-500 mt-2">Start shopping to add items!</p>
        <Link href="/products" className="mt-6 flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700">
          <ArrowLeft className="w-4 h-4" /> Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold mb-8 dark:text-white">Shopping Cart</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item: any) => (
            <div key={item.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex justify-between items-center hover:shadow-md transition-all">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gray-50 dark:bg-gray-900 rounded-xl flex items-center justify-center text-3xl">
                  📦
                </div>
                <div>
                  <h3 className="font-semibold dark:text-white">Product ID: {item.product_id}</h3>
                  <p className="text-gray-500 text-sm">Qty: {item.quantity}</p>
                  <p className="text-indigo-600 dark:text-indigo-400 font-bold">
                    ${Number(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              </div>
              <button onClick={() => removeItem(item.id)} className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-colors text-red-500">
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          ))}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 sticky top-24">
            <h3 className="text-xl font-bold mb-4 dark:text-white">Order Summary</h3>
            <div className="space-y-3 mb-6">
              <div className="flex justify-between text-gray-600 dark:text-gray-300">
                <span>Subtotal</span>
                <span className="font-semibold">${Number(total).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600 dark:text-gray-300">
                <span>Shipping</span>
                <span className="text-green-500 font-semibold">Free</span>
              </div>
              <div className="border-t border-gray-100 dark:border-gray-700 pt-3 mt-3">
                <div className="flex justify-between text-lg font-bold dark:text-white">
                  <span>Total</span>
                  <span className="text-indigo-600 dark:text-indigo-400">${Number(total).toFixed(2)}</span>
                </div>
              </div>
            </div>
            <button onClick={() => router.push('/checkout')} className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 transition-colors">
              <CreditCard className="w-5 h-5" /> Proceed to Checkout
            </button>
            <p className="mt-4 text-xs text-center text-gray-500 flex items-center justify-center gap-1">
              <ShieldCheck className="w-4 h-4 text-green-500" /> Secure Checkout
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}