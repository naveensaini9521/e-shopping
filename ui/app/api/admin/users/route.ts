// ui/app/api/admin/users/route.ts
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
    const data = await res.json();
    return data.access_token as string;
}

async function requireAdmin(req: NextRequest) {
    const session = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    const token = session?.accessToken;
    if (!token) throw new Error("Unauthorized");

    // decode token to check role
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    const roles: string[] = payload.realm_access?.roles || [];
    if (!roles.includes("admin")) throw new Error("Forbidden");
}

// GET: list users with roles
export async function GET(req: NextRequest) {
    try {
        await requireAdmin(req);
        const adminToken = await getAdminToken();

        const usersRes = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users?max=200`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const users = await usersRes.json();

        const enriched = await Promise.all(
            users.map(async (u: any) => {
                const rolesRes = await fetch(
                    `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${u.id}/role-mappings/realm`,
                    { headers: { Authorization: `Bearer ${adminToken}` } }
                );
                const roles = await rolesRes.json();
                return { ...u, roles: Array.isArray(roles) ? roles.map((r: any) => r.name) : [] };
            })
        );

        return NextResponse.json(enriched);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.message === "Unauthorized" ? 401 : 403 });
    }
}

// POST: assign or remove a role
export async function POST(req: NextRequest) {
    try {
        await requireAdmin(req);
        const adminToken = await getAdminToken();
        const { userId, roleName, action } = await req.json(); // action: "assign" | "remove"

        const roleRes = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/roles/${roleName}`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const role = await roleRes.json();

        const method = action === "assign" ? "POST" : "DELETE";
        const url = `${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}/role-mappings/realm`;
        const body = action === "assign" ? JSON.stringify([{ id: role.id, name: role.name }]) : JSON.stringify([{ id: role.id, name: role.name }]);

        await fetch(url, {
            method,
            headers: { Authorization: `Bearer ${adminToken}`, "Content-Type": "application/json" },
            body,
        });

        return NextResponse.json({ success: true });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

// DELETE: remove a user
export async function DELETE(req: NextRequest) {
    try {
        await requireAdmin(req);
        const adminToken = await getAdminToken();
        const { userId } = await req.json();

        await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users/${userId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${adminToken}` },
        });

        return NextResponse.json({ success: true });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}