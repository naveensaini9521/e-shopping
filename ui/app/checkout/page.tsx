// app/checkout/page.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { cartApi, orderApi, paymentApi } from '@/lib/api'
import { Cart, CartItem } from '@/lib/types'
import toast from 'react-hot-toast'
import { 
  ArrowLeft, CreditCard, Truck, MapPin, User, Phone, 
  Mail, ChevronRight, Lock, Shield, CheckCircle,
  Loader2, Wallet, Smartphone, Building, Calendar,
  CreditCard as CreditCardIcon, ChevronDown, Plus,
  Trash2, Edit2, Star
} from 'lucide-react'
import Link from 'next/link'

// Payment method types
type PaymentMethodType = 'card' | 'paypal' | 'upi' | 'wallet'

interface SavedCard {
  id: string
  last4: string
  brand: string
  expMonth: string
  expYear: string
  isDefault: boolean
}

export default function CheckoutPage() {
  const router = useRouter()
  const [cart, setCart] = useState<Cart | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [currentStep, setCurrentStep] = useState(1)
  
  // Address form
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
  })

  // Payment state
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethodType>('card')
  const [selectedCard, setSelectedCard] = useState<string | null>(null)
  const [showNewCardForm, setShowNewCardForm] = useState(false)
  const [saveCard, setSaveCard] = useState(true)
  
  // Card form
  const [cardData, setCardData] = useState({
    cardNumber: '',
    cardName: '',
    expiryDate: '',
    cvv: '',
  })
  
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  
  const userId = 1

  // Saved cards (mock data - in real app, fetch from API)
  const [savedCards, setSavedCards] = useState<SavedCard[]>([
    { id: '1', last4: '4242', brand: 'Visa', expMonth: '12', expYear: '2026', isDefault: true },
    { id: '2', last4: '8888', brand: 'Mastercard', expMonth: '08', expYear: '2025', isDefault: false },
  ])

  // Card input refs for formatting
  const cardNumberRef = useRef<HTMLInputElement>(null)
  const expiryRef = useRef<HTMLInputElement>(null)
  const cvvRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    loadCart()
  }, [])

  const loadCart = async () => {
    try {
      const res = await cartApi.getCart(userId)
      if (!res.data || res.data.items?.length === 0) {
        router.push('/cart')
        toast.error('Cart is empty')
        return
      }
      setCart(res.data)
    } catch (error) {
      console.error('Failed to load cart:', error)
      router.push('/cart')
      toast.error('Failed to load cart')
    } finally {
      setLoading(false)
    }
  }

  // Card formatting functions
  const formatCardNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const groups = cleaned.match(/.{1,4}/g)
    return groups ? groups.join(' ') : cleaned
  }

  const formatExpiry = (value: string) => {
    const cleaned = value.replace(/\D/g, '')
    if (cleaned.length >= 2) {
      return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}`
    }
    return cleaned
  }

  const getCardBrand = (number: string) => {
    const cleaned = number.replace(/\s/g, '')
    if (cleaned.startsWith('4')) return { name: 'Visa', color: '#1a1f71' }
    if (cleaned.startsWith('5')) return { name: 'Mastercard', color: '#eb001b' }
    if (cleaned.startsWith('3')) return { name: 'Amex', color: '#006fcf' }
    if (cleaned.startsWith('6')) return { name: 'Discover', color: '#ff6000' }
    return null
  }

  const handleCardInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    
    if (name === 'cardNumber') {
      const formatted = formatCardNumber(value)
      setCardData(prev => ({ ...prev, cardNumber: formatted }))
      
      // Auto-detect card brand
      const brand = getCardBrand(value)
      if (brand) {
        // You could show brand icon here
      }
    } else if (name === 'expiryDate') {
      const formatted = formatExpiry(value)
      setCardData(prev => ({ ...prev, expiryDate: formatted }))
    } else {
      setCardData(prev => ({ ...prev, [name]: value }))
    }
    
    if (cardErrors[name]) {
      setCardErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const validateCard = () => {
    const newErrors: Record<string, string> = {}
    
    const cardNumber = cardData.cardNumber.replace(/\s/g, '')
    if (cardNumber.length < 16) {
      newErrors.cardNumber = 'Please enter a valid card number'
    }
    
    if (!cardData.cardName.trim()) {
      newErrors.cardName = 'Name on card is required'
    }
    
    const expiry = cardData.expiryDate.replace('/', '')
    if (expiry.length < 4) {
      newErrors.expiryDate = 'Please enter a valid expiry date'
    } else {
      const month = parseInt(expiry.slice(0, 2))
      const year = parseInt(expiry.slice(2))
      const currentYear = new Date().getFullYear() % 100
      const currentMonth = new Date().getMonth() + 1
      
      if (month < 1 || month > 12) {
        newErrors.expiryDate = 'Invalid month'
      } else if (year < currentYear || (year === currentYear && month < currentMonth)) {
        newErrors.expiryDate = 'Card has expired'
      }
    }
    
    if (cardData.cvv.length < 3) {
      newErrors.cvv = 'Please enter a valid CVV'
    }
    
    setCardErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required'
    if (!formData.email.trim()) newErrors.email = 'Email is required'
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required'
    if (!formData.addressLine1.trim()) newErrors.addressLine1 = 'Address is required'
    if (!formData.city.trim()) newErrors.city = 'City is required'
    if (!formData.state.trim()) newErrors.state = 'State is required'
    if (!formData.pincode.trim()) newErrors.pincode = 'Pincode is required'
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }))
    }
  }

  const handleNextStep = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2)
    }
  }

  const handleBackStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handlePlaceOrder = async () => {
    if (!cart || cart.items.length === 0) {
      toast.error('Cart is empty')
      return
    }

    // If using card, validate
    if (selectedPaymentMethod === 'card' && !selectedCard && !validateCard()) {
      return
    }

    setSubmitting(true)
    try {
      // Create order
      const orderData = {
        user_id: userId,
        cart_id: cart.id,
        total_amount: cart.total,
        shipping_address: `${formData.addressLine1}, ${formData.addressLine2 || ''}, ${formData.city}, ${formData.state} - ${formData.pincode}, ${formData.country}`,
        items: cart.items.map((item: CartItem) => ({
          product_id: item.product_id,
          product_name: item.product_name,
          quantity: item.quantity,
          price: item.price,
        })),
      }
      
      const orderResponse = await orderApi.create(orderData)
      const orderId = orderResponse.data.order_id

      // Get payment method string
      let paymentMethod = 'CREDIT_CARD'
      if (selectedPaymentMethod === 'paypal') paymentMethod = 'PAYPAL'
      else if (selectedPaymentMethod === 'upi') paymentMethod = 'UPI'
      else if (selectedPaymentMethod === 'wallet') paymentMethod = 'CREDIT_CARD'

      // Create payment
      const paymentData = {
        order_id: orderId,
        user_id: userId,
        amount: cart.total,
        payment_method: paymentMethod,
        currency: 'USD',
      }
      
      const paymentResponse = await paymentApi.create(paymentData)
      const paymentId = paymentResponse.data.payment_id

      // Process payment
      await paymentApi.process(paymentId)

      // Clear cart
      await cartApi.clearCart(userId)

      toast.success('🎉 Order placed successfully!')
      router.push(`/order-confirmation/${orderId}`)
      
    } catch (error: any) {
      console.error('❌ Checkout error:', error)
      const errorMsg = error.response?.data?.detail || error.message || 'Checkout failed'
      toast.error(errorMsg)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500">Loading checkout...</p>
        </div>
      </div>
    )
  }

  if (!cart || cart.items.length === 0) {
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/cart" className="p-2 hover:bg-gray-100 rounded-full transition">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-3xl font-bold">Checkout</h1>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center gap-4 mb-8 bg-white p-4 rounded-xl shadow-sm">
          <div className={`flex items-center gap-2 ${currentStep >= 1 ? 'text-indigo-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 1 ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}>
              {currentStep > 1 ? <CheckCircle className="w-5 h-5" /> : '1'}
            </div>
            <span className="font-medium">Address</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200">
            <div className={`h-0.5 transition-all ${currentStep >= 2 ? 'bg-indigo-600 w-full' : 'w-0'}`} />
          </div>
          <div className={`flex items-center gap-2 ${currentStep >= 2 ? 'text-indigo-600' : 'text-gray-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep >= 2 ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}>
              2
            </div>
            <span className="font-medium">Payment</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2">
            {currentStep === 1 && (
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-indigo-600" />
                  Shipping Address
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleInputChange}
                        placeholder="John Doe"
                        className={`w-full pl-10 pr-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                          errors.fullName ? 'border-red-500' : 'border-gray-200'
                        }`}
                      />
                    </div>
                    {errors.fullName && (
                      <p className="text-red-500 text-sm mt-1">{errors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        placeholder="john@example.com"
                        className={`w-full pl-10 pr-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                          errors.email ? 'border-red-500' : 'border-gray-200'
                        }`}
                      />
                    </div>
                    {errors.email && (
                      <p className="text-red-500 text-sm mt-1">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Phone <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="+1 234 567 890"
                        className={`w-full pl-10 pr-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                          errors.phone ? 'border-red-500' : 'border-gray-200'
                        }`}
                      />
                    </div>
                    {errors.phone && (
                      <p className="text-red-500 text-sm mt-1">{errors.phone}</p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address Line 1 <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="addressLine1"
                      value={formData.addressLine1}
                      onChange={handleInputChange}
                      placeholder="123 Main Street"
                      className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                        errors.addressLine1 ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    {errors.addressLine1 && (
                      <p className="text-red-500 text-sm mt-1">{errors.addressLine1}</p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Address Line 2 (Optional)
                    </label>
                    <input
                      type="text"
                      name="addressLine2"
                      value={formData.addressLine2}
                      onChange={handleInputChange}
                      placeholder="Apartment, Suite, etc."
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="New York"
                      className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                        errors.city ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    {errors.city && (
                      <p className="text-red-500 text-sm mt-1">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      State <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="state"
                      value={formData.state}
                      onChange={handleInputChange}
                      placeholder="NY"
                      className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                        errors.state ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    {errors.state && (
                      <p className="text-red-500 text-sm mt-1">{errors.state}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pincode <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="pincode"
                      value={formData.pincode}
                      onChange={handleInputChange}
                      placeholder="10001"
                      className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                        errors.pincode ? 'border-red-500' : 'border-gray-200'
                      }`}
                    />
                    {errors.pincode && (
                      <p className="text-red-500 text-sm mt-1">{errors.pincode}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Country
                    </label>
                    <select
                      name="country"
                      value={formData.country}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option>India</option>
                      <option>United States</option>
                      <option>United Kingdom</option>
                      <option>Canada</option>
                      <option>Australia</option>
                    </select>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    onClick={handleNextStep}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-semibold hover:shadow-lg transition"
                  >
                    Proceed to Payment <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                  Payment Method
                </h2>

                {/* Payment Method Tabs */}
                <div className="grid grid-cols-4 gap-2 mb-6">
                  {[
                    { id: 'card', label: 'Card', icon: CreditCardIcon },
                    { id: 'paypal', label: 'PayPal', icon: Wallet },
                    { id: 'upi', label: 'UPI', icon: Smartphone },
                    { id: 'wallet', label: 'Wallet', icon: Building },
                  ].map((method) => {
                    const Icon = method.icon
                    const isActive = selectedPaymentMethod === method.id
                    return (
                      <button
                        key={method.id}
                        onClick={() => {
                          setSelectedPaymentMethod(method.id as PaymentMethodType)
                          if (method.id !== 'card') {
                            setShowNewCardForm(false)
                          }
                        }}
                        className={`p-3 rounded-xl text-center transition-all ${
                          isActive
                            ? 'bg-indigo-50 border-2 border-indigo-500 text-indigo-600'
                            : 'border-2 border-gray-200 hover:border-gray-300 text-gray-500'
                        }`}
                      >
                        <Icon className="w-6 h-6 mx-auto mb-1" />
                        <span className="text-xs font-medium">{method.label}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Card Payment */}
                {selectedPaymentMethod === 'card' && (
                  <div>
                    {/* Saved Cards */}
                    {savedCards.length > 0 && (
                      <div className="mb-4">
                        <p className="text-sm font-medium text-gray-700 mb-2">Select saved card</p>
                        <div className="space-y-2">
                          {savedCards.map((card) => (
                            <div
                              key={card.id}
                              onClick={() => {
                                setSelectedCard(card.id)
                                setShowNewCardForm(false)
                              }}
                              className={`flex items-center justify-between p-3 border rounded-xl cursor-pointer transition ${
                                selectedCard === card.id
                                  ? 'border-indigo-500 bg-indigo-50'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-6 bg-gray-800 rounded flex items-center justify-center text-white text-[8px] font-bold">
                                  {card.brand}
                                </div>
                                <div>
                                  <p className="font-medium">•••• {card.last4}</p>
                                  <p className="text-xs text-gray-500">
                                    Expires {card.expMonth}/{card.expYear}
                                  </p>
                                </div>
                                {card.isDefault && (
                                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                                    Default
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button className="p-1 hover:bg-gray-100 rounded">
                                  <Edit2 className="w-4 h-4 text-gray-400" />
                                </button>
                                <button className="p-1 hover:bg-gray-100 rounded">
                                  <Trash2 className="w-4 h-4 text-gray-400" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Add New Card */}
                    {!selectedCard || showNewCardForm ? (
                      <div className="border rounded-xl p-4">
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="font-semibold">
                            {showNewCardForm ? 'Add New Card' : 'Enter Card Details'}
                          </h3>
                          {savedCards.length > 0 && !showNewCardForm && (
                            <button
                              onClick={() => setShowNewCardForm(true)}
                              className="text-sm text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                            >
                              <Plus className="w-4 h-4" />
                              Add New Card
                            </button>
                          )}
                          {showNewCardForm && (
                            <button
                              onClick={() => {
                                setShowNewCardForm(false)
                                setSelectedCard(savedCards[0]?.id || null)
                                setCardData({ cardNumber: '', cardName: '', expiryDate: '', cvv: '' })
                              }}
                              className="text-sm text-gray-500 hover:text-gray-700"
                            >
                              Cancel
                            </button>
                          )}
                        </div>

                        {/* Card Form */}
                        <div className="space-y-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Card Number <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                              <CreditCardIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                              <input
                                ref={cardNumberRef}
                                type="text"
                                name="cardNumber"
                                value={cardData.cardNumber}
                                onChange={handleCardInput}
                                placeholder="1234 5678 9012 3456"
                                maxLength={19}
                                className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                                  cardErrors.cardNumber ? 'border-red-500' : 'border-gray-200'
                                }`}
                              />
                              {cardData.cardNumber && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                  <div className="w-10 h-6 bg-gray-800 rounded flex items-center justify-center text-white text-[8px] font-bold">
                                    {getCardBrand(cardData.cardNumber)?.name || 'Card'}
                                  </div>
                                </div>
                              )}
                            </div>
                            {cardErrors.cardNumber && (
                              <p className="text-red-500 text-sm mt-1">{cardErrors.cardNumber}</p>
                            )}
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Name on Card <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              name="cardName"
                              value={cardData.cardName}
                              onChange={handleCardInput}
                              placeholder="John Doe"
                              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                                cardErrors.cardName ? 'border-red-500' : 'border-gray-200'
                              }`}
                            />
                            {cardErrors.cardName && (
                              <p className="text-red-500 text-sm mt-1">{cardErrors.cardName}</p>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Expiry Date <span className="text-red-500">*</span>
                              </label>
                              <div className="relative">
                                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <input
                                  ref={expiryRef}
                                  type="text"
                                  name="expiryDate"
                                  value={cardData.expiryDate}
                                  onChange={handleCardInput}
                                  placeholder="MM/YY"
                                  maxLength={5}
                                  className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                                    cardErrors.expiryDate ? 'border-red-500' : 'border-gray-200'
                                  }`}
                                />
                              </div>
                              {cardErrors.expiryDate && (
                                <p className="text-red-500 text-sm mt-1">{cardErrors.expiryDate}</p>
                              )}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                CVV <span className="text-red-500">*</span>
                              </label>
                              <input
                                ref={cvvRef}
                                type="password"
                                name="cvv"
                                value={cardData.cvv}
                                onChange={handleCardInput}
                                placeholder="•••"
                                maxLength={4}
                                className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${
                                  cardErrors.cvv ? 'border-red-500' : 'border-gray-200'
                                }`}
                              />
                              {cardErrors.cvv && (
                                <p className="text-red-500 text-sm mt-1">{cardErrors.cvv}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id="saveCard"
                              checked={saveCard}
                              onChange={(e) => setSaveCard(e.target.checked)}
                              className="w-4 h-4 text-indigo-600 rounded"
                            />
                            <label htmlFor="saveCard" className="text-sm text-gray-600">
                              Save this card for future purchases
                            </label>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="border rounded-xl p-4 bg-gray-50/30">
                        <p className="text-sm text-gray-600">
                          Using saved card ending in <span className="font-medium">•••• {savedCards.find(c => c.id === selectedCard)?.last4}</span>
                        </p>
                        <button
                          onClick={() => {
                            setSelectedCard(null)
                            setShowNewCardForm(true)
                          }}
                          className="text-sm text-indigo-600 hover:text-indigo-700 mt-2"
                        >
                          Use a different card
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* PayPal */}
                {selectedPaymentMethod === 'paypal' && (
                  <div className="border rounded-xl p-6 text-center">
                    <Wallet className="w-16 h-16 text-blue-600 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold">Pay with PayPal</h3>
                    <p className="text-sm text-gray-500 mb-4">
                      You will be redirected to PayPal to complete your payment
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-400">
                      <img src="https://www.paypalobjects.com/webstatic/mktg/logo/pp_cc_mark_37x23.jpg" alt="PayPal" className="h-6" />
                      <span>Secure checkout with PayPal</span>
                    </div>
                  </div>
                )}

                {/* UPI */}
                {selectedPaymentMethod === 'upi' && (
                  <div className="border rounded-xl p-6">
                    <h3 className="font-semibold mb-4">Pay with UPI</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {['Google Pay', 'PhonePe', 'Paytm', 'Amazon Pay'].map((app) => (
                        <button
                          key={app}
                          className="p-3 border rounded-xl hover:border-indigo-500 transition text-center"
                        >
                          <div className="w-10 h-10 bg-gray-100 rounded-full mx-auto mb-2 flex items-center justify-center">
                            <Smartphone className="w-5 h-5 text-gray-600" />
                          </div>
                          <span className="text-sm">{app}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Wallet */}
                {selectedPaymentMethod === 'wallet' && (
                  <div className="border rounded-xl p-6 text-center">
                    <Building className="w-16 h-16 text-indigo-600 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold">Pay with Wallet</h3>
                    <p className="text-sm text-gray-500 mb-4">
                      Balance: $250.00
                    </p>
                    <div className="flex items-center justify-center gap-2 text-sm text-green-600">
                      <CheckCircle className="w-4 h-4" />
                      <span>Wallet balance available</span>
                    </div>
                  </div>
                )}

                <div className="flex gap-4 mt-6">
                  <button
                    onClick={handleBackStep}
                    className="px-6 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition"
                  >
                    Back
                  </button>
                  <button
                    onClick={handlePlaceOrder}
                    disabled={submitting}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-semibold hover:shadow-lg transition disabled:opacity-70"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        Place Order
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-lg p-6 sticky top-24">
              <h3 className="text-lg font-bold mb-4">Order Summary</h3>
              
              <div className="space-y-3 max-h-60 overflow-y-auto mb-4">
                {cart.items.map((item: CartItem) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="text-gray-600">
                      {item.quantity}x {item.product_name}
                    </span>
                    <span className="font-medium">
                      ${(item.quantity * item.price).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span>${cart.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Shipping</span>
                  <span className="text-green-600">Free</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax</span>
                  <span>$0.00</span>
                </div>
                <div className="border-t pt-2 flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span className="text-indigo-600">${cart.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm text-gray-500">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-green-500" />
                  <span>Secure checkout • 100% protected</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-gray-400" />
                  <span>Your payment is encrypted</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}