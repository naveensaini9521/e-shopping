
"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import {
  Package,
  Heart,
  LogOut,
  ShoppingCart,
  ChevronDown,
  UserCircle,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { cartApi } from "@/lib/api";
import toast from "react-hot-toast";

type AppRole = "admin" | "retailer" | "user";

const menuLinks = {
  admin: [
    { label: "Admin Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Manage Users", href: "/admin/users", icon: UserCircle },
    { label: "Manage Retailers", href: "/admin/retailers", icon: Package },
    { label: "Manage Products", href: "/admin/products", icon: Package },
    { label: "Manage Orders", href: "/admin/orders", icon: Package },
    { label: "Settings", href: "/admin/settings", icon: Settings },
  ],

  retailer: [
    { label: "Seller Dashboard", href: "/seller", icon: LayoutDashboard },
    { label: "My Store", href: "/seller/store", icon: Package },
    { label: "Manage Products", href: "/seller/products", icon: Package },
    { label: "My Sales", href: "/seller/orders", icon: Package },
    { label: "Settings", href: "/settings", icon: Settings },
  ],

  user: [
    { label: "My Profile", href: "/profile", icon: UserCircle },
    { label: "My Orders", href: "/orders", icon: Package },
    { label: "Wishlist", href: "/wishlist", icon: Heart },
    { label: "Cart", href: "/cart", icon: ShoppingCart },
    { label: "Settings", href: "/settings", icon: Settings },
  ],
};

export default function UserMenu() {
  const { data: session, status } = useSession();

  const [isOpen, setIsOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const menuRef = useRef<HTMLDivElement>(null);

  const user = session?.user;
  const role: AppRole | null =
    user?.role === "admin" ||
    user?.role === "retailer" ||
    user?.role === "user"
      ? user.role
      : null;

  const links = role ? menuLinks[role] : [];

  useEffect(() => {
    if (status === "authenticated" && role === "user" && user?.id) {
      loadCart();
    } else {
      setCartCount(0);
    }
  }, [status, role, user?.id]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const loadCart = async () => {
    try {
      // Keep this only if your cart API accepts a numeric user ID.
      const res = await cartApi.getCart(Number(user?.id) || 0);
      setCartCount(res.data.items?.length || 0);
    } catch (error) {
      console.error("Failed to load cart:", error);
    }
  };

  const handleLogout = async () => {
    setIsOpen(false);

    localStorage.removeItem("access_token");

    toast.success("Logged out successfully");

    await signOut({
      callbackUrl: "/",
    });
  };

  if (status === "loading") {
    return null;
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open user menu"
        aria-expanded={isOpen}
        className="flex items-center gap-2 p-1 pr-2 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center text-white text-sm font-bold shadow-inner">
          {user?.name?.[0]?.toUpperCase() || "U"}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-72 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-gray-700 py-2 animate-fade-in z-[100]">

          {/* User Information */}
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center text-white text-lg font-bold">
                {user?.name?.[0]?.toUpperCase() || "U"}
              </div>

              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 dark:text-white truncate">
                  {user?.name || "User"}
                </p>

                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {user?.email || ""}
                </p>
              </div>
            </div>

            <span className="inline-block mt-2 px-2 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400 rounded-full uppercase tracking-wider">
              {role || "Role not assigned"}
            </span>
          </div>

          {/* Role-Based Menu */}
          <div className="py-2">
            {links.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <Icon className="w-4 h-4 text-gray-400" />

                  {item.label}

                  {item.href === "/cart" && cartCount > 0 && (
                    <span className="ml-auto bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 text-xs font-bold px-2 py-0.5 rounded-full">
                      {cartCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Logout */}
          <div className="border-t border-gray-100 dark:border-gray-700 pt-2">
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors w-full"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
