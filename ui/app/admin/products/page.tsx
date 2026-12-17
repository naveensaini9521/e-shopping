// ui/app/admin/products/page.tsx
"use client";

import { useEffect, useState } from "react";
import { productApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { Loader2, PlusCircle, ArrowLeft, Trash2, Edit, X } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", description: "", price: "", stock: "", images: [] as string[] });
  const [editingId, setEditingId] = useState<number | null>(null);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await productApi.getProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await productApi.createProduct({
        ...newProduct,
        price: Number(newProduct.price),
        stock: Number(newProduct.stock),
        category_id: null,
      });
      toast.success("Product created!");
      setShowAddForm(false);
      setNewProduct({ name: "", description: "", price: "", stock: "", images: [] });
      fetchProducts();
    } catch {
      toast.error("Failed to create product");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this product?")) return;
    try {
      await productApi.deleteProduct(id);
      toast.success("Deleted");
      setProducts(products.filter(p => p.id !== id));
    } catch {
      toast.error("Delete failed");
    }
  };

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;

  return (
    <div className="container mx-auto px-4 py-20 mt-10 max-w-6xl">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <Link href="/admin" className="flex items-center gap-2 text-indigo-600 mb-2 text-sm">
            <ArrowLeft className="w-4 h-4" /> Back to Admin
          </Link>
          <h1 className="text-3xl font-bold dark:text-white">Manage Products</h1>
        </div>
        <button onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700">
          <PlusCircle className="w-5 h-5" /> {showAddForm ? "Cancel" : "Add Product"}
        </button>
      </div>

      {showAddForm && (
        <form onSubmit={handleCreate} className="mb-8 rounded-2xl border bg-white p-6 shadow-sm dark:bg-gray-800 dark:border-gray-700 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input placeholder="Name" required value={newProduct.name} onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
          <input type="number" step="0.01" placeholder="Price" required value={newProduct.price} onChange={e => setNewProduct({ ...newProduct, price: e.target.value })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
          <input type="number" placeholder="Stock" required value={newProduct.stock} onChange={e => setNewProduct({ ...newProduct, stock: e.target.value })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
          <input placeholder="Description" value={newProduct.description} onChange={e => setNewProduct({ ...newProduct, description: e.target.value })} className="rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
          <button type="submit" className="col-span-full mt-2 rounded-lg bg-green-600 px-4 py-2 font-semibold text-white">Save Product</button>
        </form>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">ID</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Name</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Price</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Stock</th>
              <th className="px-6 py-4 text-right text-sm font-medium text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {products.map(p => (
              <tr key={p.id}>
                <td className="px-6 py-4 text-sm text-gray-500">#{p.id}</td>
                <td className="px-6 py-4 font-medium dark:text-white">{p.name}</td>
                <td className="px-6 py-4 text-sm dark:text-gray-300">${Number(p.price).toFixed(2)}</td>
                <td className="px-6 py-4 text-sm dark:text-gray-300">{p.stock}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => handleDelete(p.id)} className="text-red-500 hover:text-red-700 p-1">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {products.length === 0 && <p className="p-8 text-center text-gray-500">No products yet.</p>}
      </div>
    </div>
  );
}