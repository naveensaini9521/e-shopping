// ui/app/products/page.tsx
"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ProductCard from "../components/ProductCard";
import { productApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";

function ProductsContent() {
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      
      if (searchQuery) {
        // Search via Meilisearch using the proxy
        const res = await fetch(`/api/services?service=search&path=/api/search?q=${encodeURIComponent(searchQuery)}`);
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : []);
      } else {
        // Fetch all products
        const res = await productApi.getProducts();
        setProducts(Array.isArray(res.data) ? res.data : []);
      }
    } catch (error) {
      console.error("Failed to load products:", error);
      toast.error("Failed to load products from the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [searchQuery]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 mt-16">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          {searchQuery ? `Search Results for "${searchQuery}"` : "All Products"}
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-2">
          {products.length} products available
        </p>
      </div>

      {products.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-800 rounded-2xl text-gray-500 dark:text-gray-400">
          No products found. Try a different search term.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="flex justify-center mt-32"><Loader2 className="w-8 h-8 animate-spin" /></div>}>
      <ProductsContent />
    </Suspense>
  );
}