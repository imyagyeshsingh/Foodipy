import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No image file provided." },
        { status: 400 }
      );
    }

    // 1. Strict validation: Only photos / images allowed (NO chef video / reels)
    const mimeType = file.type || "";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        {
          error:
            "Only dish photos/images (JPG, PNG, WebP) are allowed. Chef making videos/reels must not be uploaded here.",
        },
        { status: 400 }
      );
    }

    // 2. Size limit: 10MB
    const MAX_SIZE_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Image file exceeds the 10MB limit. Please select a smaller photo." },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      console.error(
        "Missing Cloudinary environment variables. Please ensure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set."
      );
      return NextResponse.json(
        {
          error:
            "Cloudinary image upload service is not configured. Please set the environment variables in your server configuration.",
        },
        { status: 500 }
      );
    }

    const timestamp = Math.round(new Date().getTime() / 1000);
    const folder = "foodipy/dishes";
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

    // Convert file to base64 data URI for 100% reliable Node fetch transmission
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const dataUri = `data:${mimeType || "image/jpeg"};base64,${base64Data}`;

    const uploadFormData = new FormData();
    uploadFormData.append("file", dataUri);
    uploadFormData.append("api_key", apiKey);
    uploadFormData.append("timestamp", String(timestamp));
    uploadFormData.append("folder", folder);
    uploadFormData.append("signature", signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: uploadFormData,
      }
    );

    const result = await cloudRes.json();

    if (!cloudRes.ok) {
      const errMsg = result.error?.message || "Failed to upload image to Cloudinary.";
      console.error("Cloudinary upload failed:", cloudRes.status, result);
      return NextResponse.json(
        {
          error: errMsg,
          details:
            cloudRes.status === 403
              ? "Cloudinary API key requires 'create' permission. Please edit key permissions in your Cloudinary console."
              : undefined,
        },
        { status: cloudRes.status }
      );
    }

    return NextResponse.json({
      url: result.secure_url || result.url,
      public_id: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
    });
  } catch (error: any) {
    console.error("Image upload route error:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred during image upload." },
      { status: 500 }
    );
  }
}

