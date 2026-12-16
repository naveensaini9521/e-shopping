// ui/app/api/admin/settings/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const KEYCLOAK_URL = "http://keycloak-service.shopping-mart.svc.cluster.local:8080";
const REALM = "shopping-mart";

async function getAdminToken() {
    const res = await fetch(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "client_credentials",
            client_id: process.env.KEYCLOAK_ADMIN_CLIENT_ID!,
            client_secret: process.env.KEYCLOAK_ADMIN_CLIENT_SECRET!,
        }),
    });
    if (!res.ok) throw new Error("Admin token failed");
    return (await res.json()).access_token as string;
}

async function getSessionUserId(req: NextRequest) {
    const session = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    const token = session?.accessToken as string | undefined;
    if (!token) throw new Error("Unauthorized");
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    if (!(payload.realm_access?.roles || []).includes("admin")) throw new Error("Forbidden");
    return payload.sub as string;
}

// GET: current admin profile
export async function GET(req: NextRequest) {
    try {
        const userId = await getSessionUserId(req);
        const adminToken = await getAdminToken();

        const userRes = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const user = await userRes.json();

        return NextResponse.json({
            username: user.username,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
        });
    } catch (e: any) {
        const status = e.message === "Unauthorized" ? 401 : e.message === "Forbidden" ? 403 : 500;
        return NextResponse.json({ error: e.message }, { status });
    }
}

// PUT: update profile (name/email)
export async function PUT(req: NextRequest) {
    try {
        const userId = await getSessionUserId(req);
        const adminToken = await getAdminToken();
        const { firstName, lastName, email } = await req.json();

        await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ firstName, lastName, email, emailVerified: true }),
        });

        return NextResponse.json({ success: true });
    } catch (e: any) {
        const status = e.message === "Unauthorized" ? 401 : e.message === "Forbidden" ? 403 : 500;
        return NextResponse.json({ error: e.message }, { status });
    }
}

// POST: change password
export async function POST(req: NextRequest) {
    try {
        const userId = await getSessionUserId(req);
        const adminToken = await getAdminToken();
        const { newPassword } = await req.json();

        await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/reset-password`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                type: "password",
                value: newPassword,
                temporary: false,
            }),
        });

        return NextResponse.json({ success: true });
    } catch (e: any) {
        const status = e.message === "Unauthorized" ? 401 : e.message === "Forbidden" ? 403 : 500;
        return NextResponse.json({ error: e.message }, { status });
    }
}

// DELETE: delete account (self)
export async function DELETE(req: NextRequest) {
    try {
        const userId = await getSessionUserId(req);
        const adminToken = await getAdminToken();

        await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${adminToken}` },
        });

        return NextResponse.json({ success: true });
    } catch (e: any) {
        const status = e.message === "Unauthorized" ? 401 : e.message === "Forbidden" ? 403 : 500;
        return NextResponse.json({ error: e.message }, { status });
    }
}