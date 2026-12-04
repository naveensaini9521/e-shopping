
import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const { email, password, firstName, lastName } = await req.json();

        if (!email || !password) {
            return NextResponse.json(
                { error: "Email and password are required" },
                { status: 400 }
            );
        }

        const keycloakBaseUrl =
            "http://keycloak-service.shopping-mart.svc.cluster.local:8080";
        const realmUrl = `${keycloakBaseUrl}/admin/realms/shopping-mart`;

        // 1. Get admin token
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

        if (!tokenResponse.ok) {
            console.error("Admin token error:", await tokenResponse.text());
            throw new Error("Failed to get Keycloak admin token");
        }

        const { access_token } = await tokenResponse.json();
        const headers = {
            Authorization: `Bearer ${access_token}`,
            "Content-Type": "application/json",
        };

        // 2. Create user
        const createRes = await fetch(`${realmUrl}/users`, {
            method: "POST",
            headers,
            body: JSON.stringify({
                username: email,
                email,
                firstName,
                lastName,
                enabled: true,
                emailVerified: true,
                credentials: [
                    { type: "password", value: password, temporary: false },
                ],
            }),
        });

        // Allow existing users to continue to role assignment
        if (!createRes.ok && createRes.status !== 409) {
            console.error("User creation error:", await createRes.text());
            throw new Error("Failed to create vendor account");
        }

        // 3. Find user ID
        const searchRes = await fetch(
            `${realmUrl}/users?email=${encodeURIComponent(email)}&exact=true`,
            { headers }
        );

        if (!searchRes.ok) {
            throw new Error("Failed to search Keycloak user");
        }

        const users = await searchRes.json();

        if (!users?.length) {
            throw new Error("User not found after creation");
        }

        const newUserId = users[0].id;

        // 4. Get retailer role
        const roleRes = await fetch(`${realmUrl}/roles/retailer`, { headers });

        if (!roleRes.ok) {
            throw new Error("Retailer role not found in Keycloak");
        }

        const role = await roleRes.json();

        // 5. Assign retailer role
        const assignRes = await fetch(
            `${realmUrl}/users/${newUserId}/role-mappings/realm`,
            {
                method: "POST",
                headers,
                body: JSON.stringify([{ id: role.id, name: role.name }]),
            }
        );

        if (!assignRes.ok) {
            const err = await assignRes.text();
            console.error("Role assignment failed:", err);
            throw new Error("Failed to assign retailer role");
        }

        return NextResponse.json(
            { success: true, message: "Vendor registered successfully" },
            { status: 201 }
        );
    } catch (error) {
        console.error("Vendor registration error:", error);

        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : "Vendor registration failed",
            },
            { status: 400 }
        );
    }
}
