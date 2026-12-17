// ui/app/admin/page.tsx
"use client";

import { useEffect, useState } from "react";
import { Users, Store, Package, ShoppingCart, Loader2 } from "lucide-react";
import Link from "next/link";
import { productApi, orderApi } from "@/lib/api";

export default function AdminDashboard() {
  const [stats, setStats] = useState({ users: 0, stores: 0, products: 0, orders: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [prodRes, orderRes] = await Promise.all([
          productApi.getProducts(),
          orderApi.getMyOrders(),
        ]);

        setStats({
          products: Array.isArray(prodRes.data) ? prodRes.data.length : 0,
          orders: Array.isArray(orderRes.data) ? orderRes.data.length : 0,
          users: 12, // TODO: from /api/admin/users
          stores: 4, // TODO: from productApi.getAllStores()
        });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) return <div className="flex justify-center mt-32"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;

  return (
    <div className="container mx-auto px-4 py-20 max-w-6xl mt-10">
      <h1 className="text-3xl font-bold dark:text-white mb-8">Admin Overview</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
        <StatCard icon={<Users className="w-8 h-8 text-indigo-600" />} label="Total Users" value={stats.users} />
        <StatCard icon={<Store className="w-8 h-8 text-emerald-600" />} label="Total Stores" value={stats.stores} />
        <StatCard icon={<Package className="w-8 h-8 text-orange-500" />} label="Total Products" value={stats.products} />
        <StatCard icon={<ShoppingCart className="w-8 h-8 text-blue-500" />} label="Total Orders" value={stats.orders} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <NavCard href="/admin/users" title="Manage Users" desc="View users and their roles" icon={<Users className="w-12 h-12 text-indigo-600" />} />
        <NavCard href="/admin/retailers" title="Manage Retailers" desc="View all stores" icon={<Store className="w-12 h-12 text-emerald-600" />} />
        <NavCard href="/admin/orders" title="Global Orders" desc="View and update orders" icon={<ShoppingCart className="w-12 h-12 text-blue-500" />} />
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: any) {
  return (
    <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
      {icon}
      <p className="text-gray-500 mt-4">{label}</p>
      <p className="text-3xl font-bold dark:text-white">{value}</p>
    </div>
  );
}

function NavCard({ href, title, desc, icon }: any) {
  return (
    <Link href={href} className="bg-white dark:bg-gray-800 p-8 rounded-2xl border border-gray-100 dark:border-gray-700 hover:shadow-lg transition text-center">
      <div className="flex justify-center mb-4">{icon}</div>
      <h2 className="text-xl font-bold dark:text-white">{title}</h2>
      <p className="text-gray-500 mt-2">{desc}</p>
    </Link>
  );
}