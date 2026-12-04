
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const services = {
  cart: process.env.CART_SERVICE_URL || "http://localhost:5001",
  order: process.env.ORDER_SERVICE_URL || "http://localhost:5002",
  payment: process.env.PAYMENT_SERVICE_URL || "http://localhost:5003",
  auth: process.env.AUTH_SERVICE_URL || "http://localhost:5004",
  store: process.env.STORE_SERVICE_URL || "http://product-service:5005",
  product: process.env.PRODUCT_SERVICE_URL || "http://product-service:5006",
} as const;

type ServiceName = keyof typeof services;

async function proxyRequest(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const service = searchParams.get("service");
  const path = searchParams.get("path");

  if (!service || !path) {
    return NextResponse.json(
      { error: "Missing service or path" },
      { status: 400 }
    );
  }

  if (!Object.prototype.hasOwnProperty.call(services, service)) {
    return NextResponse.json(
      { error: `Unknown service: ${service}` },
      { status: 400 }
    );
  }

  if (!path.startsWith("/") || path.startsWith("//")) {
    return NextResponse.json(
      { error: "Invalid service path" },
      { status: 400 }
    );
  }

  const serviceName = service as ServiceName;
  const method = request.method;

  const normalizedPath = path.split("?")[0].replace(/\/+$/, "");

  // Only product listing and category listing are public.
  const isPublicProductRead =
    serviceName === "product" &&
    method === "GET" &&
    (
      normalizedPath === "/api/products" ||
      normalizedPath === "/api/categories"
    );

  // Read the Keycloak access token supplied by the client.
  const reqAuthHeader = request.headers.get("authorization");
  const accessToken = reqAuthHeader?.match(
    /^Bearer\s+(.+)$/i
  )?.[1];

  if (!accessToken && !isPublicProductRead) {
    return NextResponse.json(
      { error: "Unauthorized: Missing access token" },
      { status: 401 }
    );
  }

  const base = services[serviceName];

  try {
    const upstreamUrl = new URL(path, base);

    // Forward additional query parameters.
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
    const body = hasBody ? await request.text() : undefined;

    const response = await fetch(upstreamUrl.toString(), {
      method,
      headers,
      body,
      cache: "no-store",
    });

    if (response.status === 204 || response.status === 205) {
      return new NextResponse(null, {
        status: response.status,
      });
    }

    const responseBody = await response.text();

    return new NextResponse(responseBody, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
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

export async function GET(request: NextRequest) {
  return proxyRequest(request);
}

export async function POST(request: NextRequest) {
  return proxyRequest(request);
}

export async function PUT(request: NextRequest) {
  return proxyRequest(request);
}

export async function PATCH(request: NextRequest) {
  return proxyRequest(request);
}

export async function DELETE(request: NextRequest) {
  return proxyRequest(request);
}
