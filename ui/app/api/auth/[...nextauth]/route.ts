
import NextAuth from "next-auth";
import KeycloakProvider from "next-auth/providers/keycloak";
import type { JWT } from "next-auth/jwt";

type AppRole = "admin" | "retailer" | "user";

function updateRoles(token: JWT, accessToken: string) {
  try {
    const payload = JSON.parse(
      Buffer.from(
        accessToken.split(".")[1],
        "base64url"
      ).toString("utf8")
    );

    const realmRoles: string[] =
      payload.realm_access?.roles ?? [];

    const appRoles = realmRoles.filter(
      (role): role is AppRole =>
        ["admin", "retailer", "user"].includes(role)
    );

    token.roles = appRoles;

    token.role = appRoles.includes("admin")
      ? "admin"
      : appRoles.includes("retailer")
        ? "retailer"
        : appRoles.includes("user")
          ? "user"
          : null;
  } catch (error) {
    console.error("Could not read Keycloak roles:", error);
  }
}

async function refreshAccessToken(token: JWT): Promise<JWT> {
  try {
    const issuer = process.env.KEYCLOAK_ISSUER!.replace(/\/+$/, "");

    const response = await fetch(
      `${issuer}/protocol/openid-connect/token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          client_id: process.env.KEYCLOAK_CLIENT_ID!,
          client_secret: process.env.KEYCLOAK_CLIENT_SECRET!,
          grant_type: "refresh_token",
          refresh_token: token.refreshToken as string,
        }),
        cache: "no-store",
      }
    );

    const refreshedTokens = await response.json();

    if (!response.ok) {
      console.error(
        "Keycloak token refresh failed:",
        response.status,
        refreshedTokens.error
      );

      throw new Error("KeycloakRefreshFailed");
    }

    token.accessToken = refreshedTokens.access_token;

    token.accessTokenExpires =
      Date.now() + refreshedTokens.expires_in * 1000;

    // Keycloak may rotate refresh tokens.
    token.refreshToken =
      refreshedTokens.refresh_token ?? token.refreshToken;

    updateRoles(token, refreshedTokens.access_token);

    delete token.error;

    return token;
  } catch (error) {
    console.error("Error refreshing Keycloak access token:", error);

    token.error = "RefreshAccessTokenError";

    return token;
  }
}

const handler = NextAuth({
  providers: [
    KeycloakProvider({
      clientId: process.env.KEYCLOAK_CLIENT_ID!,
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET!,
      issuer: process.env.KEYCLOAK_ISSUER!,
    }),
  ],

  callbacks: {
    async jwt({ token, account }) {
      // Initial login
      if (account?.access_token) {
        token.accessToken = account.access_token;

        token.accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + Number(account.expires_in ?? 300) * 1000;

        token.refreshToken = account.refresh_token;

        updateRoles(token, account.access_token);

        delete token.error;

        return token;
      }

      // Reuse access token while it is valid.
      // Refresh 60 seconds before expiration.
      if (
        token.accessToken &&
        token.accessTokenExpires &&
        Date.now() < (token.accessTokenExpires as number) - 60_000
      ) {
        return token;
      }

      // Refresh expired access token.
      if (!token.refreshToken) {
        token.error = "RefreshAccessTokenError";
        return token;
      }

      return refreshAccessToken(token);
    },

    async session({ session, token }) {
      // Never expose an expired token when refresh fails.
      session.accessToken = token.error
        ? undefined
        : (token.accessToken as string | undefined);

      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = (token.role as AppRole | null) ?? null;
        session.user.roles = (token.roles as string[]) ?? [];
      }

      return session;
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === "development",
});

export { handler as GET, handler as POST };
