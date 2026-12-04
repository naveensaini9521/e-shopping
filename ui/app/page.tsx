
'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import {
  Sparkles,
  ArrowRight,
  Filter,
  X,
  Search,
  RefreshCw,
} from 'lucide-react'

import ProductCard from './components/ProductCard'
import { storeApi } from '@/lib/api'
import { Product, Category } from '@/lib/types'

export default function Home() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [isLoading, setIsLoading] = useState(true)
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showFilters, setShowFilters] = useState(false)

  const [filters, setFilters] = useState({
    minPrice: '',
    maxPrice: '',
    inStock: false,
    onSale: false,
  })

  // Redirect only admin and retailer.
  // Customers and guests remain on the shopping homepage.
  useEffect(() => {
    if (status !== 'authenticated') return

    const role = session?.user?.role?.toLowerCase()

    if (role === 'admin') {
      router.replace('/admin')
    } else if (role === 'retailer') {
      router.replace('/seller/store')
    }
  }, [session, status, router])

  // Filter products by search term
  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) return products

    const search = searchTerm.toLowerCase()

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(search) ||
        product.description?.toLowerCase().includes(search)
    )
  }, [products, searchTerm])

  // Fetch products and categories
  const fetchData = useCallback(async () => {
    setIsLoading(true)

    try {
      const params = {
        category_id: selectedCategory || undefined,
        in_stock: filters.inStock || undefined,
        is_on_sale: filters.onSale || undefined,
        min_price: filters.minPrice || undefined,
        max_price: filters.maxPrice || undefined,
      }

      const [productsRes, categoriesRes] = await Promise.all([
        storeApi.getProducts(params),
        storeApi.getCategories(),
      ])

      setProducts(productsRes.data || [])
      setCategories(categoriesRes.data || [])
    } catch (error) {
      console.error('Failed to fetch data:', error)
    } finally {
      setIsLoading(false)
    }
  }, [selectedCategory, filters])

  // Fetch when category or filters change
  useEffect(() => {
    if (status === 'loading') return

    const timer = setTimeout(() => {
      fetchData()
    }, 500)

    return () => clearTimeout(timer)
  }, [status, fetchData])

  // Show loading screen while checking authentication
  // Admin and retailer are redirected to their dashboards.
  const role = session?.user?.role?.toLowerCase()
  const isDashboardRole = role === 'admin' || role === 'retailer'

  if (
    status === 'loading' ||
    (status === 'authenticated' && isDashboardRole)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">
            {status === 'loading'
              ? 'Checking your session...'
              : 'Redirecting to your dashboard...'}
          </p>
        </div>
      </div>
    )
  }

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-6">
          {/* Hero Skeleton */}
          <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-8 md:p-12 mb-10 animate-pulse">
            <div className="h-8 w-32 bg-white/20 rounded-full mb-4" />
            <div className="h-12 w-96 max-w-full bg-white/20 rounded-xl mb-4" />
            <div className="h-6 w-64 max-w-full bg-white/20 rounded-lg" />
          </div>

          {/* Products Skeleton */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl shadow-sm overflow-hidden animate-pulse"
              >
                <div className="h-48 bg-gray-200" />
                <div className="p-4">
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-3" />
                  <div className="h-6 bg-gray-200 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 overflow-x-hidden">
      {/* Top Bar */}
      <div className="bg-gray-900 text-white text-sm py-2">
        <div className="container mx-auto px-4 flex justify-between items-center">
          <span>🎉 Free shipping on orders over $50</span>

          <div className="hidden md:flex items-center gap-6">
            <span>📞 1-800-SHOP</span>
            <span>🌐 Track Order</span>
            <span>💬 Live Chat</span>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 p-8 md:p-12 mb-10">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyek0zNiAyNHYySDI0di0yaDEyeiIvPjwvZz48L2c+PC9zdmc+')] opacity-10" />

          <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="flex-1 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-1.5 rounded-full text-white/90 text-sm mb-4">
                <Sparkles size={14} className="text-yellow-300" />
                <span>{products.length} Products Available</span>
              </div>

              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4 leading-tight">
                Discover Premium <br />
                <span className="text-yellow-300">Tech Essentials</span>
              </h1>

              <p className="text-white/80 text-lg max-w-xl mb-6 mx-auto lg:mx-0">
                Shop with confidence. Real-time stock availability.
              </p>

              <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
                <Link
                  href="#products"
                  className="bg-white text-indigo-600 px-8 py-3 rounded-xl font-semibold hover:shadow-xl transition-all hover:scale-105 flex items-center gap-2"
                >
                  Browse Products <ArrowRight size={18} />
                </Link>

                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="bg-white/20 backdrop-blur-sm text-white px-8 py-3 rounded-xl font-semibold hover:bg-white/30 transition-all flex items-center gap-2"
                >
                  <Filter size={18} />
                  Filters
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full lg:w-auto">
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center border border-white/10">
                <div className="text-2xl font-bold text-white">
                  {products.length}
                </div>
                <div className="text-white/70 text-sm">Total Products</div>
              </div>

              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center border border-white/10">
                <div className="text-2xl font-bold text-white">
                  {products.filter((p) => p.is_in_stock).length}
                </div>
                <div className="text-white/70 text-sm">In Stock</div>
              </div>
            </div>
          </div>
        </section>

        {/* Search Bar */}
        <div className="relative mb-8">
          <div className="relative max-w-2xl mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />

            <input
              type="text"
              placeholder="Search products by name, category, or brand..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />

            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Categories */}
        <section className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900">Categories</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                selectedCategory === null
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              }`}
            >
              All
            </button>

            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-100'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </section>

        {/* Filters Panel */}
        {showFilters && (
          <div className="bg-white rounded-xl p-6 mb-8 shadow-lg border border-gray-100 animate-slide-down">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-800">Filters</h3>

              <button
                onClick={() => setShowFilters(false)}
                className="p-1 hover:bg-gray-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="text-sm text-gray-600 block mb-1">
                  Min Price
                </label>
                <input
                  type="number"
                  placeholder="$0"
                  value={filters.minPrice}
                  onChange={(e) =>
                    setFilters({ ...filters, minPrice: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="text-sm text-gray-600 block mb-1">
                  Max Price
                </label>
                <input
                  type="number"
                  placeholder="$9999"
                  value={filters.maxPrice}
                  onChange={(e) =>
                    setFilters({ ...filters, maxPrice: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center">
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={filters.inStock}
                    onChange={(e) =>
                      setFilters({ ...filters, inStock: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  In Stock Only
                </label>
              </div>

              <div className="flex items-center">
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={filters.onSale}
                    onChange={(e) =>
                      setFilters({ ...filters, onSale: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  On Sale
                </label>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                onClick={fetchData}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition"
              >
                Apply Filters
              </button>

              <button
                onClick={() => {
                  setFilters({
                    minPrice: '',
                    maxPrice: '',
                    inStock: false,
                    onSale: false,
                  })
                  setSelectedCategory(null)
                }}
                className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium hover:bg-gray-200 transition"
              >
                Reset All
              </button>
            </div>
          </div>
        )}

        {/* Products Section */}
        <section id="products">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                Featured Products
              </h2>
              <p className="text-sm text-gray-500">
                {filteredProducts.length} products available
              </p>
            </div>

            <button
              onClick={fetchData}
              className="text-sm text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-gray-100">
              <div className="text-6xl mb-4">🔍</div>
              <h3 className="text-xl font-semibold text-gray-800">
                No products found
              </h3>
              <p className="text-gray-500 mt-2">
                Try adjusting your filters or search terms
              </p>

              <button
                onClick={() => {
                  setSearchTerm('')
                  setFilters({
                    minPrice: '',
                    maxPrice: '',
                    inStock: false,
                    onSale: false,
                  })
                  setSelectedCategory(null)
                }}
                className="mt-4 text-indigo-600 font-medium hover:underline"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onUpdate={fetchData}
                />
              ))}
            </div>
          )}
        </section>

        {/* Newsletter */}
        <section className="mt-10 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-8 text-center text-white">
          <h3 className="text-2xl font-bold mb-2">
            Subscribe to Our Newsletter
          </h3>
          <p className="text-white/80 mb-6">
            Get notified about new products and restocks.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your email"
              className="flex-1 px-4 py-3 rounded-xl text-gray-800 focus:outline-none"
            />

            <button className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-semibold hover:shadow-xl transition-all hover:scale-105">
              Subscribe
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
