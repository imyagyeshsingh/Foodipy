import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export const runtime = "nodejs";

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractOgImage(html: string): string | null {
  // 1. og:image or og:image:secure_url
  const ogMatch =
    html.match(/<meta[^>]+property=["'](?:og:image|og:image:secure_url)["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["'](?:og:image|og:image:secure_url)["']/i);
  if (ogMatch && ogMatch[1]) return decodeHtmlEntities(ogMatch[1].trim());

  // 2. twitter:image or twitter:image:src
  const twitterMatch =
    html.match(/<meta[^>]+name=["'](?:twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["'](?:twitter:image|twitter:image:src)["']/i);
  if (twitterMatch && twitterMatch[1]) return decodeHtmlEntities(twitterMatch[1].trim());

  // 3. link rel="image_src"
  const linkMatch = html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i);
  if (linkMatch && linkMatch[1]) return decodeHtmlEntities(linkMatch[1].trim());

  // 4. JSON-LD schema (e.g. "image": "..." or "thumbnailUrl": "...")
  const jsonLdMatch = html.match(/"(?:image|thumbnailUrl)"\s*:\s*["'](https?:\/\/[^"']+)["']/i);
  if (jsonLdMatch && jsonLdMatch[1]) return decodeHtmlEntities(jsonLdMatch[1].trim());

  // 5. first large img tag with high-res source
  const imgMatch = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
  if (imgMatch && imgMatch[1]) return decodeHtmlEntities(imgMatch[1].trim());

  return null;
}

function cleanInputUrl(input: string): string {
  let url = decodeHtmlEntities(input.trim());

  // Strip accidental leading characters before http:// or https:// (e.g. "es.unhttps://...")
  const httpsIdx = url.indexOf("https://");
  const httpIdx = url.indexOf("http://");
  if (httpsIdx > 0) {
    url = url.substring(httpsIdx);
  } else if (httpIdx > 0) {
    url = url.substring(httpIdx);
  }

  // Unwrap Google Images redirect link
  if (url.includes("google.") && url.includes("/imgres")) {
    try {
      const parsed = new URL(url);
      const imgurl = parsed.searchParams.get("imgurl");
      if (imgurl) url = decodeURIComponent(imgurl);
    } catch {
      // ignore
    }
  }

  // Convert Unsplash photo page links to direct image CDN links
  if (url.includes("unsplash.com/photos/")) {
    try {
      const parsed = new URL(url);
      const segments = parsed.pathname.split("/").filter(Boolean);
      const lastSegment = segments[segments.length - 1];
      if (lastSegment) {
        const parts = lastSegment.split("-");
        const photoId = parts[parts.length - 1] || lastSegment;
        return `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=1200&q=80`;
      }
    } catch {
      // ignore
    }
  }

  return url;
}

export async function POST(request: NextRequest) {
  try {
    let file: File | null = null;
    let remoteUrl: string | null = null;

    const reqContentType = request.headers.get("content-type") || "";
    if (reqContentType.includes("application/json")) {
      const body = await request.json();
      remoteUrl = body.imageUrl || body.url || null;
    } else {
      const formData = await request.formData();
      file = formData.get("file") as File | null;
      remoteUrl = (formData.get("imageUrl") as string) || (formData.get("url") as string) || null;
    }

    if (!file && !remoteUrl) {
      return NextResponse.json(
        { error: "No image file or image link provided." },
        { status: 400 }
      );
    }

    let mimeType = "image/jpeg";
    let dataUri = "";

    // ── Case A: User uploaded a File from device ──
    if (file) {
      mimeType = file.type || "image/jpeg";
      if (!mimeType.startsWith("image/")) {
        return NextResponse.json(
          {
            error:
              "Only dish photos/images (JPG, PNG, WebP) are allowed. Chef making videos/reels must not be uploaded here.",
          },
          { status: 400 }
        );
      }

      const MAX_SIZE_BYTES = 10 * 1024 * 1024;
      if (file.size > MAX_SIZE_BYTES) {
        return NextResponse.json(
          { error: "Image file exceeds the 10MB limit. Please select a smaller photo." },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const base64Data = Buffer.from(arrayBuffer).toString("base64");
      dataUri = `data:${mimeType};base64,${base64Data}`;
    }

    // ── Case B: User provided an Image / Webpage URL ──
    else if (remoteUrl) {
      const cleanedUrl = cleanInputUrl(remoteUrl);

      // If already a Cloudinary CDN image, return immediately
      if (cleanedUrl.includes("res.cloudinary.com") && cleanedUrl.includes("/image/upload/")) {
        return NextResponse.json({ url: cleanedUrl });
      }

      try {
        const fetchRes = await fetch(cleanedUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          },
          redirect: "follow",
        });

        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch image from link (HTTP ${fetchRes.status})`);
        }

        const fetchedContentType = fetchRes.headers.get("content-type") || "";

        let directImgUrl = cleanedUrl;
        // If the URL was an HTML webpage (e.g. iStock, Freepik, Unsplash gallery, Pinterest):
        if (fetchedContentType.includes("text/html")) {
          const htmlText = await fetchRes.text();
          const extracted = extractOgImage(htmlText);
          if (extracted) {
            let finalUrl = extracted;
            if (finalUrl.startsWith("//")) {
              finalUrl = `https:${finalUrl}`;
            } else if (finalUrl.startsWith("/")) {
              try {
                const parsedBase = new URL(cleanedUrl);
                finalUrl = `${parsedBase.origin}${finalUrl}`;
              } catch {
                // ignore
              }
            }
            directImgUrl = finalUrl;
          } else {
            return NextResponse.json(
              {
                error:
                  "The provided link is an HTML webpage with no preview image found. Please copy the direct image link (ending in .jpg, .png, .webp) or upload directly from your device.",
              },
              { status: 400 }
            );
          }
        }

        // Now download the direct image bytes
        const imgDownloadRes =
          directImgUrl === cleanedUrl && !fetchedContentType.includes("text/html")
            ? fetchRes
            : await fetch(directImgUrl, {
                headers: {
                  "User-Agent":
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
                  Accept: "image/*,*/*;q=0.8",
                  Referer: cleanedUrl,
                },
                redirect: "follow",
              });

        if (!imgDownloadRes.ok) {
          throw new Error(`Failed to download image from link (HTTP ${imgDownloadRes.status})`);
        }

        const imgBuffer = await imgDownloadRes.arrayBuffer();
        mimeType = imgDownloadRes.headers.get("content-type") || "image/jpeg";
        if (mimeType.includes("text/html")) mimeType = "image/jpeg";

        const base64Data = Buffer.from(imgBuffer).toString("base64");
        dataUri = `data:${mimeType};base64,${base64Data}`;
      } catch (err: any) {
        console.error("Failed to fetch remote image:", err);
        return NextResponse.json(
          {
            error:
              err.message ||
              "Could not load image from the provided link. Please ensure the link is public and accessible, or upload the photo directly.",
          },
          { status: 400 }
        );
      }
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      console.warn("Cloudinary not configured. Returning original link if available.");
      if (remoteUrl) {
        return NextResponse.json({ url: cleanInputUrl(remoteUrl) });
      }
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

