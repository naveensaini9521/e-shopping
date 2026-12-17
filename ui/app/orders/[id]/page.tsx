// ui/app/orders/[id]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Truck } from "lucide-react";

export default function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(
          `/api/services?service=tracking&path=/api/tracking/${id}`
        );
        const data = await res.json();
        setEvents(Array.isArray(data) ? data : []);
      } catch {
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-20 max-w-3xl mt-10">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-indigo-600 mb-6 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Orders
      </button>

      <h1 className="text-3xl font-bold dark:text-white mb-6 flex items-center gap-2">
        <Truck className="w-7 h-7 text-indigo-600" /> Order #{id} Tracking
      </h1>

      {events.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-8 text-center border border-gray-100 dark:border-gray-700">
          <p className="text-gray-500">No tracking events yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((ev, i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4"
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold dark:text-white">{ev.status}</span>
                <span className="text-xs text-gray-500">
                  {new Date(ev.timestamp).toLocaleString()}
                </span>
              </div>
              {ev.location && (
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  📍 {ev.location}
                </p>
              )}
              {ev.description && (
                <p className="text-sm text-gray-500 mt-1">{ev.description}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-8">
        <Link
          href="/orders"
          className="text-indigo-600 font-semibold hover:underline"
        >
          ← Back to My Orders
        </Link>
      </div>
    </div>
  );
}