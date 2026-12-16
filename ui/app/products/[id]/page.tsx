// ui/app/products/[id]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { productApi, cartApi } from "@/lib/api";
import toast from "react-hot-toast";
import {
  Star, Loader2, ShoppingCart, Heart, Zap, ArrowLeft, Package,
} from "lucide-react";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { status } = useSession();

  const [product, setProduct] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [similar, setSimilar] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const fetchProduct = async () => {
    try {
      const prodRes = await productApi.getProduct(Number(id));
      const p = prodRes.data;
      setProduct(p);

      // Reviews
      try {
        const revRes = await fetch(
          `/api/services?service=product&path=/api/reviews/${id}`
        );
        const revData = await revRes.json();
        setReviews(Array.isArray(revData) ? revData : []);
      } catch {
        setReviews([]);
      }

      // Similar products (same category)
      try {
        const simRes = await productApi.getProducts({
          category_id: p.category_id,
          limit: 4,
        });
        const list = Array.isArray(simRes.data) ? simRes.data : [];
        setSimilar(list.filter((x: any) => x.id !== p.id).slice(0, 4));
      } catch {
        setSimilar([]);
      }
    } catch {
      toast.error("Failed to load product");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchProduct();
  }, [id]);

  const requireLogin = () => {
    if (status !== "authenticated") {
      toast.error("Please log in to continue");
      router.push(`/login?redirect=/products/${id}`);
      return false;
    }
    return true;
  };

  const addToCart = async () => {
    if (!requireLogin()) return;
    try {
      await cartApi.addItem({ product_id: product.id, quantity: 1 });
      toast.success("Added to cart!");
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Failed to add");
    }
  };

  const buyNow = () => {
    if (!requireLogin()) return;
    const query = new URLSearchParams({
      id: String(product.id),
      name: product.name,
      price: Number(product.price).toFixed(2),
      image: product.images?.[0] || "",
    }).toString();
    router.push(`/checkout?${query}`);
  };

  const addToWishlist = async () => {
    if (!requireLogin()) return;
    try {
      await fetch(
        `/api/services?service=cart&path=/api/wishlist/${product.id}`,
        { method: "POST" }
      );
      toast.success("Added to wishlist");
    } catch {
      toast.error("Wishlist failed");
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireLogin()) return;
    setSubmitting(true);
    try {
      await fetch(`/api/services?service=product&path=/api/reviews/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      toast.success("Review submitted");
      setComment("");
      fetchProduct();
    } catch {
      toast.error("Review failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center mt-32">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!product) {
    return <div className="text-center mt-32 text-gray-500">Product not found.</div>;
  }

  const images = Array.isArray(product.images) ? product.images : [];

  return (
    <div className="container mx-auto px-4 py-24 max-w-6xl mt-10">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-indigo-600 mb-6 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        {/* Images */}
        <div>
          <div className="h-96 bg-gray-100 dark:bg-gray-800 rounded-2xl overflow-hidden flex items-center justify-center">
            {images.length > 0 ? (
              <img
                src={images[activeImage]}
                alt={product.name}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-6xl">📦</span>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 mt-3 overflow-x-auto">
              {images.map((url: string, i: number) => (
                <button
                  key={i}
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-20 rounded-lg overflow-hidden border-2 ${
                    activeImage === i ? "border-indigo-600" : "border-transparent"
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          <h1 className="text-3xl font-bold dark:text-white mb-2">{product.name}</h1>
          <div className="flex items-center gap-2 mb-4">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`w-4 h-4 ${
                  s <= (reviews[0]?.rating || 0)
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-gray-300"
                }`}
              />
            ))}
            <span className="text-sm text-gray-500">
              {reviews.length} review{reviews.length !== 1 ? "s" : ""}
            </span>
          </div>

          <p className="text-3xl font-extrabold text-indigo-600 mb-4">
            ${Number(product.price).toFixed(2)}
          </p>

          <p className="text-gray-600 dark:text-gray-300 mb-6">
            {product.description || "No description available."}
          </p>

          <p className={`font-semibold mb-6 ${product.stock > 0 ? "text-green-600" : "text-red-600"}`}>
            {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={addToCart}
              disabled={product.stock <= 0}
              className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              <ShoppingCart className="w-5 h-5" /> Add to Cart
            </button>
            <button
              onClick={buyNow}
              disabled={product.stock <= 0}
              className="flex items-center gap-2 bg-yellow-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-yellow-600 disabled:opacity-50"
            >
              <Zap className="w-5 h-5" /> Buy Now
            </button>
            <button
              onClick={addToWishlist}
              className="p-3 border border-gray-300 rounded-xl hover:bg-gray-50 dark:border-gray-600"
            >
              <Heart className="w-5 h-5 text-red-500" />
            </button>
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-16">
        <h2 className="text-2xl font-bold dark:text-white mb-6">Customer Reviews</h2>

        <form
          onSubmit={submitReview}
          className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-6 mb-8"
        >
          <h3 className="font-semibold mb-3 dark:text-white">Write a Review</h3>
          <div className="flex gap-1 mb-4">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" onClick={() => setRating(s)}>
                <Star
                  className={`w-6 h-6 ${
                    s <= rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            placeholder="Share your experience..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full p-3 rounded-lg border dark:bg-gray-700 dark:text-white mb-3"
          />
          <button
            type="submit"
            disabled={submitting}
            className="bg-indigo-600 text-white px-5 py-2 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Submit Review"}
          </button>
        </form>

        {reviews.length === 0 ? (
          <p className="text-gray-500">No reviews yet. Be the first!</p>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= rev.rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                      }`}
                    />
                  ))}
                  <span className="text-xs text-gray-400 ml-2">
                    {new Date(rev.created_at).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-gray-700 dark:text-gray-300">
                  {rev.comment || "No comment."}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Similar Products */}
      {similar.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl font-bold dark:text-white mb-6">Similar Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {similar.map((sp) => (
              <Link
                key={sp.id}
                href={`/products/${sp.id}`}
                className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 hover:shadow-lg transition"
              >
                <div className="h-40 bg-gray-100 dark:bg-gray-900 rounded-lg mb-3 overflow-hidden flex items-center justify-center">
                  {sp.images?.[0] ? (
                    <img src={sp.images[0]} alt={sp.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-10 h-10 text-gray-400" />
                  )}
                </div>
                <h3 className="font-semibold dark:text-white line-clamp-1">{sp.name}</h3>
                <p className="text-indigo-600 font-bold mt-1">
                  ${Number(sp.price).toFixed(2)}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}