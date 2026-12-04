// app/cart/page.tsx
"use client";

import { useState, useEffect } from "react";
import { cartApi, orderApi, paymentApi } from "@/lib/api";
import { Cart, CartItem } from "@/lib/types";
import toast from "react-hot-toast";
import { Trash2, ShoppingBag, CreditCard, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function CartPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const userId = 1;
  const router = useRouter();

  useEffect(() => {
    loadCart();
  }, []);

  const loadCart = async () => {
    try {
      const res = await cartApi.getCart(userId);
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
      await cartApi.removeItem(userId, itemId);
      toast.success("Item removed");
      loadCart();
    } catch (error) {
      console.error("Failed to remove item:", error);
      toast.error("Failed to remove item");
    }
  };

const checkout = async () => {
  if (!cart || cart.items.length === 0) {
    toast.error('Cart is empty')
    return
  }

  setCheckoutLoading(true)
  try {
    // 1. Create order
    const orderData = {
      user_id: userId,
      cart_id: cart.id,
      total_amount: cart.total,
      shipping_address: '123 Main St, City, Country',
      items: cart.items.map((item: CartItem) => ({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
        price: item.price,
      })),
    }
    
    console.log('📦 Creating order:', orderData)
    const orderResponse = await orderApi.create(orderData)
    console.log('✅ Order response:', orderResponse.data)
    
    const orderId = orderResponse.data.order_id
    console.log('✅ Order ID:', orderId)
    
    if (!orderId) {
      throw new Error('No order ID returned')
    }

    // 2. Create payment
    const paymentData = {
      order_id: orderId,
      user_id: userId,
      amount: cart.total,
      payment_method: 'CREDIT_CARD',
      currency: 'USD',
    }
    
    console.log('💳 Creating payment:', paymentData)
    const paymentResponse = await paymentApi.create(paymentData)
    console.log('✅ Payment response:', paymentResponse.data)
    
    const paymentId = paymentResponse.data.payment_id
    if (!paymentId) {
      throw new Error('No payment ID returned')
    }

    // 3. Process payment
    console.log('🔄 Processing payment:', paymentId)
    await paymentApi.process(paymentId)
    console.log('✅ Payment processed!')

    toast.success('🎉 Order placed successfully!')
    
    // Clear cart and redirect
    await cartApi.clearCart(userId)
    router.push('/orders')
    
  } catch (error: any) {
    console.error('❌ Checkout error:', error)
    
    // Check if order was already created but payment failed
    if (error.response?.data?.detail?.includes('Order not found')) {
      toast.error('Order created but payment failed. Please try again.')
    } else {
      const errorMsg = error.response?.data?.detail || error.message || 'Checkout failed'
      toast.error(`Checkout failed: ${errorMsg}`)
    }
  } finally {
    setCheckoutLoading(false)
  }

  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Loading cart...</p>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center px-4">
        <div className="w-32 h-32 bg-gray-100 rounded-full flex items-center justify-center mb-6">
          <ShoppingBag className="w-16 h-16 text-gray-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-800">Your cart is empty</h2>
        <p className="text-gray-500 mt-2">Start shopping to add items!</p>
        <Link href="/" className="mt-6 btn-primary">
          <ArrowLeft className="w-4 h-4" />
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl">
      <h1 className="text-3xl font-bold mb-8">Shopping Cart</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item: CartItem) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl shadow-lg p-4 flex justify-between items-center hover:shadow-xl transition-all"
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gray-100 rounded-xl flex items-center justify-center text-3xl">
                  📦
                </div>
                <div>
                  <h3 className="font-semibold">{item.product_name}</h3>
                  <p className="text-gray-500 text-sm">Qty: {item.quantity}</p>
                  <p className="text-indigo-600 font-bold">
                    ${(item.quantity * item.price).toFixed(2)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => removeItem(item.id)}
                className="p-2 hover:bg-red-50 rounded-full transition-colors"
              >
                <Trash2 className="w-5 h-5 text-red-500" />
              </button>
            </div>
          ))}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-lg p-6 sticky top-24">
            <h3 className="text-xl font-bold mb-4">Order Summary</h3>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-semibold">${cart.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Shipping</span>
                <span className="text-green-500 font-semibold">Free</span>
              </div>
              <div className="border-t pt-3">
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-indigo-600">
                    ${cart.total.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => router.push('/checkout')}
              className="w-full flex items-center justify-center gap-2 btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CreditCard className="w-5 h-5" />
              Proceed to Checkout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
