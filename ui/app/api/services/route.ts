// ui/app/api/services/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const services = {
  cart: process.env.CART_SERVICE_URL || "http://cart-service:5001",
  order: process.env.ORDER_SERVICE_URL || "http://order-service:5002",
  payment: process.env.PAYMENT_SERVICE_URL || "http://payment-service:5003",
  auth: process.env.AUTH_SERVICE_URL || "http://auth-service:5004",
  store: process.env.STORE_SERVICE_URL || "http://product-service:5005",
  product: process.env.PRODUCT_SERVICE_URL || "http://krakend-service:8080",
  media: process.env.MEDIA_SERVICE_URL || "http://media-service:5007",
  search: process.env.SEARCH_SERVICE_URL || "http://search-service:5009",

} as const;

type ServiceName = keyof typeof services;

async function proxyRequest(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const service = searchParams.get("service");
  const path = searchParams.get("path");

  if (!service || !path) {
    return NextResponse.json({ error: "Missing service or path" }, { status: 400 });
  }

  if (!Object.prototype.hasOwnProperty.call(services, service)) {
    return NextResponse.json({ error: `Unknown service: ${service}` }, { status: 400 });
  }

  if (!path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.json({ error: "Invalid service path" }, { status: 400 });
  }

  const serviceName = service as ServiceName;
  const method = request.method;
  const normalizedPath = path.split("?")[0].replace(/\/+$/, "");

  const isPublicProductRead =
    serviceName === "product" &&
    method === "GET" &&
    (normalizedPath === "/api/products" || normalizedPath === "/api/categories");

  const reqAuthHeader = request.headers.get("authorization");
  const headerToken = reqAuthHeader?.match(/^Bearer\s+(.+)$/i)?.[1];

  let cookieToken: string | undefined;

  if (!headerToken) {
    try {
      const sessionToken = await getToken({
        req: request,
        secret: process.env.NEXTAUTH_SECRET,
      });
      if (typeof sessionToken?.accessToken === "string") {
        cookieToken = sessionToken.accessToken;
      }
    } catch (error) {
      console.error("Unable to read NextAuth token:", error);
    }
  }

  const accessToken = headerToken || cookieToken;

  if (!accessToken && !isPublicProductRead) {
    return NextResponse.json({ error: "Unauthorized: Missing access token" }, { status: 401 });
  }

  const base = services[serviceName];

  try {
    const upstreamUrl = new URL(path, base);

    for (const [key, value] of searchParams.entries()) {
      if (key !== "service" && key !== "path") {
        upstreamUrl.searchParams.append(key, value);
      }
    }

    const headers = new Headers();
    headers.set("Accept", "application/json");

    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers.set("Content-Type", contentType);
    }

    const hasBody = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    let body: any = undefined;

    if (hasBody) {
      // CRITICAL FIX: If it's a file upload, stream it. Otherwise, read text.
      if (contentType?.includes("multipart/form-data")) {
        body = request.body;
      } else {
        body = await request.text();
      }
    }

    const response = await fetch(upstreamUrl.toString(), {
      method,
      headers,
      body,
      cache: "no-store",
      // @ts-ignore - Required for streaming bodies in Node fetch
      duplex: 'half',
    });

    if (response.status === 204 || response.status === 205) {
      return new NextResponse(null, { status: response.status });
    }

    const responseBody = await response.text();

    return new NextResponse(responseBody, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`${method} Proxy Error (${serviceName}${path}):`, error);
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}

export { proxyRequest as GET, proxyRequest as POST, proxyRequest as PUT, proxyRequest as PATCH, proxyRequest as DELETE };