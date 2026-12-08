// ui/app/layout.tsx
import type { Metadata } from 'next'
// ❌ REMOVE THIS: import { Inter } from 'next/font/google'
import './globals.css'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './hooks/useAuth'
import Providers from './providers'

export const metadata: Metadata = {
  title: 'ShopEase - Premium E-Commerce',
  description: 'Modern e-commerce platform with AI-powered recommendations',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-gray-50 dark:bg-gray-900 transition-colors duration-300 font-sans">
        <Providers>
          <AuthProvider>
            <Navbar />
            <main className="min-h-screen pt-16">
              {children}
            </main>
            <Footer />
            <Toaster position="bottom-right" />
          </AuthProvider>
        </Providers>
      </body>
    </html>
  )
}