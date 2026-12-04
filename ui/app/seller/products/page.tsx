"use client";

import { useEffect, useState } from "react";
import { productApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { Loader2, PlusCircle, ArrowLeft, Store } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import ProductCard from "@/app/components/ProductCard";

export default function SellerProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  
  // Added category_id to state
  const [newProduct, setNewProduct] = useState({ 
    name: "", description: "", price: 0, stock: 0, category_id: "" 
  });

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productApi.getMyProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      toast.error("Failed to load your products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    // Fetch categories for the dropdown
    productApi.getCategories().then(res => setCategories(res.data)).catch(console.error);
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await productApi.createProduct({
        name: newProduct.name,
        description: newProduct.description,
        price: Number(newProduct.price),
        stock: Number(newProduct.stock),
        category_id: newProduct.category_id ? Number(newProduct.category_id) : null,
      });
      toast.success("Product created!");
      setShowAddForm(false);
      setNewProduct({ name: "", description: "", price: 0, stock: 0, category_id: "" });
      fetchProducts();
    } catch (error: any) {
      const msg = error.response?.data?.detail || "Failed to create product.";
      toast.error(msg); // This will show "You must register a store first" if they haven't
    }
  };

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-8 h-8 animate-spin" /></div>;

  return (
    <div className="container mx-auto px-4 py-8 mt-16">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <Link href="/" className="flex items-center gap-2 text-indigo-600 mb-2"><ArrowLeft className="w-4 h-4"/> Back to Store</Link>
          <h1 className="text-3xl font-bold dark:text-white">Seller Dashboard: My Products</h1>
        </div>
        
        <div className="flex gap-2">
          <Link href="/seller/store" className="flex items-center gap-2 rounded-xl bg-gray-600 px-4 py-2 text-white hover:bg-gray-700">
            <Store className="w-5 h-5" /> Manage Store
          </Link>
          <button onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">
            <PlusCircle className="w-5 h-5" /> {showAddForm ? "Cancel" : "Add Product"}
          </button>
        </div>
      </div>

      {showAddForm && (
        <div className="mb-8 rounded-2xl border bg-white p-6 shadow-sm dark:bg-gray-800 dark:border-gray-700">
          <h2 className="mb-4 text-xl font-semibold dark:text-white">Add New Product</h2>
          <form onSubmit={handleCreateProduct} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input type="text" placeholder="Product Name" required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
            <input type="number" placeholder="Price" required step="0.01" value={newProduct.price || ""} onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
            <input type="number" placeholder="Stock" required value={newProduct.stock || ""} onChange={(e) => setNewProduct({ ...newProduct, stock: Number(e.target.value) })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
            
            {/* Category Dropdown */}
            <select 
              value={newProduct.category_id} 
              onChange={(e) => setNewProduct({ ...newProduct, category_id: e.target.value })}
              className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white"
            >
              <option value="">Select Category (Optional)</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>

            <input type="text" placeholder="Description" value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="rounded-lg border p-2 sm:col-span-2 dark:bg-gray-700 dark:text-white" />
            <button type="submit" className="col-span-1 mt-2 rounded-lg bg-green-600 px-4 py-2 font-semibold text-white sm:col-span-2">Save Product</button>
          </form>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} canManage onUpdate={fetchProducts} />
        ))}
      </div>
    </div>
  );
}