// ui/app/components/ProductCard.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingCart, Heart, Zap } from "lucide-react";
import { cartApi } from "@/lib/api";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import type { Product } from "@/lib/types";

interface ProductCardProps {
  product: Product;
  canManage?: boolean;
  onUpdate?: () => void;
}

export default function ProductCard({ product }: ProductCardProps) {
  const router = useRouter();
  const { status } = useSession();
  const [isAdding, setIsAdding] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);

  const mainImage =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images[0]
      : null;

  const requireLogin = () => {
    if (status !== "authenticated") {
      toast.error("Please log in to continue");
      router.push(`/login?redirect=/products/${product.id}`);
      return false;
    }
    return true;
  };

  const handleAddToCart = async () => {
    if (!requireLogin()) return;
    setIsAdding(true);
    try {
      await cartApi.addItem({ product_id: Number(product.id), quantity: 1 });
      toast.success(`${product.name} added to cart!`);
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to add to cart");
    } finally {
      setIsAdding(false);
    }
  };

  const handleBuyNow = () => {
    if (!requireLogin()) return;
    const query = new URLSearchParams({
      id: product.id.toString(),
      name: product.name,
      price: Number(product.price).toFixed(2),
      image: mainImage || "",
    }).toString();
    router.push(`/checkout?${query}`);
  };

  const toggleWishlist = async () => {
    if (!requireLogin()) return;
    try {
      if (isWishlisted) {
        await fetch(`/api/services?service=cart&path=/api/wishlist/${product.id}`, {
          method: "DELETE",
        });
        toast.success("Removed from Wishlist");
      } else {
        await fetch(`/api/services?service=cart&path=/api/wishlist/${product.id}`, {
          method: "POST",
        });
        toast.success("Added to Wishlist");
      }
      setIsWishlisted(!isWishlisted);
    } catch {
      toast.error("Wishlist action failed");
    }
  };

  const isOutOfStock = product.stock <= 0;

  return (
    <div className="group relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden hover:shadow-xl transition-all flex flex-col">

      {/* Clickable image */}
      <Link
        href={`/products/${product.id}`}
        className="relative h-56 bg-gray-50 dark:bg-gray-900 flex items-center justify-center overflow-hidden"
      >
        {mainImage ? (
          <img
            src={mainImage}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <span className="text-6xl">📦</span>
        )}

        {isOutOfStock && (
          <div className="absolute inset-0 bg-white/60 dark:bg-black/60 flex items-center justify-center">
            <span className="bg-red-500 text-white px-4 py-2 rounded-full font-bold text-sm uppercase">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      {/* Wishlist */}
      <button
        onClick={toggleWishlist}
        className="absolute top-3 right-3 p-2 bg-white/90 dark:bg-gray-800/90 rounded-full shadow text-gray-400 hover:text-red-500 z-10"
        aria-label="Wishlist"
      >
        <Heart
          className={`w-5 h-5 ${isWishlisted ? "fill-red-500 text-red-500" : ""}`}
        />
      </button>

      <div className="p-5 flex flex-col flex-grow">
        <Link href={`/products/${product.id}`}>
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
            {product.category?.name || "Uncategorized"}
          </span>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight mb-2 line-clamp-2 hover:text-indigo-600">
            {product.name}
          </h3>
        </Link>

        <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 flex-grow">
          {product.description || "No description available."}
        </p>

        <div className="mt-auto">
          <div className="flex items-baseline gap-2 mb-4">
            <span className="text-2xl font-extrabold text-gray-900 dark:text-white">
              ${Number(product.price).toFixed(2)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleAddToCart}
              disabled={isAdding || isOutOfStock}
              className="flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 font-semibold rounded-xl hover:bg-indigo-100 disabled:opacity-50 text-sm"
            >
              <ShoppingCart className="w-4 h-4" /> Add
            </button>
            <button
              onClick={handleBuyNow}
              disabled={isOutOfStock}
              className="flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 text-sm"
            >
              <Zap className="w-4 h-4" /> Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}