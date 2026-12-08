// ui/app/api/upload/route.ts
import { NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";

const s3 = new S3Client({
    region: "us-east-1",
    endpoint: "http://minio.shopping-mart.svc.cluster.local:9000", // Internal K8s DNS
    forcePathStyle: true,
    credentials: {
        accessKeyId: "admin",
        secretAccessKey: "admin123",
    },
});

export async function POST(req: Request) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;

        if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

        const buffer = Buffer.from(await file.arrayBuffer());
        const fileExtension = file.name.split('.').pop();
        const fileName = `${uuidv4()}.${fileExtension}`;

        await s3.send(
            new PutObjectCommand({
                Bucket: "products",
                Key: fileName,
                Body: buffer,
                ContentType: file.type,
                ACL: "public-read",
            })
        );

        // Return the public URL via the Istio Gateway
        const publicUrl = `http://shopping-mart.local/images/products/${fileName}`;
        return NextResponse.json({ url: publicUrl });

    } catch (error: any) {
        console.error("MinIO Upload Error:", error);
        return NextResponse.json({ error: error.message || "Upload failed" }, { status: 500 });
    }
}