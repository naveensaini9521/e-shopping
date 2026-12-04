// app/wishlist/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export default function WishlistPage() {
  const { isAuthenticated } = useAuth();
  const [wishlist, setWishlist] = useState<any[]>([]);

  useEffect(() => {
    if (!isAuthenticated) return;
    // Placeholder: in a real app you'd fetch from a wishlist API
    const saved = localStorage.getItem("wishlist");
    if (saved) setWishlist(JSON.parse(saved));
  }, [isAuthenticated]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Heart className="w-7 h-7 text-red-500" />
          My Wishlist
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-2">
          Items you've saved for later
        </p>
      </div>

      {wishlist.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Heart className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            Your wishlist is empty
          </h2>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            Save your favorite items to view them later
          </p>
          <Link
            href="/products"
            className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlist.map(item => (
            <div
              key={item.id}
              className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700"
            >
              <h3 className="font-semibold text-gray-900 dark:text-white">
                {item.name}
              </h3>
              <p className="text-indigo-600 dark:text-indigo-400 mt-1">
                ${item.price}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
