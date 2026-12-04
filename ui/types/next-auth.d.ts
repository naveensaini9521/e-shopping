
import NextAuth, { DefaultSession } from "next-auth";

type AppRole = "admin" | "retailer" | "user";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    user: {
      id: string;
      role: AppRole | null;
      roles: string[];
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    role?: AppRole | null;
    roles?: string[];
  }
}
