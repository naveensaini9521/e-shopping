// ui/app/track-order/page.tsx
"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, Package, Loader2 } from "lucide-react";
import TrackingTimeline from "@/app/components/TrackingTimeline";
import Link from "next/link";

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get("id");

  if (!orderId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh]">
        <Package className="w-16 h-16 text-gray-300 mb-4" />
        <h2 className="text-2xl font-bold dark:text-white">Order ID Missing</h2>
        <p className="text-gray-500 mt-2">We could not find the order you are looking for.</p>
        <Link href="/orders" className="mt-6 px-6 py-2 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700">
          Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-12 pt-24">
      <div className="container mx-auto px-4 max-w-3xl">
        
        <button 
          onClick={() => router.back()} 
          className="flex items-center gap-2 text-indigo-600 mb-6 hover:underline font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Orders
        </button>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-8">
          <div className="text-center mb-8">
            <Package className="w-16 h-16 text-indigo-500 mx-auto mb-4" />
            <h1 className="text-3xl font-bold dark:text-white">Track Order #{orderId}</h1>
            <p className="text-gray-500 mt-2">Follow the journey of your package.</p>
          </div>

          <div className="max-w-md mx-auto">
            <TrackingTimeline orderId={Number(orderId)} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="flex justify-center mt-32"><Loader2 className="w-8 h-8 animate-spin" /></div>}>
      <TrackOrderContent />
    </Suspense>
  );
}