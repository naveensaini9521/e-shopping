// ui/app/wishlist/page.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";

export default function WishlistPage() {
  const { status } = useSession();
  const [wishlist, setWishlist] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWishlist = async () => {
    try {
      // Fetch wishlist IDs
      const res = await fetch("/api/services?service=cart&path=/api/wishlist/");
      const data = await res.json();
      const ids = data.items || [];

      // Fetch full product details for each ID
      const products = await Promise.all(
        ids.map(async (id: number) => {
          const prodRes = await fetch(`/api/services?service=product&path=/api/products/${id}`);
          return prodRes.ok ? prodRes.json() : null;
        })
      );
      setWishlist(products.filter(Boolean));
    } catch (error) {
      toast.error("Failed to load wishlist");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === "authenticated") fetchWishlist();
    else if (status === "unauthenticated") setLoading(false);
  }, [status]);

  const removeFromWishlist = async (productId: number) => {
    try {
      await fetch(`/api/services?service=cart&path=/api/wishlist/${productId}`, { method: "DELETE" });
      setWishlist(wishlist.filter(p => p.id !== productId));
      toast.success("Removed from wishlist");
    } catch (error) {
      toast.error("Failed to remove");
    }
  };

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;

  return (
    <div className="container mx-auto px-4 py-20 mt-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Heart className="w-7 h-7 text-red-500" /> My Wishlist
        </h1>
      </div>

      {wishlist.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Heart className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Your wishlist is empty</h2>
          <Link href="/products" className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700">
            <ShoppingBag className="w-4 h-4" /> Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlist.map(item => (
            <div key={item.id} className="bg-white dark:bg-gray-800 rounded-2xl p-4 border border-gray-100 dark:border-gray-700 flex flex-col">
              <div className="h-40 bg-gray-100 dark:bg-gray-900 rounded-lg mb-4 overflow-hidden">
                {item.images?.[0] ? (
                  <img src={item.images[0]} alt={item.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl">📦</div>
                )}
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white line-clamp-1">{item.name}</h3>
              <p className="text-indigo-600 font-bold mt-1">${Number(item.price).toFixed(2)}</p>
              <button 
                onClick={() => removeFromWishlist(item.id)}
                className="mt-auto pt-4 text-sm text-red-500 font-medium hover:underline text-left"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}