// ui/app/checkout/page.tsx
"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { cartApi, orderApi, paymentApi } from "@/lib/api";
import toast from "react-hot-toast";
import { 
  ArrowLeft, CreditCard, MapPin, ChevronRight, Lock, Shield, 
  CheckCircle, Loader2, Wallet, Smartphone, Building, CreditCard as CreditCardIcon
} from "lucide-react";
import Link from "next/link";

type PaymentMethodType = 'card' | 'paypal' | 'upi' | 'wallet';

function CheckoutPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status } = useSession();
  
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  
  // Address Form
  const [formData, setFormData] = useState({
    fullName: '', email: '', phone: '', addressLine1: '', 
    addressLine2: '', city: '', state: '', pincode: '', country: 'India',
  })

  // Payment State
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodType>('card')
  const [cardData, setCardData] = useState({ cardNumber: '', cardName: '', expiryDate: '', cvv: '' })
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Load either from URL (Buy Now) or from Cart API
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login?redirect=/checkout");
      return;
    }

    if (status !== "authenticated") return;

    const productId = searchParams.get("id");
    const productName = searchParams.get("name");
    const productPrice = searchParams.get("price");

    if (productId && productName && productPrice) {
      // Buy Now flow (Synthetic Cart)
      setCart({
        id: 0,
        total: Number(productPrice),
        items: [{
          id: 0, 
          product_id: Number(productId), 
          product_name: productName, 
          quantity: 1, 
          price: Number(productPrice),
        }]
      });
      setLoading(false);
    } else {
      // Cart Checkout flow
      loadCart();
    }
  }, [searchParams, status, router]);

  const loadCart = async () => {
    try {
      const res = await cartApi.getCart();
      if (!res.data || res.data.items?.length === 0) {
        router.push('/cart');
        toast.error('Your cart is empty');
        return;
      }
      setCart(res.data);
    } catch (error) {
      router.push('/cart');
      toast.error('Failed to load cart');
    } finally {
      setLoading(false);
    }
  }

  const formatCardNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const groups = cleaned.match(/.{1,4}/g)
    return groups ? groups.join(' ') : cleaned
  }

  const formatExpiry = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length >= 2) return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`
    return cleaned
  }

  const handleCardInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    if (name === 'cardNumber') setCardData(prev => ({ ...prev, cardNumber: formatCardNumber(value) }))
    else if (name === 'expiryDate') setCardData(prev => ({ ...prev, expiryDate: formatExpiry(value) }))
    else setCardData(prev => ({ ...prev, [name]: value }))
    
    if (cardErrors[name]) setCardErrors(prev => ({ ...prev, [name]: '' }))
  }

  const validateCard = () => {
    const newErrors: Record<string, string> = {}
    const cardNumber = cardData.cardNumber.replace(/\s/g, '')
    if (cardNumber.length < 16) newErrors.cardNumber = 'Enter a valid 16-digit card number'
    if (!cardData.cardName.trim()) newErrors.cardName = 'Name on card is required'
    const expiry = cardData.expiryDate.replace('/', '')
    if (expiry.length < 4) newErrors.expiryDate = 'Enter valid expiry (MM/YY)'
    if (cardData.cvv.length < 3) newErrors.cvv = 'Enter valid CVV'
    setCardErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required'
    if (!formData.email.trim()) newErrors.email = 'Email is required'
    if (!formData.addressLine1.trim()) newErrors.addressLine1 = 'Address is required'
    if (!formData.city.trim()) newErrors.city = 'City is required'
    if (!formData.pincode.trim()) newErrors.pincode = 'Pincode is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }))
  }

  const handlePlaceOrder = async () => {
    if (!cart || cart.items.length === 0) return toast.error('Cart is empty')
    if (selectedPaymentMethod === 'card' && !validateCard()) return

    setSubmitting(true)
    try {
      // 1. If it's a "Buy Now" (Synthetic Cart), push to real cart first
      if (cart.id === 0) {
        for (const item of cart.items) {
          await cartApi.addItem({
            product_id: item.product_id,
            quantity: item.quantity
          });
        }
      }

      // 2. Create Order (Backend fetches cart & calculates total)
      const orderData = {
        shipping_address: `${formData.addressLine1}, ${formData.addressLine2 || ''}, ${formData.city}, ${formData.state} - ${formData.pincode}, ${formData.country}`,
      }
      
      const orderResponse = await orderApi.create(orderData)
      const orderId = orderResponse.data.id
      const totalAmount = orderResponse.data.total_amount

      // 3. Create Payment
      const paymentData = {
        order_id: orderId,
        amount: totalAmount,
        payment_method: selectedPaymentMethod === 'card' ? 'CREDIT_CARD' : selectedPaymentMethod.toUpperCase(),
      }
      const paymentResponse = await paymentApi.create(paymentData)
      
      // 4. Process Payment
      await paymentApi.process(paymentResponse.data.id)

      // 5. Clear Cart
      await cartApi.clearCart()

      toast.success('🎉 Order placed successfully!')
      router.push(`/orders`)
      
    } catch (error: any) {
      console.error('Checkout error:', error)
      const detail = error.response?.data?.detail;
      if (Array.isArray(detail)) {
        toast.error(detail[0].msg)
      } else {
        toast.error(detail || 'Checkout failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>
  if (!cart) return null

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 pt-24">
      <div className="container mx-auto px-4 max-w-6xl">
        
        <div className="flex items-center gap-4 mb-8">
          <Link href="/cart" className="p-2 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-full transition text-gray-600 dark:text-gray-300">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-3xl font-bold dark:text-white">Checkout</h1>
        </div>

        {/* Progress Bar */}
        <div className="flex items-center gap-4 mb-8 bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
          <div className={`flex items-center gap-2 ${currentStep >= 1 ? 'text-indigo-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 1 ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}>
              {currentStep > 1 ? <CheckCircle className="w-5 h-5" /> : '1'}
            </div>
            <span className="font-medium hidden sm:block">Address</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200 dark:bg-gray-700">
            <div className={`h-0.5 transition-all ${currentStep >= 2 ? 'bg-indigo-600 w-full' : 'w-0'}`} />
          </div>
          <div className={`flex items-center gap-2 ${currentStep >= 2 ? 'text-indigo-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 2 ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}>
              2
            </div>
            <span className="font-medium hidden sm:block">Payment</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            
            {/* Step 1: Address */}
            {currentStep === 1 && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
                <h2 className="text-xl font-bold mb-6 flex items-center gap-2 dark:text-white">
                  <MapPin className="w-5 h-5 text-indigo-600" /> Shipping Address
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Full Name *</label>
                    <input type="text" name="fullName" value={formData.fullName} onChange={handleInputChange} className={`w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white ${errors.fullName ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                    {errors.fullName && <p className="text-red-500 text-sm mt-1">{errors.fullName}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email *</label>
                    <input type="email" name="email" value={formData.email} onChange={handleInputChange} className={`w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white ${errors.email ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                    {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Phone</label>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white border-gray-200 dark:border-gray-600" />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Address *</label>
                    <input type="text" name="addressLine1" value={formData.addressLine1} onChange={handleInputChange} className={`w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white ${errors.addressLine1 ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                    {errors.addressLine1 && <p className="text-red-500 text-sm mt-1">{errors.addressLine1}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">City *</label>
                    <input type="text" name="city" value={formData.city} onChange={handleInputChange} className={`w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white ${errors.city ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                    {errors.city && <p className="text-red-500 text-sm mt-1">{errors.city}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">State</label>
                    <input type="text" name="state" value={formData.state} onChange={handleInputChange} className="w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white border-gray-200 dark:border-gray-600" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Pincode *</label>
                    <input type="text" name="pincode" value={formData.pincode} onChange={handleInputChange} className={`w-full px-4 py-2.5 border rounded-xl dark:bg-gray-700 dark:text-white ${errors.pincode ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                    {errors.pincode && <p className="text-red-500 text-sm mt-1">{errors.pincode}</p>}
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button onClick={() => validateStep1() && setCurrentStep(2)} className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition">
                    Proceed to Payment <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Payment */}
            {currentStep === 2 && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
                <h2 className="text-xl font-bold mb-6 flex items-center gap-2 dark:text-white">
                  <CreditCard className="w-5 h-5 text-indigo-600" /> Payment Method
                </h2>

                <div className="grid grid-cols-4 gap-2 mb-6">
                  {[
                    { id: 'card', label: 'Card', icon: CreditCardIcon },
                    { id: 'paypal', label: 'PayPal', icon: Wallet },
                    { id: 'upi', label: 'UPI', icon: Smartphone },
                    { id: 'wallet', label: 'Wallet', icon: Building },
                  ].map((method) => {
                    const Icon = method.icon;
                    const isActive = selectedPaymentMethod === method.id;
                    return (
                      <button key={method.id} onClick={() => setSelectedPaymentMethod(method.id as PaymentMethodType)} className={`p-3 rounded-xl text-center transition-all ${isActive ? 'bg-indigo-50 border-2 border-indigo-500 text-indigo-600 dark:bg-indigo-900/30' : 'border-2 border-gray-200 dark:border-gray-700 hover:border-gray-300 text-gray-500'}`}>
                        <Icon className="w-6 h-6 mx-auto mb-1" />
                        <span className="text-xs font-medium">{method.label}</span>
                      </button>
                    )
                  })}
                </div>

                {selectedPaymentMethod === 'card' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium mb-1 dark:text-gray-300">Card Number *</label>
                      <div className="relative">
                        <CreditCardIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input type="text" name="cardNumber" value={cardData.cardNumber} onChange={handleCardInput} placeholder="1234 5678 9012 3456" maxLength={19} className={`w-full pl-10 pr-4 py-3 border rounded-xl dark:bg-gray-700 dark:text-white ${cardErrors.cardNumber ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                      </div>
                      {cardErrors.cardNumber && <p className="text-red-500 text-sm mt-1">{cardErrors.cardNumber}</p>}
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-1 dark:text-gray-300">Name on Card *</label>
                      <input type="text" name="cardName" value={cardData.cardName} onChange={handleCardInput} placeholder="John Doe" className={`w-full px-4 py-3 border rounded-xl dark:bg-gray-700 dark:text-white ${cardErrors.cardName ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                      {cardErrors.cardName && <p className="text-red-500 text-sm mt-1">{cardErrors.cardName}</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-1 dark:text-gray-300">Expiry Date *</label>
                        <input type="text" name="expiryDate" value={cardData.expiryDate} onChange={handleCardInput} placeholder="MM/YY" maxLength={5} className={`w-full px-4 py-3 border rounded-xl dark:bg-gray-700 dark:text-white ${cardErrors.expiryDate ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                        {cardErrors.expiryDate && <p className="text-red-500 text-sm mt-1">{cardErrors.expiryDate}</p>}
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-1 dark:text-gray-300">CVV *</label>
                        <input type="password" name="cvv" value={cardData.cvv} onChange={handleCardInput} placeholder="•••" maxLength={4} className={`w-full px-4 py-3 border rounded-xl dark:bg-gray-700 dark:text-white ${cardErrors.cvv ? 'border-red-500' : 'border-gray-200 dark:border-gray-600'}`} />
                        {cardErrors.cvv && <p className="text-red-500 text-sm mt-1">{cardErrors.cvv}</p>}
                      </div>
                    </div>
                  </div>
                )}

                {selectedPaymentMethod !== 'card' && (
                  <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-8 text-center">
                    <p className="text-gray-500">You will be redirected to complete payment.</p>
                  </div>
                )}

                <div className="flex gap-4 mt-8">
                  <button onClick={() => setCurrentStep(1)} className="px-6 py-3 border border-gray-200 dark:border-gray-700 rounded-xl font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition dark:text-white">
                    Back
                  </button>
                  <button onClick={handlePlaceOrder} disabled={submitting} className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition disabled:opacity-70">
                    {submitting ? <><Loader2 className="w-5 h-5 animate-spin" /> Processing...</> : <><Lock className="w-4 h-4" /> Pay ${Number(cart.total).toFixed(2)}</>}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 sticky top-24">
              <h3 className="text-lg font-bold mb-4 dark:text-white">Order Summary</h3>
              
              <div className="space-y-3 max-h-60 overflow-y-auto mb-4 pr-2">
                {cart.items.map((item: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-300 line-clamp-1">{item.quantity}x {item.product_name || `Product #${item.product_id}`}</span>
                    <span className="font-medium dark:text-white ml-2">${Number(item.quantity * item.price).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-100 dark:border-gray-700 pt-4 space-y-2">
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>Subtotal</span><span>${Number(cart.total).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-600 dark:text-gray-300">
                  <span>Shipping</span><span className="text-green-500">Free</span>
                </div>
                <div className="border-t border-gray-100 dark:border-gray-700 pt-2 flex justify-between font-bold text-lg dark:text-white">
                  <span>Total</span><span>${Number(cart.total).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>}>
      <CheckoutPageInner />
    </Suspense>
  )
}