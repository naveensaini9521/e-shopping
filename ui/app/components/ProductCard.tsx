// ui/app/components/ProductCard.tsx
'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ShoppingCart, Edit, Trash2, Check, X, Store } from 'lucide-react'
import { Product } from '@/lib/types'
import { productApi } from '@/lib/api'
import toast from 'react-hot-toast'

interface ProductCardProps {
  product: Product
  canManage?: boolean
  onUpdate?: () => void
}

export default function ProductCard({ product, canManage = false, onUpdate }: ProductCardProps) {
  const [isAdding, setIsAdding] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  
  const [editPrice, setEditPrice] = useState(product.price.toString())
  const [editStock, setEditStock] = useState(product.stock.toString())

  const availableStock = product.stock || 0
  const isOutOfStock = availableStock <= 0
  const isLowStock = availableStock > 0 && availableStock <= 5

  // Vendor Data (Fetched from the backend via schemas.py)
  const storeName = product.store?.name || "Unknown Store"
  const storeLink = product.store?.id ? `/vendors/${product.store.id}` : "#"

  const handleAddToCart = async () => {
    if (isOutOfStock) return toast.error('Out of stock')
    setIsAdding(true)
    setTimeout(() => {
      toast.success(`${product.name} added to cart!`)
      setIsAdding(false)
    }, 500)
  }

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      await productApi.deleteProduct(product.id)
      toast.success("Product deleted")
      if (onUpdate) onUpdate()
    } catch (error) {
      toast.error("Failed to delete product")
    }
  }

  const handleSaveEdit = async () => {
    try {
      await productApi.updateProduct(product.id, {
        name: product.name,
        description: product.description || "",
        price: Number(editPrice),
        stock: Number(editStock),
        category_id: product.category_id || null
      })
      toast.success("Product updated")
      setIsEditing(false)
      if (onUpdate) onUpdate()
    } catch (error) {
      toast.error("Failed to update product")
    }
  }

  return (
    <div className="group relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-xl transition-all duration-300">
      
      {canManage && !isEditing && (
        <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <button onClick={() => setIsEditing(true)} className="p-2 bg-white rounded-full text-blue-600 shadow hover:bg-blue-50">
            <Edit className="w-4 h-4" />
          </button>
          <button onClick={handleDelete} className="p-2 bg-white rounded-full text-red-600 shadow hover:bg-red-50">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="relative h-48 bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 flex items-center justify-center">
        <span className="text-6xl transition-transform duration-500 group-hover:scale-110">
          {product.images?.[0] || '📦'}
        </span>
      </div>

      <div className="p-4">
        {/* Vendor Store Link */}
        <div className="mb-2">
          <Link href={storeLink} className="inline-flex items-center gap-1 text-xs font-bold text-indigo-500 hover:text-indigo-700 transition-colors">
            <Store className="w-3 h-3" />
            {storeName}
          </Link>
        </div>

        <h3 className="font-semibold text-gray-800 dark:text-white line-clamp-2">
          {product.name}
        </h3>
        
        {isEditing ? (
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-xs text-gray-500">Price</label>
              <input type="number" step="0.01" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} className="w-full border rounded p-1 text-sm dark:bg-gray-700 dark:text-white" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Stock</label>
              <input type="number" value={editStock} onChange={(e) => setEditStock(e.target.value)} className="w-full border rounded p-1 text-sm dark:bg-gray-700 dark:text-white" />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSaveEdit} className="flex-1 bg-green-600 text-white py-1 rounded text-sm flex justify-center items-center gap-1"><Check className="w-3 h-3"/> Save</button>
              <button onClick={() => setIsEditing(false)} className="flex-1 bg-gray-200 text-gray-700 py-1 rounded text-sm flex justify-center items-center gap-1"><X className="w-3 h-3"/> Cancel</button>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                ${Number(product.price ?? 0).toFixed(2)}
              </span>
            </div>

            <div className={`mt-2 flex items-center gap-2 text-sm ${isOutOfStock ? 'text-red-500' : isLowStock ? 'text-orange-500' : 'text-green-500'}`}>
              <span>{isOutOfStock ? '🔴' : isLowStock ? '🟠' : '🟢'}</span>
              <span className="font-medium">
                {isOutOfStock ? 'Out of Stock' : isLowStock ? `Only ${availableStock} left` : 'In Stock'}
              </span>
            </div>

            <button
              onClick={handleAddToCart}
              disabled={isAdding || isOutOfStock}
              className={`w-full mt-4 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold transition-all hover:scale-[1.02] disabled:opacity-50 ${
                isOutOfStock 
                  ? 'bg-gray-200 text-gray-500 dark:bg-gray-700 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:shadow-lg'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{isAdding ? 'Adding...' : isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  )
}