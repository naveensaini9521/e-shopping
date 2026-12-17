"use client";
import { useEffect, useState } from "react";

export default function TrackingTimeline({ orderId }: { orderId: number }) {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/services?service=tracking&path=/api/tracking/${orderId}`)
      .then(res => res.json())
      .then(data => setEvents(data || []))
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, [orderId]);

  if (loading) return <div className="text-sm text-gray-500">Loading tracking info...</div>;
  if (events.length === 0) return <div className="text-sm text-gray-500">Tracking info not available yet.</div>;

  return (
    <div className="mt-4 space-y-4 border-l-2 border-indigo-200 pl-4">
      {events.map((event, idx) => (
        <div key={event.id} className="relative">
          {/* Timeline Dot */}
          <div className={`absolute -left-[21px] top-1 w-3 h-3 rounded-full ${idx === 0 ? 'bg-indigo-600 ring-4 ring-indigo-100' : 'bg-gray-300'}`} />
          
          <p className="font-semibold text-sm dark:text-white">{event.status}</p>
          <p className="text-xs text-gray-500">{new Date(event.timestamp).toLocaleString()}</p>
          {event.location && <p className="text-xs text-gray-400">📍 {event.location}</p>}
          {event.description && <p className="text-xs text-gray-400">{event.description}</p>}
        </div>
      ))}
    </div>
  );
}