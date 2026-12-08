// ui/app/providers.tsx
"use client";

import { SessionProvider, useSession } from "next-auth/react";
import { useEffect } from "react";

// Internal component to watch session changes and update localStorage
function TokenSync() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.accessToken) {
      localStorage.setItem("access_token", session.accessToken as string);
    }
  }, [session?.accessToken]);

  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <TokenSync />
      {children}
    </SessionProvider>
  );
}