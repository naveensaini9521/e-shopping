// ui/app/admin/retailers/page.tsx
"use client";

import { useEffect, useState } from "react";
import { Store, Loader2, Trash2, Package, X } from "lucide-react";
import { storeApi, productApi } from "@/lib/api";
import toast from "react-hot-toast";

export default function AdminRetailersPage() {
  const [stores, setStores] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedStore, setSelectedStore] = useState<any | null>(null);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const loadStores = async () => {
    try {
      const res = await storeApi.getAllStores();
      setStores(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to load retailers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStores();
  }, []);

  const viewStore = async (store: any) => {
    setSelectedStore(store);
    setLoadingProducts(true);
    try {
      const res = await storeApi.getStoreProducts(store.id);
      setStoreProducts(Array.isArray(res.data) ? res.data : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to load store products");
      setStoreProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  const deleteStore = async (id: number) => {
    if (!confirm("Delete this store? Its products will be unlinked.")) return;
    try {
      await storeApi.deleteStore(id);
      toast.success("Store deleted");
      setSelectedStore(null);
      loadStores();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Delete failed");
    }
  };

  const deleteProduct = async (productId: number) => {
    if (!confirm("Delete this product?")) return;
    try {
      await productApi.deleteProduct(productId);
      toast.success("Product deleted");
      setStoreProducts(storeProducts.filter((p) => p.id !== productId));
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Delete failed");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold dark:text-white mb-8">Registered Retailers</h1>

      {stores.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
          <Store className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">No stores registered yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {stores.map((store) => (
            <div
              key={store.id}
              className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold dark:text-white truncate">{store.name}</h3>
                  <p className="text-sm text-gray-500 truncate">
                    {store.description || "No description"}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => viewStore(store)}
                  className="flex-1 bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700"
                >
                  View Details
                </button>
                <button
                  onClick={() => deleteStore(store.id)}
                  className="p-2 text-red-500 bg-red-50 rounded-lg hover:bg-red-100"
                  title="Delete store"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Store details modal */}
      {selectedStore && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold dark:text-white">
                {selectedStore.name}
              </h2>
              <button
                onClick={() => setSelectedStore(null)}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-gray-500 mb-6">{selectedStore.description || "No description"}</p>

            <h3 className="font-bold mb-3 dark:text-white flex items-center gap-2">
              <Package className="w-5 h-5 text-indigo-600" /> Store Products
            </h3>

            {loadingProducts ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
              </div>
            ) : storeProducts.length === 0 ? (
              <p className="text-gray-500">No products in this store.</p>
            ) : (
              <div className="space-y-2">
                {storeProducts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 p-3 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <Package className="w-5 h-5 text-gray-400" />
                      <div>
                        <p className="font-medium dark:text-white">{p.name}</p>
                        <p className="text-xs text-gray-500">
                          ${Number(p.price).toFixed(2)} · Stock: {p.stock}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteProduct(p.id)}
                      className="text-red-500 hover:text-red-700 p-1"
                      title="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}