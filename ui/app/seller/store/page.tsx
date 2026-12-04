// ui/app/seller/store/page.tsx
"use client";

import { useEffect, useState } from "react";
import { storeApi, productApi } from "@/lib/api";
import toast from "react-hot-toast";
import { Store, Loader2, Save, ArrowLeft, Edit, PlusCircle, Trash2, Package } from "lucide-react";
import type { Product } from "@/lib/types";

export default function SellerStorePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasStore, setHasStore] = useState(false);
  const [isEditing, setIsEditing] = useState(false); 
  
  const [storeData, setStoreData] = useState({ name: "", description: "" });
  const [editData, setEditData] = useState({ name: "", description: "" });
  
  const [products, setProducts] = useState<Product[]>([]);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", price: "", stock: "", description: "" });

  // Load Store and Products
  useEffect(() => {
    const init = async () => {
      try {
        const storeRes = await storeApi.getMyStore();
        setHasStore(true);
        setStoreData({ name: storeRes.data.name, description: storeRes.data.description || "" });
        setEditData({ name: storeRes.data.name, description: storeRes.data.description || "" });

        const prodRes = await productApi.getMyProducts();
        setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
      } catch (error) {
        setHasStore(false);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // Create Store
  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await storeApi.createStore(storeData);
      toast.success("Store created successfully!");
      setHasStore(true);
      setStoreData({ name: res.data.name, description: res.data.description });
      setEditData({ name: res.data.name, description: res.data.description });
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to create store");
    } finally {
      setSaving(false);
    }
  };

  // Update Store
  const handleUpdateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await storeApi.updateMyStore(editData);
      toast.success("Store details updated!");
      setStoreData(editData);
      setIsEditing(false);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to update store");
    } finally {
      setSaving(false);
    }
  };

  // Create Product
  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await productApi.createProduct({
        name: newProduct.name,
        description: newProduct.description,
        price: Number(newProduct.price),
        stock: Number(newProduct.stock),
        category_id: null,
      });
      toast.success("Product added successfully!");
      setShowAddProduct(false);
      setNewProduct({ name: "", price: "", stock: "", description: "" });
      
      // Refresh products
      const prodRes = await productApi.getMyProducts();
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
    } catch (error: any) {
      // Show the exact error from Python
      const msg = error.response?.data?.detail || "Failed to add product";
      toast.error(msg);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: number) => {
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      await productApi.deleteProduct(id);
      toast.success("Product deleted");
      setProducts(products.filter(p => p.id !== id));
    } catch (error) {
      toast.error("Failed to delete product");
    }
  };

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-8 h-8 animate-spin" /></div>;

  // ---------------------------------------------------------
  // VIEW 1: NO STORE YET (Create Form)
  // ---------------------------------------------------------
  if (!hasStore) {
    return (
      <div className="container mx-auto mt-16 max-w-2xl px-4">
        <div className="rounded-2xl border bg-white p-8 shadow-sm dark:bg-gray-800 dark:border-gray-700">
          <div className="flex flex-col items-center mb-6 text-center">
            <div className="h-16 w-16 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center mb-4">
              <Store className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
            </div>
            <h1 className="text-3xl font-bold dark:text-white">Register Your Store</h1>
            <p className="text-gray-500 mt-2">You need a store to start selling products.</p>
          </div>
          <form onSubmit={handleCreateStore} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Store Name</label>
              <input type="text" required value={storeData.name} onChange={(e) => setStoreData({ ...storeData, name: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
              <textarea value={storeData.description} onChange={(e) => setStoreData({ ...storeData, description: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-gray-700 dark:text-white" rows={4} />
            </div>
            <button type="submit" disabled={saving} className="w-full flex justify-center items-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-white font-semibold hover:bg-indigo-700">
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Store className="w-5 h-5" />} Create Store
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // VIEW 2: STORE DASHBOARD (Default View)
  // ---------------------------------------------------------
  if (!isEditing) {
    return (
      <div className="container mx-auto mt-16 px-4 max-w-5xl pb-12">
        {/* Store Header */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center">
              <Store className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold dark:text-white">{storeData.name}</h1>
              <p className="text-gray-500">{storeData.description}</p>
            </div>
          </div>
          <button onClick={() => setIsEditing(true)} className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 dark:border-gray-600 dark:text-white dark:hover:bg-gray-700">
            <Edit className="w-4 h-4" /> Edit Settings
          </button>
        </div>

        {/* Product Section */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold dark:text-white">My Products ({products.length})</h2>
          <button onClick={() => setShowAddProduct(!showAddProduct)} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
            <PlusCircle className="w-4 h-4" /> Add Product
          </button>
        </div>

        {/* Add Product Form */}
        {showAddProduct && (
          <form onSubmit={handleCreateProduct} className="mb-6 bg-gray-50 dark:bg-gray-800 p-4 rounded-xl border dark:border-gray-700 grid grid-cols-1 sm:grid-cols-2 gap-4">
             <input type="text" placeholder="Product Name" required value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} className="p-2 border rounded dark:bg-gray-700 dark:text-white" />
             <input type="number" placeholder="Price" required value={newProduct.price} onChange={e => setNewProduct({...newProduct, price: e.target.value})} className="p-2 border rounded dark:bg-gray-700 dark:text-white" />
             <input type="number" placeholder="Stock" required value={newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: e.target.value})} className="p-2 border rounded dark:bg-gray-700 dark:text-white" />
             <input type="text" placeholder="Description" value={newProduct.description} onChange={e => setNewProduct({...newProduct, description: e.target.value})} className="p-2 border rounded dark:bg-gray-700 dark:text-white" />
             <button type="submit" className="col-span-full bg-green-600 text-white p-2 rounded hover:bg-green-700">Save Product</button>
          </form>
        )}

        {/* Product List */}
        {products.length === 0 ? (
          <div className="text-center py-16 bg-gray-50 dark:bg-gray-800 rounded-xl border border-dashed dark:border-gray-700">
            <Package className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No products yet. Click "Add Product" to start selling.</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Product</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Price</th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Stock</th>
                  <th className="px-4 py-3 text-right text-sm font-medium text-gray-500">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {products.map(p => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-sm font-medium dark:text-white">{p.name}</td>
                    <td className="px-4 py-3 text-sm dark:text-gray-300">${p.price}</td>
                    <td className="px-4 py-3 text-sm dark:text-gray-300">{p.stock}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleDeleteProduct(p.id)} className="text-red-500 hover:text-red-700 p-1">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------
  // VIEW 3: EDIT SETTINGS (Only shows when isEditing = true)
  // ---------------------------------------------------------
  return (
    <div className="container mx-auto mt-16 max-w-2xl px-4 pb-12">
      <button onClick={() => setIsEditing(false)} className="flex items-center gap-2 text-indigo-600 mb-6 hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>
      
      <div className="rounded-2xl border bg-white p-8 shadow-sm dark:bg-gray-800 dark:border-gray-700">
        <h1 className="text-2xl font-bold dark:text-white mb-6">Edit Store Settings</h1>
        
        <form onSubmit={handleUpdateStore} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Store Name</label>
            <input type="text" required value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-gray-700 dark:text-white" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
            <textarea value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} className="mt-1 w-full rounded-lg border p-2 dark:bg-gray-700 dark:text-white" rows={4} />
          </div>
          <button type="submit" disabled={saving} className="w-full flex justify-center items-center gap-2 rounded-lg bg-green-600 px-4 py-3 text-white font-semibold hover:bg-green-700">
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />} Save Changes
          </button>
        </form>
      </div>
    </div>
  );
}