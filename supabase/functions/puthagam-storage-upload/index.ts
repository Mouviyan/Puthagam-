import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";
import { PDFDocument } from "npm:pdf-lib@1.17.1";

const FIREBASE_PROJECT_ID = "puthagam-fc33b";
const FIREBASE_ISSUER = "https://securetoken.google.com/" + FIREBASE_PROJECT_ID;
const FIREBASE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const allowedOrigins = new Set(["https://puthagam.netlify.app", "https://puthagam1.netlify.app"]);
function isAllowedOrigin(origin: string) {
  return allowedOrigins.has(origin) || /^https:\/\/[a-z0-9-]+--puthagam\.netlify\.app$/.test(origin);
}

function headers(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(data: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (origin && !isAllowedOrigin(origin)) return new Response("Origin not allowed", { status: 403 });
  const cors = headers(origin || "https://puthagam.netlify.app");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  let uploadedManuscriptPath = "";
  try {
    const auth = req.headers.get("Authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!token) return json({ error: "Firebase sign-in required." }, 401, cors);

    const { payload } = await jwtVerify(token, FIREBASE_KEYS, {
      issuer: FIREBASE_ISSUER,
      audience: FIREBASE_PROJECT_ID,
    });
    const uid = String(payload.sub || "");
    if (!uid) return json({ error: "Invalid Firebase identity." }, 401, cors);

    const form = await req.formData();
    const file = form.get("file");
    const bucket = String(form.get("bucket") || "");
    if (!(file instanceof File)) return json({ error: "File is required." }, 400, cors);
    if (!["book-covers", "publishing-pdfs"].includes(bucket)) return json({ error: "Unsupported storage bucket." }, 400, cors);

    const isCover = bucket === "book-covers";
    const allowed = isCover ? ["image/jpeg", "image/png", "image/webp"] : ["application/pdf"];
    const max = isCover ? 5 * 1024 * 1024 : 50 * 1024 * 1024;
    if (!allowed.includes(file.type) || file.size === 0 || file.size > max) {
      return json({ error: isCover ? "Choose a JPG, PNG or WebP image under 5 MB." : "Choose a PDF under 50 MB." }, 400, cors);
    }

    const safeName = file.name.replace(/[^a-z0-9._-]/gi, "_").slice(-100) || (isCover ? "cover" : "manuscript.pdf");
    const path = uid + "/" + crypto.randomUUID() + "-" + safeName;
    const bytes = new Uint8Array(await file.arrayBuffer());

    if (isCover) {
      const { error } = await supabase.storage.from("book-covers").upload(path, bytes, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("book-covers").getPublicUrl(path);
      return json({ url: data.publicUrl, path, bucket }, 200, cors);
    }

    // Verify the PDF signature instead of trusting only the browser-supplied MIME type.
    const signature = new TextDecoder().decode(bytes.slice(0, 5));
    if (signature !== "%PDF-") return json({ error: "The uploaded file is not a valid PDF." }, 400, cors);

    const sourcePdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pageCount = sourcePdf.getPageCount();
    if (pageCount < 1 || pageCount > 2000) return json({ error: "The manuscript must contain between 1 and 2,000 pages." }, 400, cors);

    const { error: manuscriptError } = await supabase.storage.from("publishing-pdfs").upload(path, bytes, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (manuscriptError) throw manuscriptError;
    uploadedManuscriptPath = path;

    // Generate a separate public sample containing no more than the first five pages.
    const previewPdf = await PDFDocument.create();
    const previewPages = Math.min(5, pageCount);
    const copiedPages = await previewPdf.copyPages(sourcePdf, Array.from({ length: previewPages }, (_, i) => i));
    copiedPages.forEach((page) => previewPdf.addPage(page));
    const previewBytes = await previewPdf.save();
    if (previewBytes.byteLength > 20 * 1024 * 1024) throw new Error("The generated sample is too large. Please reduce the PDF size and try again.");

    const previewPath = uid + "/" + crypto.randomUUID() + "-sample.pdf";
    const { error: previewError } = await supabase.storage.from("publishing-previews").upload(previewPath, previewBytes, {
      contentType: "application/pdf",
      upsert: false,
    });
    if (previewError) throw previewError;

    const { data: previewData } = supabase.storage.from("publishing-previews").getPublicUrl(previewPath);
    return json({
      path,
      bucket: "publishing-pdfs",
      previewPath,
      previewUrl: previewData.publicUrl,
      pageCount,
      previewPages,
    }, 200, cors);
  } catch (error) {
    if (uploadedManuscriptPath) {
      await supabase.storage.from("publishing-pdfs").remove([uploadedManuscriptPath]).catch(() => {});
    }
    console.error("PUTHAGAM storage upload failed", error);
    return json({ error: error instanceof Error ? error.message : "Upload failed. Please try again." }, 400, cors);
  }
});
