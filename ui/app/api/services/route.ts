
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

  // Validate required parameters
  if (!service || !path) {
    return NextResponse.json(
      { error: "Missing service or path" },
      { status: 400 }
    );
  }

  // Validate service name
  if (!Object.prototype.hasOwnProperty.call(services, service)) {
    return NextResponse.json(
      { error: `Unknown service: ${service}` },
      { status: 400 }
    );
  }

  // Validate service path
  if (!path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.json(
      { error: "Invalid service path" },
      { status: 400 }
    );
  }

  const serviceName = service as ServiceName;
  const method = request.method;
  const base = services[serviceName];

  // Normalize path for public endpoint checks
  const normalizedPath = path.split("?")[0].replace(/\/+$/, "");

  // Allow public product/category GET requests
  const isPublicProductRead =
    serviceName === "product" &&
    method === "GET" &&
    (
      normalizedPath === "/api/products" ||
      normalizedPath === "/api/categories"
    );

  // 1. Get access token from Authorization header
  const reqAuthHeader = request.headers.get("authorization");

  const headerToken = reqAuthHeader?.match(
    /^Bearer\s+(.+)$/i
  )?.[1];

  // 2. Fallback to NextAuth session token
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
      console.error(
        "Unable to read NextAuth token:",
        error instanceof Error ? error.message : error
      );
    }
  }

  const accessToken = headerToken || cookieToken;

  // 3. Enforce authentication except public product reads
  if (!accessToken && !isPublicProductRead) {
    return NextResponse.json(
      { error: "Unauthorized: Missing access token" },
      { status: 401 }
    );
  }

  try {
    // 4. Construct upstream URL
    const upstreamUrl = new URL(path, base);

    // Forward additional query parameters
    for (const [key, value] of searchParams.entries()) {
      if (key !== "service" && key !== "path") {
        upstreamUrl.searchParams.append(key, value);
      }
    }

    // 5. Prepare headers
    const headers = new Headers();

    headers.set("Accept", "application/json");

    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const contentType = request.headers.get("content-type");

    // 6. Prepare request body
    let body: BodyInit | undefined = undefined;

    if (["POST", "PUT", "PATCH"].includes(method)) {
      if (contentType?.includes("multipart/form-data")) {
        // Re-create multipart body.
        // fetch() generates a new correct boundary.
        body = await request.formData();
      } else {
        body = await request.text();

        if (contentType) {
          headers.set("Content-Type", contentType);
        }
      }
    }

    // 7. Forward request to microservice
    const response = await fetch(upstreamUrl.toString(), {
      method,
      headers,
      body,
      cache: "no-store",
    });

    // 8. Handle empty responses
    if (
      response.status === 204 ||
      response.status === 205
    ) {
      return new NextResponse(null, {
        status: response.status,
      });
    }

    // 9. Forward upstream response
    const responseBody = await response.text();

    const responseHeaders = new Headers();

    responseHeaders.set(
      "Content-Type",
      response.headers.get("content-type") ||
      "application/json"
    );

    responseHeaders.set("Cache-Control", "no-store");

    return new NextResponse(responseBody, {
      status: response.status,
      headers: responseHeaders,
    });

  } catch (error) {
    console.error(
      `${method} Proxy Error (${serviceName}${path}):`,
      error
    );

    return NextResponse.json(
      { error: "Service unavailable" },
      { status: 503 }
    );
  }
}

// Supported HTTP methods
export {
  proxyRequest as GET,
  proxyRequest as POST,
  proxyRequest as PUT,
  proxyRequest as PATCH,
  proxyRequest as DELETE,
};
