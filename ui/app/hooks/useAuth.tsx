
"use client";

import {
  createContext,
  useContext,
  useState,
  ReactNode,
} from "react";
import {
  useSession,
  signIn,
  signOut,
} from "next-auth/react";

interface User {
  id: string | number;
  name: string;
  email: string;
  phone?: string;
  bio?: string;
  role?: string | null;
  roles?: string[];
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (
    full_name: string,
    username: string,
    email: string,
    password: string
  ) => Promise<void>;
  loading: boolean;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { data: session, status } = useSession();
  const [userUpdates, setUserUpdates] = useState<Partial<User>>({});

  const sessionUser = (session as any)?.user;

  const user: User | null = sessionUser
    ? {
        id: sessionUser.id ?? "",
        name: sessionUser.name ?? "",
        email: sessionUser.email ?? "",
        role: sessionUser.role ?? null,
        roles: sessionUser.roles ?? [],
        ...userUpdates,
      }
    : null;

  const login = async (
    _email: string,
    _password: string
  ): Promise<void> => {
    await signIn("keycloak", {
      callbackUrl: "/",
    });
  };

  const register = async (
    _full_name: string,
    _username: string,
    _email: string,
    _password: string
  ): Promise<void> => {
    // Registration is handled by Keycloak's registration page.
    await signIn("keycloak", {
      callbackUrl: "/",
    });
  };

  const logout = () => {
    setUserUpdates({});
    void signOut({ callbackUrl: "/" });
  };

  const updateUser = (data: Partial<User>) => {
    setUserUpdates((previous) => ({
      ...previous,
      ...data,
    }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: status === "authenticated",
        login,
        logout,
        register,
        loading: status === "loading",
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (context === undefined) {
    throw new Error(
      "useAuth must be used within an AuthProvider"
    );
  }

  return context;
}
