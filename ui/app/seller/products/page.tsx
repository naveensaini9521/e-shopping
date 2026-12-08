// ui/app/seller/products/page.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import { productApi, storeApi } from "@/lib/api";
import type { Product } from "@/lib/types";
import { 
  Loader2, PlusCircle, ArrowLeft, Store, Package, 
  Trash2, X, Search, Image as ImageIcon, Link as LinkIcon
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

export default function SellerProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [storeName, setStoreName] = useState<string>("Your Store");
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Form State
  const [newProduct, setNewProduct] = useState({ 
    name: "", description: "", price: "", stock: "", category_id: "", images: [] as string[]
  });
  
  // Upload State
  const [uploadMode, setUploadMode] = useState<"file" | "url">("file");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      try {
        const storeRes = await storeApi.getMyStore();
        if (storeRes.data?.name) setStoreName(storeRes.data.name);
      } catch (e) {}

      const prodRes = await productApi.getMyProducts();
      setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);

      const catRes = await productApi.getCategories();
      setCategories(catRes.data || []);
    } catch (error) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (newProduct.images.length >= 10) return toast.error("Max 10 images");

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      // ✅ CRITICAL FIX: Use the proxy path to route to the Media Service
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

  const handleAddUrl = () => {
    if (!imageUrlInput) return;
    if (newProduct.images.length >= 10) return toast.error("Max 10 images");
    
    setNewProduct((prev) => ({ ...prev, images: [...prev.images, imageUrlInput] }));
    setImageUrlInput("");
    toast.success("Image URL added!");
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
        category_id: newProduct.category_id ? Number(newProduct.category_id) : null,
        images: newProduct.images,
      });
      toast.success("Product created!");
      setShowAddForm(false);
      setNewProduct({ name: "", description: "", price: "", stock: "", category_id: "", images: [] });
      fetchData();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || "Failed to create product.");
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
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.id.toString().includes(searchQuery)
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600 mb-4" />
        <p className="text-gray-500 font-medium">Loading your inventory...</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen pt-20 pb-12">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 mb-2 font-medium">
              <ArrowLeft className="w-4 h-4" /> Back to Storefront
            </Link>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <Store className="w-8 h-8 text-indigo-600" />
              {storeName} Dashboard
            </h1>
            <p className="text-gray-500 mt-1">Manage, track, and add new products to your catalog.</p>
          </div>
          
          <div className="flex flex-wrap gap-3">
            <Link href="/seller/store" className="flex items-center gap-2 rounded-xl bg-white border border-gray-200 px-5 py-2.5 text-gray-700 font-medium hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700 transition-colors shadow-sm">
              <Store className="w-5 h-5" /> Manage Store
            </Link>
            <button onClick={() => setShowAddForm(true)} className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-white font-medium hover:bg-indigo-700 shadow-sm shadow-indigo-500/20 transition-all hover:-translate-y-0.5">
              <PlusCircle className="w-5 h-5" /> Add New Product
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-300">
            <span className="font-semibold text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-3 py-1 rounded-lg">
              Total: {products.length} Items
            </span>
          </div>
          
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" placeholder="Search by name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white" />
          </div>
        </div>

        {/* Products Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-600 p-12 text-center flex flex-col items-center justify-center">
            <Package className="w-16 h-16 text-gray-300 mb-4" />
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No products found</h3>
            <p className="text-gray-500 max-w-sm mb-6">Your inventory is empty. Start adding products to your store.</p>
            {!searchQuery && (
              <button onClick={() => setShowAddForm(true)} className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700">
                Add Your First Product
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredProducts.map((product) => {
              const mainImage = product.images && product.images.length > 0 ? product.images[0] : null;

              return (
                <div key={product.id} className="group bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden">
                  <div className="relative h-48 bg-gray-100 dark:bg-gray-900 flex items-center justify-center p-4 overflow-hidden">
                     {mainImage ? (
                       <img src={mainImage} alt={product.name} className="w-full h-full object-cover" />
                     ) : (
                       <Package className="w-16 h-16 text-gray-300 dark:text-gray-600" />
                     )}
                     <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
                       <span className={`px-2.5 py-1 text-xs font-bold rounded-full ${product.stock > 10 ? 'bg-green-100 text-green-700' : product.stock > 0 ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}`}>
                         {product.stock > 0 ? `${product.stock} in stock` : 'Out of Stock'}
                       </span>
                     </div>
                     <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 z-10">
                       <button onClick={() => handleDeleteProduct(product.id)} className="p-3 bg-red-500 text-white rounded-full hover:bg-red-600"><Trash2 className="w-5 h-5" /></button>
                     </div>
                  </div>
                  <div className="p-5 flex flex-col flex-grow">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">ID: #{product.id}</span>
                      <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 rounded">
                        {categories.find(c => c.id === product.category_id)?.name || "Uncategorized"}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight mb-1 line-clamp-1">
                      {product.name}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 flex-grow">
                      {product.description || "No description provided."}
                    </p>
                    <div className="mt-auto pt-4 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
                      <span className="text-2xl font-extrabold text-gray-900 dark:text-white">
                        ${Number(product.price).toFixed(2)}
                      </span>
                      <div className="flex gap-2">
                        <button onClick={() => handleDeleteProduct(product.id)} className="p-2 text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors" title="Delete">
                           <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Product Modal Overlay */}
      {showAddForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Add New Product</h2>
                <p className="text-sm text-gray-500">Fill in the details to list a new item in your store.</p>
              </div>
              <button onClick={() => setShowAddForm(false)} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white bg-gray-100 dark:bg-gray-700 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateProduct} className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Product Name *</label>
                  <input type="text" required value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Price ($) *</label>
                  <input type="number" step="0.01" required value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Stock Quantity *</label>
                  <input type="number" required value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category (Optional)</label>
                  <select value={newProduct.category_id} onChange={(e) => setNewProduct({ ...newProduct, category_id: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white">
                    <option value="">Select a category...</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                {/* IMAGE UPLOADER SECTION */}
                <div className="md:col-span-2 border-t border-gray-100 dark:border-gray-700 pt-5 mt-2">
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Product Images (Min 1, Max 10) *</label>
                    <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-lg">
                      <button type="button" onClick={() => setUploadMode("file")} className={`px-3 py-1 text-xs font-semibold rounded-md ${uploadMode === "file" ? "bg-white dark:bg-gray-800 shadow-sm" : "text-gray-500"}`}>Upload</button>
                      <button type="button" onClick={() => setUploadMode("url")} className={`px-3 py-1 text-xs font-semibold rounded-md ${uploadMode === "url" ? "bg-white dark:bg-gray-800 shadow-sm" : "text-gray-500"}`}>URL</button>
                    </div>
                  </div>

                  {uploadMode === "file" ? (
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
                  ) : (
                    <div className="flex gap-2 mb-4">
                      <input type="url" placeholder="https://example.com/image.jpg" value={imageUrlInput} onChange={(e) => setImageUrlInput(e.target.value)} className="flex-1 rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                      <button type="button" onClick={handleAddUrl} className="bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg font-semibold hover:bg-indigo-200">Add</button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {newProduct.images.map((url, index) => (
                      <div key={index} className="relative group rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                        <img src={url} alt={`Preview ${index}`} className="w-full h-24 object-cover" />
                        <button type="button" onClick={() => handleRemoveImage(index)} className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {newProduct.images.length === 0 && !isUploading && (
                      <div className="col-span-full py-6 text-center text-gray-400 border-2 border-dashed rounded-lg">
                        <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No images added yet</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                  <textarea rows={3} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} className="w-full rounded-lg border p-3 dark:bg-gray-700 dark:text-white" />
                </div>
              </div>

              <div className="mt-8 flex justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setShowAddForm(false)} className="px-6 py-2.5 rounded-lg text-gray-700 bg-gray-100">Cancel</button>
                <button type="submit" disabled={isUploading} className="px-6 py-2.5 rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-500/20 disabled:opacity-50">
                  Publish Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}