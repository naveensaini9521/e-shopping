// ui/app/vendors/[id]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { productApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import ProductCard from "@/app/components/ProductCard";
import { Loader2, Store } from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";

export default function VendorStorePage() {
  const { id } = useParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVendorProducts = async () => {
      try {
        // Pass store_id as a query param to the getProducts endpoint
        const res = await productApi.getProducts({ store_id: id });
        setProducts(Array.isArray(res.data) ? res.data : []);
      } catch (error) {
        toast.error("Failed to load vendor products");
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchVendorProducts();
  }, [id]);

  if (loading) {
    return <div className="flex justify-center mt-32"><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></div>;
  }

  return (
    <div className="container mx-auto px-4 py-8 mt-16">
      {/* Store Header */}
      <div className="mb-8 flex items-center gap-6 border-b pb-6 dark:border-gray-700">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-100 text-indigo-600 dark:bg-indigo-900 dark:text-indigo-400">
          <Store className="h-10 w-10" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Vendor Storefront</h1>
          <p className="text-gray-500 mt-1">Store ID: {id}</p>
        </div>
      </div>

      {/* Product Grid */}
      {products.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-800 rounded-2xl text-gray-500 dark:text-gray-400">
          This vendor has not added any products yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
      
      <div className="mt-8">
        <Link href="/products" className="text-indigo-600 hover:underline">
          ← Back to all products
        </Link>
      </div>
    </div>
  );
}