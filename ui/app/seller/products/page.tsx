// ui/app/seller/store/page.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import { storeApi, productApi } from "@/lib/api";
import toast from "react-hot-toast";
import { 
  Store, Loader2, Save, ArrowLeft, Edit, PlusCircle, 
  Trash2, Package, Image as ImageIcon, X, Search
} from "lucide-react";
import Link from "next/link";
import type { Product } from "@/lib/types";

export default function SellerStorePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasStore, setHasStore] = useState(false);
  const [isEditing, setIsEditing] = useState(false); 
  
  // Store Data
  const [storeData, setStoreData] = useState({ name: "", description: "" });
  const [editData, setEditData] = useState({ name: "", description: "" });
  
  // Products Data
  const [products, setProducts] = useState<Product[]>([]);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Add Product Form State
  const [newProduct, setNewProduct] = useState({ 
    name: "", description: "", price: "", stock: "", images: [] as string[]
  });
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  // ✅ STRICTLY FILE UPLOAD (URL REMOVED)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (newProduct.images.length >= 10) return toast.error("Max 10 images");

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/services?service=media&path=/api/media/upload", { 
        method: "POST", 
        body: formData 
      });
      const data = await res.json();
      
      if (data.url) {
        setNewProduct((prev) => ({ ...prev, images: [...prev.images, data.url] }));
        toast.success("Image uploaded!");
      } else {
        toast.error(data.detail || data.error || "Upload failed");
      }
    } catch (error) {
      toast.error("Error uploading image");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveImage = (index: number) => {
    setNewProduct((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newProduct.images.length < 1) return toast.error("Please add at least 1 image");
    
    try {
      await productApi.createProduct({
        name: newProduct.name,
        description: newProduct.description,
        price: Number(newProduct.price),
        stock: Number(newProduct.stock),
        category_id: null, // Extend this if you add a category dropdown later
        images: newProduct.images,
      });
      toast.success("Product added successfully!");
      setShowAddProduct(false);
      setNewProduct({ name: "", description: "", price: "", stock: "", images: [] });
      
      const prodRes = await productApi.getMyProducts();
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to add product");
    }
  };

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

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;

  // ---------------------------------------------------------
  // VIEW 1: NO STORE YET (Create Form)
  // ---------------------------------------------------------
  if (!hasStore) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12 px-4 flex justify-center">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-8">
          <div className="flex flex-col items-center mb-8 text-center">
            <div className="h-20 w-20 bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center mb-4">
              <Store className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Register Your Store</h1>
            <p className="text-gray-500 mt-2">You need a store to start selling products.</p>
          </div>
          <form onSubmit={handleCreateStore} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Store Name *</label>
              <input type="text" required value={storeData.name} onChange={(e) => setStoreData({ ...storeData, name: e.target.value })} className="w-full rounded-xl border p-3 dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-indigo-500" placeholder="e.g. Naveen's Electronics" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
              <textarea value={storeData.description} onChange={(e) => setStoreData({ ...storeData, description: e.target.value })} className="w-full rounded-xl border p-3 dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-indigo-500" rows={3} placeholder="Tell customers about your store..." />
            </div>
            <button type="submit" disabled={saving} className="w-full flex justify-center items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3.5 text-white font-bold hover:bg-indigo-700 transition-colors shadow-sm">
              {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Store className="w-5 h-5" />} Create Store
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // VIEW 2 & 3: DASHBOARD / EDIT SETTINGS
  // ---------------------------------------------------------
  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen pt-20 pb-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        
        {/* Store Header Card */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl p-8 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 dark:bg-indigo-900/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
          
          {isEditing ? (
            <form onSubmit={handleUpdateStore} className="w-full max-w-2xl z-10">
              <h2 className="text-xl font-bold mb-4 dark:text-white">Edit Store Details</h2>
              <div className="space-y-4">
                <input type="text" required value={editData.name} onChange={(e) => setEditData({ ...editData, name: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-indigo-500" />
                <textarea value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-indigo-500" rows={2} />
                <div className="flex gap-3">
                  <button type="submit" disabled={saving} className="flex items-center gap-2 bg-green-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-green-700">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                  </button>
                  <button type="button" onClick={() => setIsEditing(false)} className="bg-gray-100 text-gray-700 px-6 py-2 rounded-lg font-medium hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300">
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center gap-6 z-10">
                <div className="h-20 w-20 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center shadow-inner">
                  <Store className="h-10 w-10 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">{storeData.name}</h1>
                  <p className="text-gray-500 mt-1 max-w-lg">{storeData.description || "No description provided."}</p>
                  <span className="inline-block mt-3 px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold uppercase tracking-wide">
                    Active Store
                  </span>
                </div>
              </div>
              <button onClick={() => setIsEditing(true)} className="z-10 flex items-center gap-2 px-5 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:hover:bg-gray-600 transition-colors shadow-sm">
                <Edit className="w-4 h-4" /> Edit Settings
              </button>
            </>
          )}
        </div>

        {/* Product Section */}
        <div className="flex flex-col sm:flex-row items-center justify-between mb-6 gap-4">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Package className="w-6 h-6 text-indigo-600" /> My Products ({products.length})
          </h2>
          <div className="flex gap-3 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" placeholder="Search products..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
              />
            </div>
            <button onClick={() => setShowAddProduct(true)} className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5 whitespace-nowrap">
              <PlusCircle className="w-5 h-5" /> Add Product
            </button>
          </div>
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-3xl border border-dashed border-gray-300 dark:border-gray-600">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">No products yet. Start building your catalog!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map(p => {
              const mainImage = p.images && p.images.length > 0 ? p.images[0] : null;
              return (
                <div key={p.id} className="group bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden">
                  <div className="relative h-48 bg-gray-50 dark:bg-gray-900 flex items-center justify-center overflow-hidden">
                    {mainImage ? (
                      <img src={mainImage} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <Package className="w-16 h-16 text-gray-300" />
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 z-10">
                      <button onClick={() => handleDeleteProduct(p.id)} className="p-3 bg-red-500 text-white rounded-full hover:bg-red-600"><Trash2 className="w-5 h-5" /></button>
                    </div>
                  </div>
                  <div className="p-5 flex flex-col flex-grow">
                    <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">ID: #{p.id}</span>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight mb-2 line-clamp-1">{p.name}</h3>
                    <div className="mt-auto pt-4 flex items-center justify-between border-t border-gray-100 dark:border-gray-700">
                      <span className="text-xl font-extrabold text-gray-900 dark:text-white">${Number(p.price).toFixed(2)}</span>
                      <span className="text-sm font-medium text-gray-500">{p.stock} in stock</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Product Modal Overlay */}
      {showAddProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Add New Product</h2>
                <p className="text-sm text-gray-500">List a new item in your store.</p>
              </div>
              <button onClick={() => setShowAddProduct(false)} className="p-2 text-gray-400 hover:text-gray-600 bg-gray-100 dark:bg-gray-700 rounded-full"><X className="w-5 h-5" /></button>
            </div>
            
            <form onSubmit={handleCreateProduct} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Product Name *</label>
                  <input type="text" required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Price ($) *</label>
                  <input type="number" step="0.01" required value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Stock Quantity *</label>
                  <input type="number" required value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>

                {/* ✅ FILE UPLOAD ONLY */}
                <div className="md:col-span-2 border-t border-gray-100 dark:border-gray-700 pt-5 mt-2">
                  <label className="block text-sm font-medium mb-2 dark:text-gray-300">Product Images (Min 1, Max 10) *</label>
                  <div className="flex items-center gap-4 mb-4">
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={handleFileUpload}
                      ref={fileInputRef}
                      disabled={isUploading || newProduct.images.length >= 10}
                      className="block w-full text-sm text-gray-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all cursor-pointer"
                    />
                    {isUploading && <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />}
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                    {newProduct.images.map((url, index) => (
                      <div key={index} className="relative group rounded-lg overflow-hidden border border-gray-200">
                        <img src={url} alt={`Preview`} className="w-full h-20 object-cover" />
                        <button type="button" onClick={() => handleRemoveImage(index)} className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100"><X className="w-3 h-3" /></button>
                      </div>
                    ))}
                    {newProduct.images.length === 0 && (
                      <div className="col-span-full py-4 text-center text-gray-400 border-2 border-dashed rounded-lg">
                        <ImageIcon className="w-6 h-6 mx-auto mb-1 opacity-50" />
                        <p className="text-xs">No images yet</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-1 dark:text-gray-300">Description</label>
                  <textarea rows={3} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
              </div>
              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setShowAddProduct(false)} className="px-6 py-2.5 rounded-lg text-gray-700 bg-gray-100 font-medium">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-6 py-2.5 rounded-lg text-white bg-indigo-600 font-medium hover:bg-indigo-700 shadow-sm disabled:opacity-50">Publish Product</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}