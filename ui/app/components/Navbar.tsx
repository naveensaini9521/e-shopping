// ui/app/components/Navbar.tsx
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  ShoppingCart,
  Heart,
  Search,
  Menu,
  X,
  Sparkles,
  Moon,
  Sun,
  Store,
} from "lucide-react";
import UserMenu from "./UserMenu";

const roleLinks = {
  admin: [
    { name: "Dashboard", href: "/admin" },
    { name: "Products", href: "/admin/products" },
    { name: "Users", href: "/admin/users" },
    { name: "Retailers", href: "/admin/retailers" },
    { name: "Orders", href: "/admin/orders" },
    { name: "Settings", href: "/admin/settings" },
  ],
  retailer: [
    { name: "Dashboard", href: "/seller/store" },
    { name: "My Products", href: "/seller/products" },
    { name: "My Sales", href: "/seller/orders" },
  ],
  user: [
    { name: "Home", href: "/" },
    { name: "Products", href: "/products" },
    { name: "My Orders", href: "/orders" },
    { name: "My Profile", href: "/profile" },
  ],
};

type UserRole = keyof typeof roleLinks;

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();

  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated";

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (
      savedTheme === "dark" ||
      (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
      setIsDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery)}`);
      setIsMenuOpen(false);
    }
  };

  const toggleTheme = () => {
    const nextDarkMode = !isDarkMode;
    setIsDarkMode(nextDarkMode);
    document.documentElement.classList.toggle("dark", nextDarkMode);
    localStorage.setItem("theme", nextDarkMode ? "dark" : "light");
  };

  const handleLogout = async () => {
    localStorage.removeItem("access_token");
    await signOut({ callbackUrl: "/" });
  };

  const rawRole = session?.user?.role?.toLowerCase();
  const role: UserRole = rawRole && rawRole in roleLinks ? (rawRole as UserRole) : "user";
  const navLinks = roleLinks[role];

  return (
    <nav
      className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-white/90 dark:bg-gray-900/90 backdrop-blur-md shadow-sm"
          : "bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800"
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-extrabold text-gray-900 dark:text-white">
              Shop<span className="text-indigo-600">Ease</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  pathname === link.href
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400"
                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
              >
                {link.name}
              </Link>
            ))}

            <form onSubmit={handleSearch} className="relative ml-3">
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-48 pl-10 pr-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-full text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            </form>
          </div>

          {/* Right Actions */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            {role === "user" && (
              <>
                <Link
                  href={isAuthenticated ? "/wishlist" : "/login?redirect=/wishlist"}
                  className="p-2 text-gray-600 dark:text-gray-300"
                  aria-label="Wishlist"
                >
                  <Heart size={20} />
                </Link>
                <Link
                  href={isAuthenticated ? "/cart" : "/login?redirect=/cart"}
                  className="p-2 text-gray-600 dark:text-gray-300"
                  aria-label="Cart"
                >
                  <ShoppingCart size={20} />
                </Link>
              </>
            )}

            {isAuthenticated ? (
              <UserMenu />
            ) : status === "unauthenticated" ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/register-vendor"
                  className="px-3 py-2 text-sm font-semibold text-indigo-600 flex items-center gap-1"
                >
                  <Store size={16} />
                  Become a Seller
                </Link>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-full"
                >
                  Sign up
                </Link>
              </div>
            ) : null}
          </div>

          {/* Mobile Actions */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              onClick={toggleTheme}
              className="p-2 text-gray-600 dark:text-gray-300"
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-2 text-gray-600 dark:text-gray-300"
              aria-label="Toggle menu"
            >
              {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      {isMenuOpen && (
        <div className="md:hidden absolute top-16 left-0 w-full bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 shadow-xl">
          <div className="px-4 pt-4 pb-6 space-y-2">
            <form onSubmit={handleSearch} className="relative mb-4">
              <input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-gray-100 dark:bg-gray-800 rounded-xl text-sm text-gray-900 dark:text-white"
              />
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            </form>

            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`block px-4 py-3 rounded-xl text-base font-medium ${
                  pathname === link.href
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
                }`}
              >
                {link.name}
              </Link>
            ))}

            <div className="h-px bg-gray-100 dark:bg-gray-800 my-3" />

            {isAuthenticated ? (
              <button
                onClick={handleLogout}
                className="block w-full text-left px-4 py-3 rounded-xl font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
              >
                Sign Out
              </button>
            ) : status === "unauthenticated" ? (
              <div className="flex flex-col gap-3">
                <Link
                  href="/register-vendor"
                  className="w-full text-center px-4 py-3 rounded-xl font-semibold text-indigo-600 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center gap-2"
                >
                  <Store size={20} />
                  Become a Seller
                </Link>
                <Link
                  href="/login"
                  className="w-full text-center px-4 py-3 rounded-xl font-semibold border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="w-full text-center px-4 py-3 rounded-xl font-semibold bg-indigo-600 text-white"
                >
                  Create Account
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </nav>
  );
}