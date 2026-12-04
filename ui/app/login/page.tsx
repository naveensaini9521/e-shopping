// ui/app/login/page.tsx
"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { signIn, useSession } from "next-auth/react"; 
import toast from "react-hot-toast";

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect");
  
  const { data: session, status } = useSession();

  useEffect(() => {
    if (status === "authenticated" && session) {
      // 1. Check if there was a token refresh error
      if ((session as any).error === "RefreshAccessTokenError") {
        toast.error("Session expired. Please log in again.");
        return;
      }

      // 2. Save token to localStorage for the API proxy
      if ((session as any)?.accessToken) {
        localStorage.setItem('access_token', (session as any).accessToken);
      }

      // 3. Determine where to redirect
      const role = (session.user as any)?.role;

      // If the user was trying to access a specific page (e.g., /cart), send them there
      if (redirectUrl) {
        router.push(redirectUrl);
        return;
      }

      // Otherwise, redirect based on their role
      if (role === "admin") {
        router.push("/admin/products"); // Admin Dashboard
      } else if (role === "retailer") {
        router.push("/seller/store");   // Seller Dashboard
      } else {
        router.push("/");               // Normal User Homepage
      }
    }
  }, [session, status, router, redirectUrl]);

  const handleKeycloakLogin = () => {
    toast.loading("Redirecting to Keycloak...", { id: "login-toast" });
    // Send back to /login so the useEffect above can route them based on role
    signIn("keycloak", { callbackUrl: "/login" }); 
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
        <div className="text-center mb-8">
          <Link href="/" className="inline-block">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mx-auto shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 transition-all hover:scale-105">
              <span className="text-3xl">🛒</span>
            </div>
          </Link>
          <h2 className="mt-4 text-3xl font-bold text-gray-900">
            Welcome Back
          </h2>
          <p className="text-gray-500 mt-2">
            Sign in to your account to continue
          </p>
        </div>

        <div className="space-y-6">
          <button
            onClick={handleKeycloakLogin}
            disabled={status === "loading"}
            className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-xl font-semibold hover:shadow-lg hover:shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {status === "loading" ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Checking Session...</>
            ) : (
              "Sign In with Keycloak"
            )}
          </button>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-indigo-600 hover:text-indigo-700 font-medium">
            Sign up for free
          </Link>
        </p>

        <div className="mt-4 text-center">
          <Link href="/" className="text-sm text-gray-400 hover:text-gray-600 inline-flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin" /></div>}>
      <LoginPageInner />
    </Suspense>
  );
}