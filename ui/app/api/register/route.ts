// ui/app/api/register/route.ts
import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const { email, password, firstName, lastName, role } = await req.json();
        const keycloakBaseUrl = "http://keycloak-service.shopping-mart.svc.cluster.local:8080";

        // 1. Get Admin Token
        const tokenResponse = await fetch(
            `${keycloakBaseUrl}/realms/shopping-mart/protocol/openid-connect/token`,
            {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: process.env.KEYCLOAK_ADMIN_CLIENT_ID!,
                    client_secret: process.env.KEYCLOAK_ADMIN_CLIENT_SECRET!,
                    grant_type: "client_credentials",
                }),
            }
        );
        if (!tokenResponse.ok) throw new Error("Admin token failed");
        const { access_token } = await tokenResponse.json();

        // 2. Create User
        const createRes = await fetch(
            `${keycloakBaseUrl}/admin/realms/shopping-mart/users`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${access_token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    username: email,
                    email,
                    firstName,
                    lastName,
                    enabled: true,
                    emailVerified: true,
                    credentials: [{ type: "password", value: password, temporary: false }],
                }),
            }
        );

        if (!createRes.ok && createRes.status !== 409) {
            const err = await createRes.text();
            throw new Error(`User creation failed: ${err}`);
        }

        // 3. Get User ID
        const searchRes = await fetch(
            `${keycloakBaseUrl}/admin/realms/shopping-mart/users?email=${encodeURIComponent(email)}&exact=true`,
            { headers: { Authorization: `Bearer ${access_token}` } }
        );
        const users = await searchRes.json();
        if (!users || users.length === 0) throw new Error("User not found after creation");
        const newUserId = users[0].id;

        // 4. Assign Role ("user" or "retailer")
        const roleName = role === "retailer" ? "retailer" : "user";
        const roleRes = await fetch(
            `${keycloakBaseUrl}/admin/realms/shopping-mart/roles/${roleName}`,
            { headers: { Authorization: `Bearer ${access_token}` } }
        );
        if (!roleRes.ok) throw new Error(`${roleName} role not found in Keycloak`);
        const roleData = await roleRes.json();

        const assignRes = await fetch(
            `${keycloakBaseUrl}/admin/realms/shopping-mart/users/${newUserId}/role-mappings/realm`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${access_token}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify([{ id: roleData.id, name: roleData.name }]),
            }
        );

        if (!assignRes.ok) throw new Error("Role assignment failed");

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error("Registration error:", error);
        return NextResponse.json({ error: error.message }, { status: 400 });
    }
}