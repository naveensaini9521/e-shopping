// ui/app/products/page.tsx
"use client";

import { useEffect, useState } from "react";
import ProductCard from "../components/ProductCard";
import { productApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { Loader2, PlusCircle, X } from "lucide-react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";

export default function ProductsPage() {
  const { data: session } = useSession();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  
  // State for the "Add Product" form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    price: "",
    stock: "",
  });

  // Check roles for UI visibility
  const role = (session?.user as any)?.role;
  const canManageProducts = role === "admin" || role === "retailer";

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productApi.getProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Failed to load products:", error);
      toast.error("Failed to load products from the server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await productApi.createProduct({
        name: newProduct.name,
        description: newProduct.description,
        price: Number(newProduct.price),
        stock: Number(newProduct.stock),
        category_id: null, // Add category selection later
      });
      toast.success("Product created successfully!");
      setShowAddForm(false);
      setNewProduct({ name: "", description: "", price: "", stock: "" });
      fetchProducts(); // Refresh the list
    } catch (error) {
      console.error(error);
      toast.error("Failed to create product. Check your permissions.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 mt-16">
      
      {/* Header Section */}
      <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {canManageProducts ? "Manage Products" : "All Products"}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">
            {products.length} products available
          </p>
        </div>

        {/* Show Add button only for Admin/Retailer */}
        {canManageProducts && (
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700 transition"
          >
            {showAddForm ? <X className="w-5 h-5" /> : <PlusCircle className="w-5 h-5" />}
            {showAddForm ? "Cancel" : "Add Product"}
          </button>
        )}
      </div>

      {/* Add Product Form */}
      {showAddForm && canManageProducts && (
        <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <h2 className="mb-4 text-xl font-semibold dark:text-white">Add New Product</h2>
          <form onSubmit={handleCreateProduct} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text" placeholder="Product Name" required
              value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
              className="rounded-lg border p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <input
              type="number" placeholder="Price" required step="0.01"
              value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
              className="rounded-lg border p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <input
              type="number" placeholder="Stock" required
              value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })}
              className="rounded-lg border p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <input
              type="text" placeholder="Description"
              value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
              className="rounded-lg border p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
            <button type="submit" className="col-span-1 mt-2 rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700 sm:col-span-2">
              Save Product
            </button>
          </form>
        </div>
      )}

      {/* Product Grid */}
      {products.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 dark:bg-gray-800 rounded-2xl text-gray-500 dark:text-gray-400">
          No products found.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              canManage={canManageProducts}
              onUpdate={fetchProducts} 
            />
          ))}
        </div>
      )}
    </div>
  );
}